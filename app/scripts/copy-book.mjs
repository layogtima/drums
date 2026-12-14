// After `vite build`: put the print-ready booklet next to the app, so the book view can
// offer it as a download. The PDFs are built by ../src/build.py into ../out/.
import { copyFileSync, existsSync } from 'node:fs';

for (const size of ['A4', 'Letter']) {
  const name = `hit-things-on-time-${size}.pdf`;
  const from = new URL(`../../out/${name}`, import.meta.url);
  if (!existsSync(from)) {
    console.error(`missing ../out/${name}: run python3 src/build.py in the repository root first`);
    process.exit(1);
  }
  copyFileSync(from, new URL(`../dist/${name}`, import.meta.url));
}
console.log('copied the booklet PDFs into dist/');
