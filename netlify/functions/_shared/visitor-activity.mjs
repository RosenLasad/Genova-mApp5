// Activity is stored in immutable, retry-safe batches. Intervals from multiple
// tabs are merged before calculating time or sessions.
export const SESSION_GAP = 30 * 60 * 1000;
export const ACTIVITY_PREFIX = 'activity-v2-';

export function cleanActivity(value, now = Date.now()) {
  if (!value || !/^[a-f0-9-]{16,64}$/i.test(value.id || '')) return null;
  const at = Number(value.at), end = Number(value.end);
  if (!Number.isSafeInteger(at) || !Number.isSafeInteger(end) || at > end ||
      end - at > 90000 || at < now - 7 * 86400000 || end > now + 60000 ||
      !Array.isArray(value.intervals) || value.intervals.length > 30) return null;
  const intervals = [];
  for (const pair of value.intervals) {
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const [a, b] = pair;
    if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < at || b > end || a >= b) return null;
    intervals.push([a, b]);
  }
  return { version: 2, id: value.id.toLowerCase(), at, end, intervals };
}

export function mergeIntervals(intervals) {
  const out = [];
  for (const [a, b] of intervals.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function activitySessions(events) {
  // A zero-length opening still represents a visit; it does not invent time.
  const spans = events.flatMap(e => [[e.at, e.at], ...e.intervals]);
  const merged = mergeIntervals(spans), sessions = [];
  for (const [a, b] of merged) {
    let session = sessions[sessions.length - 1];
    if (!session || a - session.end >= SESSION_GAP) {
      session = { start: a, end: b, activeMs: 0 };
      sessions.push(session);
    }
    session.end = Math.max(session.end, b);
    session.activeMs += b - a;
  }
  return sessions;
}

export function summarizeActivity(sessions) {
  const values = sessions.map(s => s.activeMs).sort((a, b) => a - b);
  const total = values.reduce((a, b) => a + b, 0), n = values.length;
  const bands = [0, 0, 0, 0];
  for (const v of values) bands[v < 30000 ? 0 : v < 120000 ? 1 : v < 300000 ? 2 : 3]++;
  return { visits: n, activeMs: total, meanMs: n ? total / n : null,
    medianMs: n ? (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2 : null, bands };
}
