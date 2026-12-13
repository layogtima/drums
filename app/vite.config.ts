import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// `pnpm phone` writes a self-signed certificate to .cert/. With it the dev and preview
// servers speak HTTPS, which a phone on the same Wi-Fi needs before it will hand over the microphone.
const cert = existsSync('.cert/cert.pem') && existsSync('.cert/key.pem');
const https = cert ? { key: readFileSync('.cert/key.pem'), cert: readFileSync('.cert/cert.pem') } : undefined;

export default defineConfig({
  // Relative asset paths, so the built site works at a domain root or in a subfolder.
  base: './',
  server: { https },
  preview: { https },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
