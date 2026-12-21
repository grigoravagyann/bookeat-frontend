// node apps/diner/assets/images/source/render-icon.cjs <repoRoot> [app-icon.png]
//
// Renders every Book[eat] app icon, in both apps, from the one icon raster (`app-icon.png` beside
// this file: ivory brackets round a fork, a peach plate and a knife, on a flat burgundy square,
// 1024 × 1024), with Playwright's Chromium as the canvas.
//
// The diner's iOS icon, Android adaptive layers (background, foreground, monochrome) and web
// favicon; the web's install icons (PNG and the SVGs that wrap them) and its favicon.
// The lettering and launch images still come from render-brand.cjs.
const path = require('node:path');
const fs = require('node:fs');

const [repo, given] = process.argv.slice(2).map((p) => p && path.resolve(p));
if (!repo) {
  console.error('usage: node render-icon.cjs <repoRoot> [app-icon.png]');
  process.exit(1);
}
const icon = given ?? path.join(__dirname, 'app-icon.png');
const { chromium } = require(path.join(repo, 'node_modules', '@playwright', 'test'));

// The icon's flat ground, read off its corner pixel at run time.
// Android's adaptive layers are 108 dp; every mask keeps a centred circle of 66 dp.
const SAFE_ZONE = 66 / 108;

// mode: 'full' the whole tile, opaque; 'ground' the ground colour alone, opaque;
//   'art' the art lifted off the ground, transparent; 'mono' the art's alpha in white.
// fit: for 'full', the share of the source square shown (1 = all of it, smaller crops in on the
//   art); for 'art' and 'mono', the diameter of the circle, as a share of the canvas, every art
//   pixel lies in.
const jobs = [
  // iOS and the store: the tile as drawn. Opaque, with no alpha channel, as the App Store requires.
  { file: 'apps/diner/assets/images/icon.png', size: 1024, mode: 'full', fit: 1 },
  { file: 'apps/diner/assets/images/adaptive-background.png', size: 1024, mode: 'ground' },
  {
    file: 'apps/diner/assets/images/adaptive-foreground.png',
    size: 1024,
    mode: 'art',
    fit: SAFE_ZONE * 0.98,
  },
  {
    file: 'apps/diner/assets/images/adaptive-monochrome.png',
    size: 1024,
    mode: 'mono',
    fit: SAFE_ZONE * 0.98,
  },
  // Tab icons: cropped in on the art so the brackets still read at 16–48 px.
  { file: 'apps/diner/assets/images/favicon.png', size: 48, mode: 'full', fit: 0.66 },
  // The web's install icons. The art already sits inside the maskable 80% circle.
  { file: 'apps/web/public/icon-512.png', size: 512, mode: 'full', fit: 1 },
  { file: 'apps/web/public/icon-maskable-512.png', size: 512, mode: 'full', fit: 1 },
  { file: 'apps/web/public/favicon-128.png', size: 128, mode: 'full', fit: 0.66, temp: true },
];

// SVG wrappers round a PNG, for the browsers that prefer an SVG icon.
const svgs = [
  { file: 'apps/web/public/icon.svg', from: 'apps/web/public/icon-512.png', size: 512 },
  {
    file: 'apps/web/public/icon-maskable.svg',
    from: 'apps/web/public/icon-maskable-512.png',
    size: 512,
  },
  { file: 'apps/web/public/favicon.svg', from: 'apps/web/public/favicon-128.png', size: 128 },
];

// Runs in the page.
function render(job) {
  const src = document.getElementById('icon');
  const W = src.naturalWidth;
  const H = src.naturalHeight;

  // 1. Once per page: read the ground off the corner, and lift the art off it. A pixel's alpha is
  //    how far it lies from the ground, against the farthest art colour (the ivory).
  if (!globalThis.__art) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0);
    const img = x.getImageData(0, 0, W, H);
    const d = img.data;
    const g = [d[0], d[1], d[2]];
    const dist = (i) => Math.hypot(d[i] - g[0], d[i + 1] - g[1], d[i + 2] - g[2]);
    let far = 0;
    for (let i = 0; i < d.length; i += 4) far = Math.max(far, dist(i));
    const art = x.createImageData(W, H);
    const a = art.data;
    const mono = x.createImageData(W, H);
    const m = mono.data;
    let r = 0;
    for (let y = 0; y < H; y++) {
      for (let X = 0; X < W; X++) {
        const i = (y * W + X) * 4;
        // The plate is a softer colour than the ivory: anything clearly off the ground is solid.
        const t = Math.min(1, Math.max(0, (dist(i) / far - 0.04) / 0.36));
        if (t > 0) {
          // Un-premultiply against the ground, so the edges carry no burgundy halo.
          for (let ch = 0; ch < 3; ch++) {
            a[i + ch] = Math.min(255, Math.max(0, Math.round((d[i + ch] - g[ch] * (1 - t)) / t)));
          }
          if (t > 0.25) r = Math.max(r, Math.hypot(X + 0.5 - W / 2, y + 0.5 - H / 2));
        }
        a[i + 3] = Math.round(t * 255);
        m[i] = m[i + 1] = m[i + 2] = 255;
        m[i + 3] = a[i + 3];
      }
    }
    const layer = (data) => {
      const p = document.createElement('canvas');
      p.width = W;
      p.height = H;
      p.getContext('2d').putImageData(data, 0, 0);
      return p;
    };
    globalThis.__art = {
      ground: `rgb(${g.join(',')})`,
      art: layer(art),
      mono: layer(mono),
      r,
    };
  }
  const A = globalThis.__art;

  const out = document.getElementById('out');
  const S = job.size;
  out.width = S;
  out.height = S;
  out.style.width = S + 'px';
  out.style.height = S + 'px';
  const o = out.getContext('2d');
  o.clearRect(0, 0, S, S);

  let from = src;
  let scale;
  if (job.mode === 'full' || job.mode === 'ground') {
    o.fillStyle = A.ground;
    o.fillRect(0, 0, S, S);
    if (job.mode === 'ground') return { ground: A.ground };
    scale = S / (W * job.fit);
  } else {
    from = job.mode === 'mono' ? A.mono : A.art;
    scale = (job.fit * S) / 2 / A.r;
  }

  // 2. Scale down in halving steps: one large drawImage step breaks up thin strokes.
  let layer = from;
  let s = scale;
  while (s < 0.5) {
    const next = document.createElement('canvas');
    next.width = Math.ceil(layer.width / 2);
    next.height = Math.ceil(layer.height / 2);
    const n = next.getContext('2d');
    n.imageSmoothingQuality = 'high';
    n.drawImage(layer, 0, 0, next.width, next.height);
    layer = next;
    s *= 2;
  }
  o.imageSmoothingEnabled = true;
  o.imageSmoothingQuality = 'high';
  const w = W * scale;
  o.drawImage(layer, (S - w) / 2, (S - H * scale) / 2, w, H * scale);
  return { ground: A.ground, artRadius: Math.round(A.r) };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const data = 'data:image/png;base64,' + fs.readFileSync(icon).toString('base64');
  await page.setContent(
    `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:transparent}canvas{display:block}</style></head>
<body><canvas id="out"></canvas><img id="icon" src="${data}" style="display:none"></body></html>`,
  );
  await page.locator('#icon').evaluate((img) => img.decode());
  for (const job of jobs) {
    const side = Math.max(job.size, 64);
    await page.setViewportSize({ width: side, height: side });
    const info = await page.evaluate(
      ([fn, job]) => new Function('return ' + fn)()(job),
      [render.toString(), job],
    );
    const file = path.join(repo, job.file);
    if (job.mode === 'full' || job.mode === 'ground') {
      // Opaque targets as a screenshot: an RGB PNG with no alpha channel.
      await page.locator('#out').screenshot({ path: file });
    } else {
      const url = await page.locator('#out').evaluate((c) => c.toDataURL('image/png'));
      fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    }
    console.log('wrote', job.file, `${job.size} × ${job.size}`, JSON.stringify(info));
  }
  await browser.close();

  for (const svg of svgs) {
    const png = fs.readFileSync(path.join(repo, svg.from)).toString('base64');
    fs.writeFileSync(
      path.join(repo, svg.file),
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${svg.size} ${svg.size}" role="img" aria-label="Book[eat]"><image width="${svg.size}" height="${svg.size}" href="data:image/png;base64,${png}"/></svg>\n`,
    );
    console.log('wrote', svg.file);
  }
  for (const job of jobs.filter((j) => j.temp)) fs.rmSync(path.join(repo, job.file));
})();
