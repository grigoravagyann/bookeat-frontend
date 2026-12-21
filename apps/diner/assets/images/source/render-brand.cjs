// node apps/diner/assets/images/source/render-brand.cjs <repoRoot>
//
// Renders every raster of the Book[eat] logo, in both apps: the icon's mark (brackets, fork, plate
// and knife) in the logo burgundy, with "Book[eat]" under it in Yalla Serif Bold. The mark is
// drawn from the same shapes, in the same coordinates, as the launch animation's strokes in
// apps/diner/src/components/launch/mark.ts: change one, change both. Playwright's Chromium draws it.
//
// The diner's launch-animation layers, welcome logo and Explore wordmark, and the web's ivory
// wordmark. The web's og-card.png is drawn from that wordmark by
// apps/web/scripts/generate-og-card.mjs afterwards. The app icons and favicons come from the
// icon raster instead: render-icon.cjs beside this file.
const path = require('node:path');
const fs = require('node:fs');

const repo = process.argv[2] && path.resolve(process.argv[2]);
if (!repo) {
  console.error('usage: node render-brand.cjs <repoRoot>');
  process.exit(1);
}
const { chromium } = require(path.join(repo, 'node_modules', '@playwright', 'test'));
const font = path.join(repo, 'apps/diner/assets/fonts/YallaSerif-700.ttf');

const INK = '#6B1121'; // colors.logoInk
const PLATE = '#F6AE8E'; // the icon's peach plate
const IVORY = '#FFF7EA';

// The logo's 1024 frame. MARK_TRANSFORM is mark.ts's: it places the icon's own coordinates.
const MARK_TRANSFORM = 'translate(128 0.5) scale(0.75)';
const BASELINE = 797;
const FONT_SIZE = 184;

const mark = `<g transform="${MARK_TRANSFORM}" fill="none" stroke="${INK}">
<path stroke-width="49" d="M 374 294.5 H 280.5 V 729.5 H 374 M 650 294.5 H 743.5 V 729.5 H 650"/>
<g stroke-width="21" stroke-linecap="round" stroke-linejoin="round">
<path d="M 337 410 V 493 H 389 V 410 M 363 410 V 630"/>
<path d="M 658 410 Q 720 480 658 547 V 630"/></g>
<circle cx="509" cy="512" r="92" stroke-width="23" stroke="${PLATE}"/></g>`;
const lettering = (colour) =>
  `<text x="518" y="${BASELINE}" text-anchor="middle" font-family="Brand" font-size="${FONT_SIZE}" fill="${colour}">Book[eat]</text>`;

// Each is the whole 1024 frame, or, with `trim`, cut to its ink with two pixels of air.
const jobs = [
  { file: 'apps/diner/assets/images/splash-mark.png', art: mark },
  { file: 'apps/diner/assets/images/splash-wordmark.png', art: lettering(INK) },
  { file: 'apps/diner/assets/images/welcome-logo.png', art: mark + lettering(INK), trim: true },
  { file: 'apps/diner/assets/images/explore-wordmark.png', art: lettering(INK), trim: true },
  { file: 'apps/web/src/assets/wordmark.png', art: lettering(IVORY), trim: true },
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  const face = fs.readFileSync(font).toString('base64');
  for (const job of jobs) {
    await page.setContent(`<!doctype html><style>
@font-face{font-family:Brand;src:url(data:font/ttf;base64,${face})}
html,body{margin:0;background:transparent}svg{display:block}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${job.art}</svg>`);
    await page.evaluate(async () => {
      await document.fonts.load('100px Brand');
      await document.fonts.ready;
    });
    const shot = await page.screenshot({ omitBackground: true });
    // The ink's box, read off the pixels.
    const box = await page.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 1024;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, 1024, 1024).data;
        let [x0, y0, x1, y1] = [1024, 1024, -1, -1];
        for (let i = 3; i < d.length; i += 4) {
          if (d[i] < 8) continue;
          const px = ((i - 3) / 4) % 1024;
          const py = Math.floor((i - 3) / 4 / 1024);
          x0 = Math.min(x0, px);
          x1 = Math.max(x1, px);
          y0 = Math.min(y0, py);
          y1 = Math.max(y1, py);
        }
        return { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
      },
      `data:image/png;base64,${shot.toString('base64')}`,
    );
    const clip = { x: box.x - 2, y: box.y - 2, width: box.width + 4, height: box.height + 4 };
    const png = job.trim ? await page.screenshot({ omitBackground: true, clip }) : shot;
    fs.writeFileSync(path.join(repo, job.file), png);
    console.log('wrote', job.file, 'ink', JSON.stringify(box));
  }
  await browser.close();
})();
