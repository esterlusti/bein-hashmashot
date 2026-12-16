// Types for bein-hashmashot/server (src/server.js).
import type { Options, Texts, Closure } from './core.js';

export interface ServerOptions extends Options, Texts {
  /** Paths that stay open: a string matches a path and everything under it; or a RegExp. */
  exclude?: (string | RegExp)[];
  /**
   * Lets ?bein-hashmashot-preview show the closed page on any day.
   * true: anyone; a string: only ?bein-hashmashot-preview=<that string>. Default: false.
   */
  allowPreview?: boolean | string;
  /** Keep /robots.txt and /.well-known/* open. Default: true. */
  keepCrawlerFilesOpen?: boolean;
}

export interface ServerGuard {
  /**
   * Web-standard handler (Netlify Edge, Cloudflare Workers, Next.js, Deno, Bun):
   * a 503 Response while closed, otherwise undefined (let the request through).
   */
  handle(request: Request): Response | undefined;
  /** The closure for a URL, or null when the request may go through. */
  check(url: URL, now?: number): (Closure & { closed: true; preview?: boolean }) | null;
}

export function createServerGuard(options?: ServerOptions): ServerGuard;

/** Express / Connect middleware: app.use(expressMiddleware({ city: 'jerusalem' })) */
export function expressMiddleware(
  options?: ServerOptions,
): (req: { url: string; originalUrl?: string; method: string; headers: Record<string, string | string[] | undefined> }, res: any, next: () => void) => void;
