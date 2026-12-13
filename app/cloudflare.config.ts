import { defineConfig } from 'cf/config';

// The practice room is a static site: `pnpm build` writes it to dist/, and
// `cf deploy ./dist` uploads that folder as an assets-only Worker.
export default defineConfig({
  worker: {
    name: 'drums',
    compatibilityDate: '2026-12-01',
    // No address of its own yet, so it deploys to the account's workers.dev address.
    // For a custom one, add e.g. `domains: ['drums.example.com']`: the zone must be on
    // the Cloudflare account that deploys.
  },
});
