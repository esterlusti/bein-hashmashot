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
    assert.match(html, /במוצאי שבת בשעה \d\d:\d\d/);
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

test('weekday requests go through; preview shows the closed page', async () => {
  mock.timers.enable({ apis: ['Date'], now: TUESDAY });
  try {
    const g = createServerGuard();
    assert.equal(g.handle(new Request('https://example.com/')), undefined);
    const preview = g.handle(new Request('https://example.com/?shabbat-guard-preview'));
    assert.equal(preview.status, 503);
    assert.equal(createServerGuard({ allowPreview: false }).handle(new Request('https://example.com/?shabbat-guard-preview')), undefined);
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
