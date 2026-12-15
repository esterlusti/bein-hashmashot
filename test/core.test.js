import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roshHashanaDay, festivalOnDay, sunsetOnDay, getStatus, CITIES, closedDayInfo } from '../src/core.js';

const DAY = 86400000;
const hebrew = new Intl.DateTimeFormat('en-u-ca-hebrew', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
const hebDate = (unixDay) => {
  const p = Object.fromEntries(hebrew.formatToParts(new Date(unixDay * DAY)).map((x) => [x.type, x.value]));
  return { day: Number(p.day), month: p.month, year: Number(p.year) };
};
const dayOf = (iso) => Math.floor(Date.parse(iso) / DAY);

test('Rosh Hashana matches the Intl Hebrew calendar for 400 years', () => {
  for (let y = 5600; y <= 6000; y++) {
    assert.deepEqual(hebDate(roshHashanaDay(y)), { day: 1, month: 'Tishri', year: y }, `year ${y}`);
  }
});

test('every festival day falls on the right Hebrew date (1900-2200)', () => {
  const expected = {
    'פסח': [['Nisan', 15]],
    'שביעי של פסח': [['Nisan', 21]],
    'שבועות': [['Sivan', 6]],
    'ראש השנה': [['Tishri', 1], ['Tishri', 2]],
    'יום הכיפורים': [['Tishri', 10]],
    'סוכות': [['Tishri', 15]],
    'שמיני עצרת': [['Tishri', 22]],
  };
  let found = 0;
  for (let d = dayOf('1900-01-01'); d < dayOf('2200-01-01'); d++) {
    const name = festivalOnDay(d);
    const h = hebDate(d);
    const isFestival = Object.entries(expected).find(([, dates]) => dates.some(([m, n]) => h.month === m && h.day === n));
    if (name) {
      found++;
      assert.ok(expected[name].some(([m, n]) => h.month === m && h.day === n), `${name} on ${new Date(d * DAY).toISOString()} is ${h.day} ${h.month}`);
    } else {
      assert.equal(isFestival, undefined, `missed ${isFestival?.[0]} on ${new Date(d * DAY).toISOString()}`);
    }
  }
  assert.equal(found, 300 * 8);
});

test('sunset is within 2 minutes of Hebcal', () => {
  const refs = [
    ['2026-06-21', CITIES.jerusalem, '2026-06-21T19:48:00+03:00'],
    ['2026-12-18', CITIES.jerusalem, '2026-12-18T16:38:00+02:00'],
    ['2027-03-26', CITIES.jerusalem, '2027-03-26T18:54:00+03:00'],
    ['2027-09-10', CITIES.eilat, '2027-09-10T18:52:00+03:00'],
    ['2026-10-02', CITIES.haifa, '2026-10-02T18:24:00+03:00'],
  ];
  for (const [date, c, ref] of refs) {
    const diff = Math.abs(sunsetOnDay(dayOf(date), c.latitude, c.longitude) - Date.parse(ref)) / 60000;
    assert.ok(diff <= 2, `${date}: off by ${diff.toFixed(1)} min`);
  }
});

const opts = { city: 'jerusalem', closeBeforeSunset: 60, openAfterSunset: 75 };
// Shabbat 19 Dec 2026: Friday sunset 16:38 IST (14:38Z), Saturday sunset ~16:39 (14:39Z)
test('ordinary Friday afternoon is open, with the next closure announced', () => {
  const s = getStatus(Date.parse('2026-12-18T13:00:00Z'), opts); // 15:00 Israel
  assert.equal(s.closed, false);
  assert.ok(Math.abs(s.nextClosure.closesAt - Date.parse('2026-12-18T13:38:00Z')) < 3 * 60000);
});

test('closed from an hour before Friday sunset until 75 minutes after Saturday sunset', () => {
  assert.equal(getStatus(Date.parse('2026-12-18T13:45:00Z'), opts).closed, true);
  const s = getStatus(Date.parse('2026-12-19T10:00:00Z'), opts);
  assert.equal(s.closed, true);
  assert.equal(s.shabbat, true);
  assert.deepEqual(s.festivals, []);
  assert.ok(Math.abs(s.opensAt - Date.parse('2026-12-19T15:54:00Z')) < 3 * 60000);
  assert.equal(getStatus(Date.parse('2026-12-19T16:00:00Z'), opts).closed, false);
  assert.equal(getStatus(Date.parse('2026-12-20T10:00:00Z'), opts).closed, false);
});

test('Rosh Hashana 5787 (Sat 12 + Sun 13 Sep 2026) merges with Shabbat into one closure', () => {
  const s = getStatus(Date.parse('2026-09-12T09:00:00Z'), opts);
  assert.equal(s.closed, true);
  assert.deepEqual(s.festivals, ['ראש השנה']);
  assert.equal(new Date(s.closesAt).toISOString().slice(0, 10), '2026-09-11');
  assert.equal(new Date(s.opensAt).toISOString().slice(0, 10), '2026-09-13');
  assert.equal(s.endsOnShabbat, false);
  assert.equal(getStatus(Date.parse('2026-09-13T12:00:00Z'), opts).closed, true);
});

test('festivals can be turned off', () => {
  // Yom Kippur 5787 is Monday 21 Sep 2026
  assert.equal(getStatus(Date.parse('2026-09-21T09:00:00Z'), opts).closed, true);
  assert.equal(getStatus(Date.parse('2026-09-21T09:00:00Z'), { ...opts, holidays: false }).closed, false);
  assert.equal(closedDayInfo(dayOf('2026-09-21'), false), null);
});

test('closure ends exactly at opensAt', () => {
  const s = getStatus(Date.parse('2026-12-19T10:00:00Z'), opts);
  assert.equal(getStatus(s.opensAt - 1, opts).closed, true);
  assert.equal(getStatus(s.opensAt, opts).closed, false);
  assert.equal(getStatus(s.closesAt - 1, opts).closed, false);
  assert.equal(getStatus(s.closesAt, opts).closed, true);
});

test('custom coordinates and bad options', () => {
  assert.equal(getStatus(Date.parse('2026-12-19T10:00:00Z'), { latitude: 31.25, longitude: 34.79 }).closed, true);
  assert.throws(() => getStatus(Date.now(), { city: 'nowhere' }), /unknown city/);
  assert.throws(() => getStatus(Date.now(), { closeBeforeSunset: -5 }), /0 to 720 minutes/);
});
