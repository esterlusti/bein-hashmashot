import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServerGuard, expressMiddleware } from '../src/server.js';

const SHABBAT = Date.parse('2026-12-19T10:00:00Z');
const TUESDAY = Date.parse('2026-12-15T10:00:00Z');

test('blocks pages with a 503 Hebrew page during Shabbat', async () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard({ siteName: 'אתר לדוגמה' });
    const res = g.handle(new Request('https://example.com/recipes/1'));
    assert.equal(res.status, 503);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.ok(Number(res.headers.get('retry-after')) > 3600);
    const html = await res.text();
    assert.match(html, /שבת שלום/);
    assert.match(html, /אתר לדוגמה/);
    assert.match(html, /במוצאי שבת בשעה <span class="bh-time">\d\d:\d\d<\/span>/);
  } finally {
    mock.timers.reset();
  }
});

test('API paths get JSON; excluded paths go through', async () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard({ exclude: ['/api/webhooks', /^\/health$/] });
    const api = g.handle(new Request('https://example.com/api/recipe'));
    assert.equal(api.status, 503);
    assert.equal((await api.json()).error, 'closed_for_shabbat');
    assert.equal(g.handle(new Request('https://example.com/api/webhooks/payme')), undefined);
    assert.equal(g.handle(new Request('https://example.com/api/webhooks')), undefined);
    assert.equal(g.handle(new Request('https://example.com/health')), undefined);
    assert.equal(g.handle(new Request('https://example.com/api/webhooksX')).status, 503);
  } finally {
    mock.timers.reset();
  }
});

test('weekday requests go through; preview is off unless allowed, and can need a secret', async () => {
  mock.timers.enable({ apis: ['Date'], now: TUESDAY });
  try {
    const g = createServerGuard();
    assert.equal(g.handle(new Request('https://example.com/')), undefined);
    assert.equal(g.handle(new Request('https://example.com/?bein-hashmashot-preview')), undefined, 'off by default');
    assert.equal(createServerGuard({ allowPreview: true }).handle(new Request('https://example.com/?bein-hashmashot-preview')).status, 503);
    const secret = createServerGuard({ allowPreview: 's3cret' });
    assert.equal(secret.handle(new Request('https://example.com/?bein-hashmashot-preview')), undefined);
    assert.equal(secret.handle(new Request('https://example.com/?bein-hashmashot-preview=nope')), undefined);
    assert.equal(secret.handle(new Request('https://example.com/?bein-hashmashot-preview=s3cret')).status, 503);
    assert.equal(createServerGuard({ allowPreview: '' }).handle(new Request('https://example.com/?bein-hashmashot-preview=')), undefined);
  } finally {
    mock.timers.reset();
  }
});

test('express middleware', () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const mw = expressMiddleware();
    const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
    let nextCalled = false;
    mw({ url: '/', headers: { accept: 'text/html' }, method: 'GET' }, res, () => (nextCalled = true));
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 503);
    assert.match(res.body, /שבת שלום/);
  } finally {
    mock.timers.reset();
  }
});

test('crawler files stay open; /api alone gets JSON; HEAD has no body', async () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard();
    assert.equal(g.handle(new Request('https://example.com/robots.txt')), undefined);
    assert.equal(g.handle(new Request('https://example.com/.well-known/security.txt')), undefined);
    assert.equal(createServerGuard({ keepCrawlerFilesOpen: false }).handle(new Request('https://example.com/robots.txt')).status, 503);
    const api = g.handle(new Request('https://example.com/api'));
    const body = await api.json();
    assert.equal(body.closed, true);
    assert.equal(body.shabbat, true);
    assert.deepEqual(body.festivals, []);
    const head = g.handle(new Request('https://example.com/', { method: 'HEAD' }));
    assert.equal(head.status, 503);
    assert.equal(await head.text(), '');
    const json = g.handle(new Request('https://example.com/page', { headers: { accept: 'application/json' } }));
    assert.match(json.headers.get('content-type'), /json/);
  } finally {
    mock.timers.reset();
  }
});

test('an exclude RegExp with the g flag matches every time', () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard({ exclude: [/^\/hooks/g] });
    for (let i = 0; i < 4; i++) assert.equal(g.handle(new Request('https://example.com/hooks/x')), undefined, `call ${i}`);
  } finally {
    mock.timers.reset();
  }
});

test('texts are escaped (no HTML injection through options)', async () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard({ siteName: '<img src=x onerror=alert(1)>', title: '"><script>x</script>', fonts: 'javascript:alert(1)' });
    const html = await g.handle(new Request('https://example.com/')).text();
    assert.ok(!html.includes('<img src=x'));
    assert.ok(!html.includes('<script>x</script>'));
    assert.ok(!html.includes('javascript:'));
    assert.match(html, /fonts\.googleapis\.com/);
  } finally {
    mock.timers.reset();
  }
});

test('the closed page reopens by the wall clock and can skip fonts', async () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const html = await createServerGuard({ fonts: false }).handle(new Request('https://example.com/')).text();
    assert.match(html, /setInterval\(check,30000\)/);
    assert.match(html, /addEventListener\('pageshow',check\)/);
    assert.ok(!html.includes('fonts.googleapis.com'));
  } finally {
    mock.timers.reset();
  }
});

test('an exclude path without a leading slash still matches', () => {
  mock.timers.enable({ apis: ['Date'], now: SHABBAT });
  try {
    const g = createServerGuard({ exclude: ['api/payme/callback'] });
    assert.equal(g.handle(new Request('https://example.com/api/payme/callback?x=1')), undefined);
    assert.equal(g.handle(new Request('https://example.com/api/other')).status, 503);
  } finally {
    mock.timers.reset();
  }
});
