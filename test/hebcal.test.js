// Checks against independent data from Hebcal (hebcal.com), saved in test/fixtures:
//   hebcal-yomtov-israel-2024-2040.json — every festival day ("yomtov") in Israel mode
//   hebcal-sunset-2026-2027.json        — daily sunset for four cities, rounded to the minute
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { festivalOnDay, sunsetOnDay } from '../src/core.js';

const DAY = 86400000;
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
const dayOf = (iso) => Math.floor(Date.parse(iso) / DAY);

test('festival days are exactly Hebcal\'s festival days in Israel, 2024-2040', () => {
  const hebcal = new Map(fixture('hebcal-yomtov-israel-2024-2040.json').map(([date, title]) => [dayOf(date), title]));
  assert.equal(hebcal.size, 17 * 8);
  for (let d = dayOf('2024-01-01'); d <= dayOf('2040-12-31'); d++) {
    const iso = new Date(d * DAY).toISOString().slice(0, 10);
    const ours = festivalOnDay(d);
    if (hebcal.has(d)) assert.ok(ours, `missed ${hebcal.get(d)} on ${iso}`);
    else assert.equal(ours, null, `${ours} on ${iso} is not a festival in Hebcal`);
  }
});

test('festival names match Hebcal', () => {
  const names = {
    'Pesach I': 'פסח',
    'Pesach VII': 'שביעי של פסח',
    Shavuot: 'שבועות',
    'Rosh Hashana II': 'ראש השנה',
    'Yom Kippur': 'יום הכיפורים',
    'Sukkot I': 'סוכות',
    'Shmini Atzeret': 'שמיני עצרת',
  };
  for (const [date, title] of fixture('hebcal-yomtov-israel-2024-2040.json')) {
    const expected = title.startsWith('Rosh Hashana') ? 'ראש השנה' : names[title];
    assert.ok(expected, `unknown Hebcal title ${title}`);
    assert.equal(festivalOnDay(dayOf(date)), expected, `${date} ${title}`);
  }
});

test('sunset is within 2 minutes of Hebcal on every day of 2026-2027, in four cities', () => {
  const coords = { jerusalem: [31.7683, 35.2137], haifa: [32.794, 34.9896], eilat: [29.5577, 34.9519], safed: [32.9646, 35.496] };
  const sunsets = fixture('hebcal-sunset-2026-2027.json');
  let checked = 0;
  for (const [city, days] of Object.entries(sunsets)) {
    for (const [date, iso] of Object.entries(days)) {
      const diff = (sunsetOnDay(dayOf(date), ...coords[city]) - Date.parse(iso)) / 60000;
      assert.ok(Math.abs(diff) <= 2, `${city} ${date}: ${diff.toFixed(2)} min off`);
      checked++;
    }
  }
  assert.ok(checked > 2800, `only ${checked} days checked`);
});
