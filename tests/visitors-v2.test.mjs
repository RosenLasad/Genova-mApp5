import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { activitySessions, cleanActivity, summarizeActivity, ACTIVITY_PREFIX, SESSION_GAP } from '../netlify/functions/_shared/visitor-activity.mjs';

const now = Date.now(), hash = 'a'.repeat(64), excludedHash = 'b'.repeat(64), oldHash = 'c'.repeat(64);
function day(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date).map(p => [p.type, p.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const event = (id, at, intervals = []) => ({ id: id.padStart(32, '0'), at, end: intervals.at(-1)?.[1] ?? at, intervals });
assert.equal(cleanActivity(event('1', now, [[now, now + 1000]]), now)?.end, now + 1000);
assert.equal(cleanActivity(event('1', now - 8 * 86400000), now), null);
assert.equal(cleanActivity(event('1', now + 61000), now), null);
assert.equal(cleanActivity(event('1', now, [[now - 1, now]]), now), null);
assert.equal(cleanActivity(event('1', now, [[now, now + 91000]]), now), null);
assert.deepEqual(activitySessions([
  event('1', 1000, [[1000, 61000]]), event('2', 31000, [[31000, 91000]])
]), [{ start: 1000, end: 91000, activeMs: 90000 }]);
assert.equal(activitySessions([event('1', 0), event('2', SESSION_GAP - 1)]).length, 1);
assert.equal(activitySessions([event('1', 0), event('2', SESSION_GAP)]).length, 2);
const summary = summarizeActivity([0, 29000, 30000, 119000, 120000, 299000, 300000].map(activeMs => ({ activeMs })));
assert.deepEqual(summary.bands, [2, 2, 2, 1]);
assert.equal(summary.medianMs, 119000);
assert.equal(summarizeActivity([]).medianMs, null);
console.log('OK: intervalli sovrapposti, soglia sessioni, fasce, mediana, convalida');

const records = new Map();
const store = { get: async k => records.has(k) ? structuredClone(records.get(k)) : null,
  setJSON: async (k, v) => records.set(k, structuredClone(v)) };
const json = (v, status = 200) => new Response(JSON.stringify(v), { status });
const shared = { console, Date, URL, Request, Response, Map, Set, Promise,
  authenticatedUser: async r => r.headers.get('authorization') === 'Bearer admin' ? { id: 'admin' } : r.headers.get('authorization') === 'Bearer member' ? { id: 'member' } : null,
  isAdminUser: u => u.id === 'admin', json,
  cleanVisitorId: v => typeof v === 'string' && /^[a-z0-9-]{16,100}$/i.test(v) ? v : '',
  visitorHash: () => hash, romeDayKey: day, visitorStore: () => store,
  listVisitorKeys: async (_s, p) => [...records.keys()].filter(k => k.startsWith(p)),
  ACTIVITY_PREFIX, cleanActivity, activitySessions, summarizeActivity };
async function handler(file) {
  let source = await fs.readFile(new URL(file, import.meta.url), 'utf8');
  source = source.replace(/^import .*;\r?\n/gm, '').replace('export default async', 'globalThis.handler = async');
  const context = vm.createContext({ ...shared });vm.runInContext(source, context);return context.handler;
}
const hit = await handler('../netlify/functions/visitor-hit.mjs');
function post(payload, auth) {return new Request('https://example.test/.netlify/functions/visitor-hit', { method: 'POST', headers: auth ? { authorization: `Bearer ${auth}` } : {}, body: JSON.stringify(payload) });}
let response = await hit(post({ visitorId: 'visitor-123456789', activity: event('1', now - 1000) }, 'admin'));
assert.equal((await response.json()).excluded, 'admin');assert.equal(records.size, 0);
assert.equal((await hit(post({ visitorId: 'visitor-123456789' }, 'invalid'))).status, 401);
records.set(`excluded-${hash}`, {});
assert.equal((await (await hit(post({ visitorId: 'visitor-123456789', activity: event('1', now - 1000) }))).json()).excluded, 'browser');
assert.equal(records.size, 1);records.clear();
const payload = { visitorId: 'visitor-123456789', activity: event('1', now - 1000) };
await hit(post(payload));await hit(post(payload));assert.equal(records.size, 1);
assert.equal((await hit(post({ ...payload, activity: event('2', now + 120000) }))).status, 400);
assert.equal((await hit(post({ visitorId: 'visitor-123456789', padding: 'x'.repeat(13000) }))).status, 413);
console.log('OK: esclusioni admin/browser, autenticazione, retry senza duplicati, limiti richieste');

records.clear();
const start = now - 4 * 3600000;
records.set(`visitor-${hash}`, { firstSeenAt: start, lastSeenAt: start });
records.set(`visitor-${oldHash}`, { firstSeenAt: 1600000000000, lastSeenAt: 1600000000000 });
records.set(`day-2020-09-13-${oldHash}`, { seenAt: 1600000000000 });
records.set(`excluded-${excludedHash}`, {});
for (const [id, at, intervals, h] of [
  ['1', start, [[start, start + 60000]], hash],
  ['2', start + 30000, [[start + 30000, start + 90000]], hash],
  ['3', start + 3600000, [[start + 3600000, start + 3660000]], hash],
  ['4', start, [[start, start + 60000]], excludedHash]
]) records.set(`${ACTIVITY_PREFIX}${h}-${id}`, { ...event(id, at, intervals), hash: h });
const admin = await handler('../netlify/functions/visitors-admin.mjs');
assert.equal((await admin(new Request('https://example.test/?period=all'))).status, 401);
assert.equal((await admin(new Request('https://example.test/?period=all', { headers: { authorization: 'Bearer member' } }))).status, 403);
let report = await (await admin(new Request('https://example.test/?period=all', { headers: { authorization: 'Bearer admin' } }))).json();
assert.equal(report.activity.visits, 2);assert.equal(report.activity.activeMs, 150000);
assert.equal(report.activity.repeatBrowsers, 1);assert.equal(report.activity.repeatRate, 1);
assert.equal(report.total, 2);assert.equal(report.visitors.find(v => v.hash === oldHash).activity, undefined);
assert.equal(report.visitors.find(v => v.hash === hash).activity.visits, 2);
records.delete(`excluded-${excludedHash}`);
report = await (await admin(new Request('https://example.test/?period=all', { headers: { authorization: 'Bearer admin' } }))).json();
assert.equal(report.activity.visits, 3);assert.equal(report.activity.activeMs, 210000);
assert.equal(report.activity.repeatRate, 0.5);
console.log('OK: aggregazione, ritorni, storico senza durate, riammissione browser');

const clientSource = await fs.readFile(new URL('../js/visitor-counter.js', import.meta.url), 'utf8');
async function clientHarness({ admin = false, excluded = false, fail = false } = {}) {
  let clock = now, mono = 0, uuid = 0;
  const local = new Map(), events = new Map(), timers = [], requests = [];
  const addEventListener = (name, fn) => {if (!events.has(name)) events.set(name, []);events.get(name).push(fn);};
  const document = { readyState: 'complete', hidden: false, addEventListener };
  const context = { document, console, performance: { now: () => mono },
    Date: class extends Date { constructor(...args) {super(...(args.length ? args : [clock]));}static now() {return clock;} },
    Intl, JSON, crypto: { randomUUID: () => (++uuid).toString(16).padStart(32, '0') },
    localStorage: { getItem: k => local.get(k) ?? null, setItem: (k, v) => local.set(k, v), removeItem: k => local.delete(k) },
    setTimeout: fn => timers.push(fn), setInterval: (fn, ms) => timers.push({ fn, ms }), addEventListener,
    GenovaAccount: { getState: () => ({ record: { isAdmin: admin } }) },
    fetch: async (_url, options) => {
      requests.push(JSON.parse(options.body));if (fail) throw new Error('offline');
      return { ok: true, json: async () => ({ ok: true, day: day(new Date(clock)), ...(excluded ? { excluded: 'browser' } : {}) }) };
    } };
  context.window = context;vm.runInNewContext(clientSource, context);
  const settle = async () => {for (let i = 0; i < 15; i++) await Promise.resolve();};
  for (const fn of timers.slice()) if (typeof fn === 'function') fn();
  await settle();
  return { requests, local, document, setAdmin: v => {admin = v;}, setFail: v => {fail = v;},
    async fire(name) {for (const fn of events.get(name) || []) fn({});await settle();},
    async advance(ms, run = true) {clock += ms;mono += ms;if (run) for (const timer of timers) if (timer.ms === 5000) timer.fn();await settle();} };
}
const c = await clientHarness();
for (let i = 0; i < 36; i++) await c.advance(5000);
c.document.hidden = true;await c.fire('visibilitychange');
let measured = c.requests.filter(r => r.activity).map(r => r.activity);
assert.equal(activitySessions(measured)[0].activeMs, 120000);
await c.advance(3600000, false);c.document.hidden = false;await c.fire('visibilitychange');
await c.advance(2000, false);c.document.hidden = true;await c.fire('visibilitychange');
measured = c.requests.filter(r => r.activity).map(r => r.activity);
assert.equal(activitySessions(measured).length, 2);
assert.equal(activitySessions(measured)[1].activeMs, 2000);
assert.ok(measured.every(e => cleanActivity(e, now + 4000000)));
const a = await clientHarness({ admin: true });await a.advance(60000);assert.equal(a.requests.length, 0);
const x = await clientHarness({ excluded: true });await x.advance(60000);assert.ok(x.requests.length <= 2);
const offline = await clientHarness({ fail: true });await offline.advance(5000);offline.document.hidden = true;await offline.fire('visibilitychange');
assert.ok(offline.local.get('gm_visitor_activity_queue_v2'));
offline.setFail(false);await offline.fire('online');
assert.equal(JSON.parse(offline.local.get('gm_visitor_activity_queue_v2')).length, 0);
const login = await clientHarness();await login.advance(5000);login.setAdmin(true);await login.fire('genova:auth-changed');
const before = login.requests.length;await login.advance(60000);assert.equal(login.requests.length, before);
console.log('OK: inattività, secondo piano, visite brevi, ripresa, offline, login admin');
