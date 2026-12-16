// Next.js — on Next 16 this file is `proxy.js` at the project root (or in src/);
// on Next 13–15 call it `middleware.js` and export `middleware` instead of `proxy`.
import { createServerGuard } from 'bein-hashmashot/server';

const guard = createServerGuard({ city: 'jerusalem', siteName: 'שם האתר' });

export function proxy(request) {
  return guard.handle(request); // undefined → continue
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|bein-hashmashot.js).*)'],
};
