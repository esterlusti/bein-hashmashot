// Edge cases and invariants of the closure windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getStatus, createGuard, closedDayInfo, festivalOnDay, sunsetOnDay, CITIES, formatIsraelTime, describeClosure, resolveOptions } from '../src/core.js';

const DAY = 86400000;
const MIN = 60000;
const dayOf = (iso) => Math.floor(Date.parse(iso) / DAY);
const iso = (ms) => new Date(ms).toISOString();
const J = CITIES.jerusalem;
const opts = { city: 'jerusalem', closeBeforeSunset: 60, openAfterSunset: 75 };
const guard = createGuard(opts);
const weekday = (d) => (((d + 4) % 7) + 7) % 7; // 0 = Sunday … 6 = Saturday

/** Days of the years 2024-2040 where pred(day) holds. */
function findDays(pred) {
  const out = [];
  for (let d = dayOf('2024-01-01'); d <= dayOf('2040-12-31'); d++) if (pred(d)) out.push(d);
  return out;
}

test('every closed day in 2024-2040 is closed from its eve to its night, and open before and after', () => {
  const days = findDays((d) => closedDayInfo(d));
  assert.ok(days.length > 17 * 52);
  for (const d of days) {
    const start = sunsetOnDay(d - 1, J.latitude, J.longitude) - 60 * MIN;
    const end = sunsetOnDay(d, J.latitude, J.longitude) + 75 * MIN;
    const s = guard.status(start);
    assert.equal(s.closed, true, `closed at start of ${iso(d * DAY)}`);
    assert.equal(guard.status(end - 1).closed, true, `closed just before end of ${iso(d * DAY)}`);
    assert.equal(guard.status(Math.round((start + end) / 2)).closed, true);
    if (!closedDayInfo(d - 1)) assert.equal(guard.status(start - 1).closed, false, `open just before ${iso(d * DAY)}`);
    if (!closedDayInfo(d + 1)) assert.equal(guard.status(end).closed, false, `open right after ${iso(d * DAY)}`);
  }
});

test('ordinary weekdays are open all day (2024-2040, every hour)', () => {
  for (const d of findDays((d) => !closedDayInfo(d) && !closedDayInfo(d + 1) && !closedDayInfo(d - 1))) {
    for (let h = 0; h < 24; h += 1) assert.equal(guard.status(d * DAY + h * 3600000).closed, false, iso(d * DAY + h * 3600000));
  }
});

test('invariants hold every 7 minutes for two years', () => {
  const from = Date.parse('2026-01-01T00:00:00Z');
  const to = Date.parse('2028-01-01T00:00:00Z');
  for (let t = from; t < to; t += 7 * MIN) {
    const s = guard.status(t);
    if (s.closed) {
      assert.ok(s.closesAt <= t && t < s.opensAt, iso(t));
      assert.ok(s.opensAt - s.closesAt >= 24 * 3600000 && s.opensAt - s.closesAt <= 4 * DAY, `length at ${iso(t)}`);
      assert.ok(s.shabbat || s.festivals.length);
    } else {
      assert.ok(s.nextClosure.closesAt > t, iso(t));
      assert.ok(s.nextClosure.closesAt - t < 8 * DAY, `next closure is far at ${iso(t)}`);
      assert.equal(guard.status(s.nextClosure.closesAt).closed, true);
      assert.equal(guard.status(s.nextClosure.closesAt - 1).closed, false);
    }
  }
});

test('every Saturday at noon is closed, as is every festival day at noon', () => {
  for (const d of findDays((d) => weekday(d) === 6 || festivalOnDay(d))) {
    assert.equal(guard.status(d * DAY + 10 * 3600000).closed, true, iso(d * DAY));
  }
});

test('a festival on Friday merges with Shabbat into one closure, from the eve of the first closed day', () => {
  const fridays = findDays((d) => weekday(d) === 5 && festivalOnDay(d));
  assert.ok(fridays.length > 3);
  for (const d of fridays) {
    const s = guard.status(d * DAY + 10 * 3600000);
    let first = d;
    while (closedDayInfo(first - 1)) first--;
    assert.equal(Math.floor(s.closesAt / DAY), first - 1, `starts on the eve of ${iso(first * DAY)}`);
    assert.equal(weekday(Math.floor(s.opensAt / DAY)), 6, `ends Saturday night for ${iso(d * DAY)}`);
    assert.equal(s.endsOnShabbat, true);
    assert.equal(s.shabbat, true);
    assert.ok(s.festivals.length >= 1);
  }
});

test('a festival on Sunday merges with Shabbat and ends on Sunday night', () => {
  const sundays = findDays((d) => weekday(d) === 0 && festivalOnDay(d));
  assert.ok(sundays.length > 3);
  for (const d of sundays) {
    const s = guard.status(d * DAY + 10 * 3600000);
    assert.equal(weekday(Math.floor(s.closesAt / DAY)), 5, iso(d * DAY));
    assert.equal(Math.floor(s.opensAt / DAY), d + (festivalOnDay(d + 1) ? 1 : 0));
    assert.equal(s.endsOnShabbat, false);
    assert.match(describeClosure(s).reopen, /במוצאי החג, יום/);
  }
});

test('Rosh Hashana on Thursday-Friday makes a three-day closure ending on Saturday night', () => {
  const rh = findDays((d) => festivalOnDay(d) === 'ראש השנה' && weekday(d) === 4);
  assert.ok(rh.length > 0);
  for (const d of rh) {
    const st = guard.status(d * DAY + 10 * 3600000);
    assert.equal(Math.floor(st.opensAt / DAY), d + 2, iso(d * DAY));
    assert.equal(st.endsOnShabbat, true);
    assert.deepEqual(st.festivals, ['ראש השנה']);
  }
});

test('Yom Kippur on Shabbat is one closure with the right title', () => {
  const yk = findDays((d) => festivalOnDay(d) === 'יום הכיפורים' && weekday(d) === 6);
  assert.ok(yk.length > 0);
  for (const d of yk) {
    const s = guard.status(d * DAY + 10 * 3600000);
    assert.equal(describeClosure(s).title, 'גמר חתימה טובה');
    assert.equal(describeClosure(s).message, 'האתר סגור בשבת ובחג.');
  }
});

test('times are shown in Israel time across the DST changes', () => {
  // Israel moved to summer time on Friday 26 March 2027; Shabbat 27 March is in summer time.
  const s = guard.status(Date.parse('2027-03-27T10:00:00Z'));
  const sunset = sunsetOnDay(dayOf('2027-03-27'), J.latitude, J.longitude);
  assert.equal(s.opensAt, sunset + 75 * MIN);
  const local = new Date(s.opensAt + 3 * 3600000); // UTC+3
  assert.equal(formatIsraelTime(s.opensAt), `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`);
  // Winter time returns on Sunday 31 October 2027; Shabbat 30 October is still summer time.
  const w = guard.status(Date.parse('2027-10-30T10:00:00Z'));
  const lw = new Date(w.opensAt + 3 * 3600000);
  assert.equal(formatIsraelTime(w.opensAt), `${String(lw.getUTCHours()).padStart(2, '0')}:${String(lw.getUTCMinutes()).padStart(2, '0')}`);
  // and the next Shabbat is in winter time (UTC+2)
  const n = guard.status(Date.parse('2027-11-06T10:00:00Z'));
  const ln = new Date(n.opensAt + 2 * 3600000);
  assert.equal(formatIsraelTime(n.opensAt), `${String(ln.getUTCHours()).padStart(2, '0')}:${String(ln.getUTCMinutes()).padStart(2, '0')}`);
});

test('the next closure is found across the end of the year', () => {
  const s = guard.status(Date.parse('2026-12-31T10:00:00Z'));
  assert.equal(s.closed, false);
  assert.equal(iso(s.nextClosure.closesAt).slice(0, 10), '2027-01-01');
});

test('the visitor\'s or server\'s time zone does not matter', () => {
  // Everything is computed from absolute instants; this guards against a
  // future change that would use local-time Date methods by mistake.
  const t = Date.parse('2026-12-19T10:00:00Z');
  const a = getStatus(new Date(t), opts);
  const b = getStatus(t, opts);
  assert.deepEqual(a, b);
});

test('options from data attributes (strings) are understood', () => {
  const o = resolveOptions({ city: 'HAIFA', closeBeforeSunset: '40', openAfterSunset: '72', holidays: 'false' });
  assert.equal(o.closeBeforeSunset, 40);
  assert.equal(o.openAfterSunset, 72);
  assert.equal(o.holidays, false);
  assert.equal(o.latitude, CITIES.haifa.latitude);
  const empty = resolveOptions({ city: '', closeBeforeSunset: '', latitude: '' });
  assert.equal(empty.latitude, CITIES.jerusalem.latitude);
  assert.equal(empty.closeBeforeSunset, 60);
  assert.throws(() => resolveOptions({ openAfterSunset: 'abc' }), /0 to 720 minutes/);
});

test('zero margins close exactly at sunset and open exactly at sunset', () => {
  const g = createGuard({ closeBeforeSunset: 0, openAfterSunset: 0 });
  const fri = sunsetOnDay(dayOf('2026-12-18'), J.latitude, J.longitude);
  const sat = sunsetOnDay(dayOf('2026-12-19'), J.latitude, J.longitude);
  assert.equal(g.status(fri - 1).closed, false);
  assert.equal(g.status(fri).closed, true);
  assert.equal(g.status(sat - 1).closed, true);
  assert.equal(g.status(sat).closed, false);
});

test('every city closes on Shabbat; Eilat\'s sunset differs from Safed\'s', () => {
  for (const c of Object.keys(CITIES)) assert.equal(getStatus(Date.parse('2026-12-19T10:00:00Z'), { city: c }).closed, true, c);
  const e = sunsetOnDay(dayOf('2026-12-18'), CITIES.eilat.latitude, CITIES.eilat.longitude);
  const s = sunsetOnDay(dayOf('2026-12-18'), CITIES.safed.latitude, CITIES.safed.longitude);
  assert.ok(Math.abs(e - s) > 5 * MIN);
});

test('fast enough to run on every request', () => {
  const t0 = performance.now();
  for (let i = 0; i < 20000; i++) guard.status(Date.parse('2026-12-15T10:00:00Z') + i * 97 * MIN);
  const perCall = (performance.now() - t0) / 20000;
  assert.ok(perCall < 0.5, `${perCall.toFixed(3)} ms per call`);
});

test('options out of range are refused instead of silently misbehaving', () => {
  assert.throws(() => resolveOptions({ closeBeforeSunset: 721 }), /0 to 720/);
  assert.throws(() => resolveOptions({ openAfterSunset: 1500 }), /0 to 720/);
  assert.throws(() => resolveOptions({ latitude: 31.7 }), /both latitude and longitude/);
  assert.throws(() => resolveOptions({ latitude: 70, longitude: 35 }), /in Israel/);
  assert.throws(() => resolveOptions({ latitude: 40.7, longitude: -74 }), /in Israel/);
  assert.doesNotThrow(() => resolveOptions({ latitude: 29.55, longitude: 34.95, closeBeforeSunset: 720, openAfterSunset: 0 }));
});

test('holidays: false, "false", 0 and "0" all turn the festivals off (as in the PHP port)', () => {
  for (const v of [false, 'false', 0, '0']) assert.equal(resolveOptions({ holidays: v }).holidays, false, String(v));
  for (const v of [true, 'true', 1, '1', undefined]) assert.equal(resolveOptions({ holidays: v }).holidays, true, String(v));
});
