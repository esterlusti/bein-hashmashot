// Cloudflare Worker in front of any site (also sites on hosts you can't program,
// as long as the domain runs through Cloudflare). Route: example.com/*
import { createServerGuard } from 'bein-hashmashot/server';

const guard = createServerGuard({ city: 'jerusalem', siteName: 'שם האתר' });

export default {
  async fetch(request) {
    return guard.handle(request) ?? fetch(request);
  },
};
