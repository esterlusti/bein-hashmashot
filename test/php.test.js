// The WordPress plugin's PHP port (wordpress/bein-hashmashot/includes/class-calc.php)
// must give exactly the same answers as src/core.js. Runs PHP 8.2 in Node with
// @php-wasm/node (a dev dependency); skipped when it is not installed.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getStatus } from '../src/core.js';

let PHP, loadNodeRuntime;
try {
  ({ loadNodeRuntime } = await import('@php-wasm/node'));
  ({ PHP } = await import('@php-wasm/universal'));
} catch {
  // not installed
}
const skip = !PHP && 'install the dev dependencies (npm install) to run';

const calc = readFileSync(new URL('../wordpress/bein-hashmashot/includes/class-calc.php', import.meta.url), 'utf8');

const runtimes = [];
async function newPhp() {
  const php = new PHP(await loadNodeRuntime('8.2', { emscriptenOptions: { processId: 1 } }));
  php.writeFile('/calc.php', calc);
  runtimes.push(php);
  return php;
}
// The PHP runtime keeps the process alive until it is shut down.
after(() => {
  for (const php of runtimes) php.exit();
});

const OPTION_SETS = [
  { js: {}, php: {} },
  { js: { city: 'eilat', closeBeforeSunset: 0, openAfterSunset: 0 }, php: { city: 'eilat', close_before: 0, open_after: 0 } },
  { js: { city: 'safed', closeBeforeSunset: 40, openAfterSunset: 72, holidays: false }, php: { city: 'safed', close_before: 40, open_after: 72, holidays: false } },
  { js: { latitude: 32.08, longitude: 34.83, closeBeforeSunset: 720, openAfterSunset: 720 }, php: { latitude: 32.08, longitude: 34.83, close_before: 720, open_after: 720 } },
];

function times() {
  const out = [];
  for (let t = Date.parse('2026-01-01T00:00:00Z'); t < Date.parse('2028-01-01T00:00:00Z'); t += 4.7 * 3600000) out.push(Math.round(t));
  let seed = 7;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const from = Date.parse('2024-01-01T00:00:00Z');
  const span = Date.parse('2041-01-01T00:00:00Z') - from;
  for (let i = 0; i < 1500; i++) out.push(Math.floor(from + rnd() * span));
  return out;
}

test('PHP port gives the same answers as the JavaScript core', { skip }, async () => {
  const php = await newPhp();
  const base = times();
  let compared = 0;
  for (const set of OPTION_SETS) {
    // Add the exact edges of every closure the times run into.
    const ts = new Set(base);
    for (const t of base) {
      const s = getStatus(t, set.js);
      const b = s.closed ? s : s.nextClosure;
      for (const e of [b.closesAt, b.opensAt]) for (const x of [e - 1, e, e + 1]) ts.add(x);
    }
    const list = [...ts];
    php.writeFile('/in.json', JSON.stringify({ options: set.php, times: list }));
    const r = await php.run({
      code: `<?php
        define('BEIN_HASHMASHOT_TESTING', true);
        require '/calc.php';
        $in = json_decode(file_get_contents('/in.json'), true);
        $c = new Bein_Hashmashot_Calc($in['options']);
        $out = [];
        foreach ($in['times'] as $t) { $out[] = $c->status($t); }
        echo json_encode($out, JSON_UNESCAPED_UNICODE);`,
    });
    assert.equal(r.errors, '', r.errors);
    const got = JSON.parse(r.text);
    list.forEach((t, i) => {
      const js = getStatus(t, set.js);
      const p = got[i];
      const where = `${new Date(t).toISOString()} ${JSON.stringify(set.js)}`;
      assert.equal(p.closed, js.closed, where);
      const jb = js.closed ? js : js.nextClosure;
      const pb = p.closed ? p : p.nextClosure;
      assert.equal(pb.closesAt, jb.closesAt, `closesAt ${where}`);
      assert.equal(pb.opensAt, jb.opensAt, `opensAt ${where}`);
      assert.deepEqual(pb.festivals, jb.festivals, `festivals ${where}`);
      assert.equal(pb.shabbat, jb.shabbat, where);
      assert.equal(pb.endsOnShabbat, jb.endsOnShabbat, where);
      compared++;
    });
  }
  assert.ok(compared > 15000, `compared ${compared}`);
});

test('PHP port refuses bad options and formats Israel time', { skip }, async () => {
  const php = await newPhp();
  const r = await php.run({
    code: `<?php
      define('BEIN_HASHMASHOT_TESTING', true);
      require '/calc.php';
      $bad = [['city' => 'nowhere'], ['close_before' => 721], ['latitude' => 31.7], ['latitude' => 70, 'longitude' => 35]];
      $errors = 0;
      foreach ($bad as $o) { try { new Bein_Hashmashot_Calc($o); } catch (InvalidArgumentException $e) { $errors++; } }
      echo json_encode([
        'errors' => $errors,
        'summer' => Bein_Hashmashot_Calc::israel_time(1784740800000),
        'winter' => Bein_Hashmashot_Calc::israel_time(1797379200000),
        'date' => Bein_Hashmashot_Calc::israel_date(1789329600000),
      ], JSON_UNESCAPED_UNICODE);`,
  });
  assert.equal(r.errors, '', r.errors);
  const out = JSON.parse(r.text);
  assert.equal(out.errors, 4);
  assert.equal(out.summer, '20:20'); // 2026-07-22T17:20:00Z, summer time UTC+3
  assert.equal(out.winter, '02:00'); // 2026-12-16T00:00:00Z, winter time UTC+2
  assert.equal(out.date, 'יום ראשון, 13 בספטמבר'); // 2026-09-13T20:00:00Z
});
