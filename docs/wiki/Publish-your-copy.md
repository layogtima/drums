# Publish your copy

The app is a plain static website: `pnpm build` writes it to `app/dist/`, and any host that serves files can put it online. It does need **https**, or browsers won't let it use the microphone. Every host below gives you that for free.

## Put your address in
Your copy will live at a new address, and that address is written in a few places. Change every one, so links, previews and the QR code all point at your copy and not at the original:

| Where | What to change |
|---|---|
| `src/content.py` | `SITE` near the top: it becomes the QR code and the address printed in the book |
| `app/index.html` | the canonical link, the `og:url`, `og:image` and `twitter:image` tags, and the addresses in the structured data block |
| `app/cloudflare.config.ts` | `domains` (or delete that line to use a free `workers.dev` address), and `name` |
| `app/scripts/share-media.mjs` | the address written on the share image |
| `README.md` | the links at the top |

Then rebuild the book, so the QR code changes too, and remake the share image and icons:

```sh
python3 src/build.py
cd app && node scripts/share-media.mjs
```

Scan the new QR code with your phone before you print anything.

## Cloudflare (what the original uses)
**From your computer:**
```sh
cd app
pnpm exec cf auth login
pnpm cf:check      # a dry run: shows what would be uploaded, sends nothing
pnpm cf:deploy     # runs every check, then deploys
```
A custom domain in `domains` has to be on the Cloudflare account you sign in with.

**Or let Cloudflare build it on every push.** In the Workers dashboard, connect your fork and set:
- **Root directory:** `app`
- **Build command:** `pnpm install --frozen-lockfile && pnpm build`
- **Deploy command:** `npx wrangler deploy --assets ./dist --name YOUR-WORKER-NAME --compatibility-date 2026-12-01`

## Netlify, Vercel or similar
- **Base directory:** `app`
- **Build command:** `pnpm build`
- **Publish directory:** `dist`

## GitHub Pages
Build it locally or in an Action with `cd app && pnpm build`, and publish the contents of `app/dist/`. The app uses relative paths, so it works from a sub-folder address such as `you.github.io/drums/` too.

## One thing to know
`pnpm build` copies the two PDFs from `out/` into the site, so the book's download links work. Build the book before the app whenever you've changed it.
