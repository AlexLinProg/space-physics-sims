// ограниченная задача трёх тел: звезда и планета ходят по кругу, лёгкие частицы их не тянут.
// единицы: расстояние между телами 1, G(M1 + M2) = 1, тогда угловая скорость 1 и один оборот = 2pi.
// смотрим из системы, которая вращается вместе с планетой: звезда в (-mu, 0), планета в (1 - mu, 0)
const canvas = document.getElementById('c');
let W = 0, H = 0, sc = 1, cx = 0, cy = 0;
let ready = false;
let mu = 0.001, L = [];
const R_STAR = 0.07, R_PLANET = 0.035;
const ctx = fitCanvas(canvas, (w, h) => {
  W = w; H = h;
  sc = Math.min(w, h) / 2 / 1.45;
  cx = w / 2; cy = h / 2;
  if (ready) buildMap();
});
const vals = bindSliders(document.getElementById('panel'), key => {
  if (!ready) return;
  if (key === 'lmu') { setMu(); buildMap(); }
});

function setMu() {
  mu = Math.pow(10, vals.lmu);
  L = lagrangePoints(mu);
}

// 2 * эффективный потенциал (центробежный + гравитация). для частицы с нулевой скоростью это константа Якоби
function C2(x, y) {
  const r1 = Math.hypot(x + mu, y), r2 = Math.hypot(x - 1 + mu, y);
  return x * x + y * y + 2 * (1 - mu) / r1 + 2 * mu / r2;
}

// L1-L3 лежат на линии звезда-планета, ищем их методом Ньютона. L4 и L5 - вершины равносторонних треугольников
function lagrangePoints(mu) {
  const f = x => {
    const a = x + mu, b = x - 1 + mu;
    return x - (1 - mu) * a / Math.abs(a) ** 3 - mu * b / Math.abs(b) ** 3;
  };
  const newton = x => {
    for (let i = 0; i < 50; i++) {
      const d = (f(x + 1e-7) - f(x - 1e-7)) / 2e-7;
      x -= f(x) / d;
    }
    return x;
  };
  const h = Math.cbrt(mu / 3);
  const s3 = Math.sqrt(3) / 2;
  return [
    { x: newton(1 - mu - h), y: 0 },
    { x: newton(1 - mu + h), y: 0 },
    { x: newton(-1 - 5 * mu / 12), y: 0 },
    { x: 0.5 - mu, y: s3 },
    { x: 0.5 - mu, y: -s3 },
  ];
}

// карта потенциала считается один раз при смене mu или размера, потом просто рисуется картинкой
const mapCv = document.createElement('canvas');
const mapCtx = mapCv.getContext('2d');
const CELL = 1;

function buildMap() {
  const gw = Math.ceil(W / CELL), gh = Math.ceil(H / CELL);
  if (!gw || !gh) return;
  mapCv.width = gw; mapCv.height = gh;
  const img = mapCtx.createImageData(gw, gh);
  const cMin = 3 - mu + mu * mu; // в L4 и L5
  const lev = L.slice(0, 3).map(p => C2(p.x, p.y));
  const band = new Int16Array(gw * gh);
  const side = new Uint8Array(gw * gh);
  const bright = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const x = ((i + 0.5) * CELL - cx) / sc, y = -((j + 0.5) * CELL - cy) / sc;
      const c = C2(x, y);
      const q = Math.log10(Math.max(c - cMin, 0) + 1e-4); // от -4 на вершинах холмов и выше
      const k = j * gw + i;
      band[k] = Math.floor(q * 4);
      side[k] = (c > lev[0]) | (c > lev[1]) << 1 | (c > lev[2]) << 2;
      bright[k] = Math.max(0, Math.min(1, 1 - (q + 4) / 4.3));
    }
  }
  const d = img.data;
  for (let j = 0; j < gh; j++) {
    for (let i = 0; i < gw; i++) {
      const k = j * gw + i;
      const t = bright[k];
      let r = 12 + 70 * t * t, g = 16 + 50 * t, b = 34 + 100 * t;
      const kr = i + 1 < gw ? k + 1 : k, kd = j + 1 < gh ? k + gw : k;
      if (side[k] !== side[kr] || side[k] !== side[kd]) { r = (r + 2 * 255) / 3; g = (g + 2 * 200) / 3; b = (b + 2 * 120) / 3; }
      else if (band[k] !== band[kr] || band[k] !== band[kd]) { r += 25; g += 25; b += 35; }
      d[k * 4] = r; d[k * 4 + 1] = g; d[k * 4 + 2] = b; d[k * 4 + 3] = 255;
    }
  }
  mapCtx.putImageData(img, 0, 0);
}

const scr = (x, y) => [cx + x * sc, cy - y * sc];

function draw() {
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(mapCv, 0, 0, W, H);

  const [sx, sy] = scr(-mu, 0);
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath(); ctx.arc(sx, sy, R_STAR * sc, 0, Math.PI * 2); ctx.fill();
  const [px, py] = scr(1 - mu, 0);
  ctx.fillStyle = '#7fb8ff';
  ctx.beginPath(); ctx.arc(px, py, R_PLANET * sc, 0, Math.PI * 2); ctx.fill();

  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  L.forEach((p, i) => {
    const [x, y] = scr(p.x, p.y);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y);
    ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillText('L' + (i + 1), x, y + (i === 4 ? 18 : -9));
  });
}

function frame() {
  draw();
  requestAnimationFrame(frame);
}

ready = true;
setMu();
buildMap();
requestAnimationFrame(frame);
