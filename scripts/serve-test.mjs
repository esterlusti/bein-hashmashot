// A tiny static server for the browser test pages (test/browser/*.html) and the
// example (examples/static-html). Run: npm run serve, then open
// http://localhost:4789/test/browser/default.html
//
// Test hooks:
//   ?fake-date=2026-12-19T10:00:00Z  the server's Date header says this time (also when
//                                    the page that asks has it in its own address)
//   ?fake-503                        answer with status 503
//   ?delay=1500                      wait that many ms before answering (a slow file)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const port = Number(process.env.PORT) || 4789;

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root)) {
      res.statusCode = 403;
      return res.end();
    }
    const ref = req.headers.referer ? new URL(req.headers.referer).searchParams : new URLSearchParams();
    const fake = url.searchParams.get('fake-date') || ref.get('fake-date');
    if (fake) res.setHeader('Date', new Date(fake).toUTCString());
    if (url.searchParams.has('fake-503')) res.statusCode = 503;
    const delay = Number(url.searchParams.get('delay'));
    if (delay > 0) await new Promise((r) => setTimeout(r, Math.min(delay, 10000)));
    try {
      const body = await readFile(file);
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.statusCode = 404;
      res.end('not found');
    }
  })
  .listen(port, () => console.log(`http://localhost:${port}/test/browser/default.html`));
