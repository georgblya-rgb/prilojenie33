// One-time asset processor: removes the (near-uniform) background of the
// generated PNGs so they can be used as transparent billboards/sprites.
// Usage: node scripts/keyout.cjs
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const ROOT = path.join(__dirname, '..', 'public', 'assets');
const FILES = [
  'animals/deer.png', 'animals/boar.png', 'animals/rabbit.png', 'animals/bear.png',
  'weapons/rifle.png', 'weapons/shotgun.png', 'weapons/sniper.png',
  'env/car.png', 'env/tree.png', 'env/cabin.png'
];

const LO = 60;   // distance below this -> fully transparent
const HI = 120;  // distance above this -> fully opaque

function key(file) {
  const src = path.join(ROOT, file);
  const png = PNG.sync.read(fs.readFileSync(src));
  const { width: w, height: h, data } = png;

  // Estimate background colour from the image border.
  let r = 0, g = 0, b = 0, n = 0;
  const at = (x, y) => { const i = (w * y + x) << 2; r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; };
  for (let x = 0; x < w; x++) { at(x, 0); at(x, h - 1); }
  for (let y = 0; y < h; y++) { at(0, y); at(w - 1, y); }
  r /= n; g /= n; b /= n;
  const bg = [r | 0, g | 0, b | 0];

  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - r, dg = data[i + 1] - g, db = data[i + 2] - b;
    const d = Math.sqrt(dr * dr + dg * dg + db * db);
    let a;
    if (d <= LO) a = 0;
    else if (d >= HI) a = 255;
    else a = Math.round(((d - LO) / (HI - LO)) * 255);
    data[i + 3] = a;
  }

  const out = new PNG({ width: w, height: h });
  png.data.copy(out.data);
  out.colorType = 6;
  fs.writeFileSync(src, PNG.sync.write(out));
  console.log(file.padEnd(22), 'bg=', bg, '-> RGBA written');
}

for (const f of FILES) key(f);
console.log('Done.');
