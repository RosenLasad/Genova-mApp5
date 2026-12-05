import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const read = file => fs.readFile(new URL('../' + file, import.meta.url), 'utf8');
const [entitlements, curiosities, churches, forts] = await Promise.all([
  read('js/subscription-entitlements.js'), read('js/place-curiosities.js'),
  read('chiese/chiese_curiosities.js'), read('forti/forti_curiosities.js')
]);
let state = { user: null, active: false }, language = 'it';
const notices = [], listeners = new Map(), timers = [];
function node() {
  const classes = new Set();
  return { hidden: true, children: [], attributes: {}, textContent: '',
    set innerHTML(value) {this.children = [];},
    setAttribute(k, v) {this.attributes[k] = v;},
    appendChild(n) {this.children.push(n);}, addEventListener() {}, focus() {},
    classList: { add: c => classes.add(c), remove: c => classes.delete(c) } };
}
const modal = node(), elements = new Map();
modal.querySelector = selector => {if (!elements.has(selector)) elements.set(selector, node());return elements.get(selector);};
const document = { documentElement: { ...node(), lang: 'it' },
  getElementById: id => id === 'gm-curiosities-modal' ? modal : null,
  createElement: node,
  addEventListener(name, fn) {if (!listeners.has(name)) listeners.set(name, []);listeners.get(name).push(fn);} };
const context = { document, console, localStorage: { getItem: () => language },
  GenovaAccount: { getState: () => state }, GenovaAccessNotice: { show: options => notices.push(options) },
  addEventListener() {}, setTimeout: fn => timers.push(fn), alert: message => notices.push({ message }),
  MutationObserver: class {observe() {}} };
context.window = context;vm.createContext(context);
for (const source of [entitlements, churches, forts, curiosities]) vm.runInContext(source, context);
const api = context.GenovaPlaceCuriosities, tiers = context.GenovaEntitlements;
const church = 'Cattedrale di San Lorenzo', fort = 'Forte Diamante';
function dispatch(name) {for (const fn of listeners.get(name) || []) fn({});while(timers.length)timers.shift()();}

assert.equal(tiers.get('guest').churchCuriosities, false);
assert.equal(tiers.get('free').churchCuriosities, true);
assert.equal(tiers.get('premium').churchCuriosities, true);
assert.equal(tiers.get('guest').fortCuriosities, false);
assert.equal(tiers.get('free').fortCuriosities, true);
assert.equal(tiers.get('premium').fortCuriosities, true);
assert.equal(tiers.get('free').curiosities, false);
assert.equal(tiers.get('free').eventSearchesPer24h, 5);
assert.equal(tiers.get('free').favoritePoints, 25);
assert.equal(tiers.get('free').customRoutes, 3);
assert.equal(tiers.get('free').miniDocFull, false);
assert.equal(api.open('church', church), false);
assert.equal(notices.at(-1).mode, 'login');
assert.match(notices.at(-1).message, /account gratuito/);
assert.equal(api.open('fort', fort), false);
assert.equal(notices.at(-1).mode, 'login');
assert.match(notices.at(-1).title, /Forti/);
for (language of ['it', 'en', 'es', 'fr', 'ar', 'ru', 'zh', 'lij']) {
  assert.equal(api.open('church', church), false);
  assert.equal(notices.at(-1).mode, 'login');
  assert.ok(notices.at(-1).title && notices.at(-1).message);
  assert.doesNotMatch(notices.at(-1).message, /Premium/);
  assert.equal(api.open('fort', fort), false);
  assert.equal(notices.at(-1).mode, 'login');
  assert.ok(notices.at(-1).title && notices.at(-1).message);
  assert.doesNotMatch(notices.at(-1).message, /Premium/);
}
language = 'it';
state = { user: { id: 'free-user' }, active: false };
assert.equal(api.open('church', church), true);
assert.equal(modal.hidden, false);
assert.ok(elements.get('.gm-curiosities-list').children.length > 0);
assert.equal(api.canAccess('fort'), true);
assert.equal(api.open('fort', fort), true);
assert.ok(elements.get('.gm-curiosities-list').children.length > 0);
state = { user: { id: 'free-user' }, active: true };
dispatch('genova:subscription-changed');
assert.equal(api.open('fort', fort), true);
state.active = false;dispatch('genova:subscription-changed');assert.equal(modal.hidden, false);
assert.equal(api.open('fort', fort), true);
state.user = null;dispatch('genova:auth-changed');assert.equal(modal.hidden, true);
state.user = { id: 'free-user' };
assert.equal(api.open('church', church), true);
dispatch('genova:subscription-changed');assert.equal(modal.hidden, false);
state.user = null;dispatch('genova:auth-changed');assert.equal(modal.hidden, true);
assert.equal(api.open('church', church), false);
assert.equal(api.open('church', 'Luogo inesistente'), false);

// Older pages can still use the component without the central catalog.
context.GenovaEntitlements = undefined;
state.user = { id: 'free-user' };assert.equal(api.canAccess('church'), true);assert.equal(api.canAccess('fort'), true);
assert.equal(api.canAccess('other'), false);
context.GenovaAccount = undefined;context.GenovaAuth = { getUser: () => ({ id: 'free-user' }) };
assert.equal(api.canAccess('church'), true);
assert.equal(api.canAccess('fort'), true);
context.GenovaAuth.getUser = () => null;assert.equal(api.canAccess('church'), false);
assert.equal(api.canAccess('fort'), false);
console.log('OK: visitatore, iscritto gratuito, Premium/scaduto, Forti, logout, fallback e messaggi in 8 lingue');
console.log('OK: contenuti reali di Chiese e Forti e altri limiti dell’account invariati');

if (process.argv.includes('--visual')) {
  const { default: os } = await import('node:os');
  const { default: path } = await import('node:path');
  const { spawnSync } = await import('node:child_process');
  const { pathToFileURL } = await import('node:url');
  const out = await fs.mkdtemp(path.join(os.tmpdir(), 'genova-church-curiosities-'));
  const css = await read('css/place-curiosities.css') + await read('css/access-notice.css');
  const notice = await read('js/access-notice.js');
  for (const [type, name] of [['church',church],['fort',fort]]) for (const tier of ['guest', 'free']) {
    const setup = `window.GenovaAccount={getState:()=>({user:${tier === 'free' ? '{id:"synthetic"}' : 'null'},active:false})};window.GenovaAuth={open:mode=>document.body.dataset.auth=mode};`;
    const check = `GenovaPlaceCuriosities.open('${type}','${name}');setTimeout(()=>{const popup=document.querySelector('${tier === 'free' ? '#gm-curiosities-modal' : '#genova-access-notice'}');const bad=[...popup.querySelectorAll('*')].filter(e=>e.getClientRects().length&&(e.getBoundingClientRect().right>321||e.getBoundingClientRect().left<0)).map(e=>e.className);const progress=popup.querySelector('.access-notice-progress');parent.document.body.dataset.test=JSON.stringify({type:'${type}',tier:'${tier}',visible:!popup.hidden,width:document.documentElement.clientWidth,bad,signup:!!popup.querySelector('.access-notice-button.is-primary'),progressHidden:!progress||!progress.getClientRects().length});},100);`;
    const inner = `<!doctype html><html lang="it"><meta charset="utf-8"><style>body{margin:0;background:#172434}${css}</style><body><script>${setup}</script><script>${entitlements}</script><script>${churches}</script><script>${forts}</script><script>${notice}</script><script>${curiosities}</script><script>${check}</script></body></html>`;
    const file = path.join(out, type+'-'+tier + '.html');
    await fs.writeFile(file, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#172434}iframe{border:0;width:320px;height:900px}</style><iframe srcdoc="${inner.replaceAll('&','&amp;').replaceAll('"','&quot;')}"></iframe>`);
    const result = spawnSync('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking',`--user-data-dir=${path.join(out,'profile-'+type+'-'+tier)}`,'--window-size=520,940','--force-device-scale-factor=1','--virtual-time-budget=1500',`--screenshot=${path.join(out,type+'-'+tier+'.png')}`,'--dump-dom',pathToFileURL(file).href], {encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:4*1024*1024});
    if(result.error)throw result.error;
    const match = result.stdout.match(/data-test="([^"]+)"/);assert.ok(match, result.stderr.slice(-500));
    const report = JSON.parse(match[1].replaceAll('&quot;','"').replaceAll('&amp;','&'));
    console.log(JSON.stringify(report));assert.equal(report.visible,true);assert.equal(report.width,320);assert.deepEqual(report.bad,[]);assert.equal(report.signup,tier==='guest');assert.equal(report.progressHidden,true);
  }
  console.log('Anteprime: '+out);
}
