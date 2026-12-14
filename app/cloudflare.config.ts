import { defineConfig } from 'cf/config';

// The practice room is a static site: `pnpm build` writes it to dist/, and
// `cf deploy ./dist` uploads that folder as an assets-only Worker.
export default defineConfig({
  worker: {
    name: 'drums',
    compatibilityDate: '2026-12-01',
    // The public address, printed as a QR code in the booklet. Its zone must be on the
    // Cloudflare account that deploys.
    domains: ['drums.layogtima.com'],
  },
});
