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
  if (key === 'lmu') { setMu(); buildMap(); scene(); }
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

// частицы считаем в обычной, невращающейся системе: там сила зависит только от положения и времени,
// и leapfrog работает как в остальных симуляциях. во вращающуюся систему переводим только для рисования
let parts = [], time = 0, paused = false, maxDC = 0;
const H_MAX = 0.01, ETA = 0.01, TRAIL = 3000, MAX_PARTS = 60;

function accel(p, t) {
  const c = Math.cos(t), s = Math.sin(t);
  let dx = -mu * c - p.X, dy = -mu * s - p.Y;
  let r2 = dx * dx + dy * dy, r = Math.sqrt(r2), k = (1 - mu) / (r2 * r);
  p.ax = k * dx; p.ay = k * dy;
  p.d1 = r;
  let tff = r2 * r / (1 - mu);
  dx = (1 - mu) * c - p.X; dy = (1 - mu) * s - p.Y;
  r2 = dx * dx + dy * dy; r = Math.sqrt(r2); k = mu / (r2 * r);
  p.ax += k * dx; p.ay += k * dy;
  p.d2 = r;
  tff = Math.min(tff, r2 * r / mu);
  // шаг мельче, когда частица близко к телу (как в солнечной системе)
  p.h = Math.min(H_MAX, ETA * Math.sqrt(tff));
}

function advance(p, t0, span) {
  let done = 0;
  for (let i = 0; i < 20000 && done < span; i++) {
    const h = Math.min(p.h, span - done);
    p.VX += 0.5 * h * p.ax; p.VY += 0.5 * h * p.ay;
    p.X += h * p.VX; p.Y += h * p.VY;
    done += h;
    accel(p, t0 + done);
    p.VX += 0.5 * h * p.ax; p.VY += 0.5 * h * p.ay;
    if (p.d1 < R_STAR || p.d2 < R_PLANET) { p.dead = 'hit'; return; }
    if (p.X * p.X + p.Y * p.Y > 9) { p.dead = 'away'; return; }
    trailPoint(p, t0 + done);
  }
}

// след рисуем во вращающейся системе, новая точка - когда частица сдвинулась заметно
function trailPoint(p, t) {
  const c = Math.cos(t), s = Math.sin(t);
  const x = p.X * c + p.Y * s, y = -p.X * s + p.Y * c;
  const tr = p.trail, n = tr.length;
  const dx = x - tr[n - 2], dy = y - tr[n - 1];
  if (dx * dx + dy * dy > 0.004 * 0.004) {
    tr.push(x, y);
    if (tr.length > p.maxTrail * 2) tr.splice(0, Math.max(2, Math.round(p.maxTrail / 4)) * 2);
  }
}

// положение и скорость во вращающейся системе
function toRot(p) {
  const c = Math.cos(time), s = Math.sin(time);
  const x = p.X * c + p.Y * s, y = -p.X * s + p.Y * c;
  const vx = p.VX * c + p.VY * s + y, vy = -p.VX * s + p.VY * c - x;
  return [x, y, vx, vy];
}

// добавить частицу, координаты и скорость во вращающейся системе
function addRot(x, y, vx, vy, color, maxTrail = TRAIL) {
  const c = Math.cos(time), s = Math.sin(time);
  const ux = vx - y, uy = vy + x; // плюс скорость самой системы
  const p = {
    X: x * c - y * s, Y: x * s + y * c,
    VX: ux * c - uy * s, VY: ux * s + uy * c,
    color, trail: [x, y], dead: false, maxTrail,
    C0: C2(x, y) - vx * vx - vy * vy,
  };
  accel(p, time);
  if (parts.length >= MAX_PARTS) {
    const i = parts.findIndex(q => q.dead);
    parts.splice(i >= 0 ? i : 0, 1);
  }
  parts.push(p);
  return p;
}

// частица на круговой орбите радиуса r (во вращающейся системе почти стоит)
function addCirc(r, deg, color) {
  const a = deg * Math.PI / 180, v = Math.sqrt(1 / r) - r;
  addRot(r * Math.cos(a), r * Math.sin(a), -v * Math.sin(a), v * Math.cos(a), color);
}

function scene() {
  parts = []; time = 0; maxDC = 0;
  // головастики: чем дальше от L4 старт, тем шире качается
  addCirc(1, 65, '#ffe08a');
  addCirc(1, 78, '#ffb86b');
  addCirc(1, 95, '#ff8a5c');
  addCirc(1, -68, '#c9a8ff');
  addCirc(1, -85, '#9d8bff');
  // подкова: старт у L3 чуть дальше от звезды
  addCirc(1.012, 180, '#7dffb0');
  // у L1 и L2 частица не удерживается, след у них короткий, чтобы не путал картинку
  addRot(L[0].x - 0.004, 0, 0, 0, '#ff6b8a', 300);
  addRot(L[1].x + 0.004, 0, 0, 0, '#ff6b8a', 300);
}

function stepAll(span) {
  for (const p of parts) {
    if (p.dead) continue;
    advance(p, time, span);
  }
  time += span;
  for (const p of parts) {
    if (p.dead) continue;
    const [x, y, vx, vy] = toRot(p);
    maxDC = Math.max(maxDC, Math.abs(C2(x, y) - vx * vx - vy * vy - p.C0));
  }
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

  for (const p of parts) {
    const tr = p.trail;
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < tr.length; i += 2) {
      const x = cx + tr[i] * sc, y = cy - tr[i + 1] * sc;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (p.dead === 'away') continue;
    // упавшая частица в обычной системе стоит, а картинка вращается, поэтому её рисуем в конце следа
    const q = p.dead ? tr.slice(-2) : toRot(p);
    const [x, y] = scr(q[0], q[1]);
    ctx.fillStyle = p.dead ? '#ff5050' : p.color;
    ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  if (drag) {
    const [x0, y0] = scr(drag.x0, drag.y0), [x1, y1] = scr(drag.x1, drag.y1);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x0, y0, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  readout();
}

function readout() {
  const alive = parts.filter(p => !p.dead).length;
  const stable = mu < 0.0385;
  document.getElementById('readout').innerHTML =
    t({ ru: 'Оборотов планеты: ', en: 'Planet orbits: ' }) + '<b>' + (time / (2 * Math.PI)).toFixed(1) + '</b><br>' +
    t({ ru: 'Частиц: ', en: 'Particles: ' }) + '<b>' + alive + '</b>' +
    (alive < parts.length ? t({ ru: ' (ещё ' + (parts.length - alive) + ' улетели или упали)', en: ' (' + (parts.length - alive) + ' more flew away or crashed)' }) : '') + '<br>' +
    'L4, L5: <b>' + (stable ? t({ ru: 'устойчивы', en: 'stable' }) : t({ ru: 'неустойчивы', en: 'unstable' })) + '</b>' +
    t({ ru: ' (предел 0.0385)', en: ' (limit 0.0385)' }) + '<br>' +
    t({ ru: 'Ошибка константы Якоби: ', en: 'Jacobi constant error: ' }) + '<b>' + maxDC.toExponential(1) + '</b>';
}

let last = performance.now();
function frame(now) {
  const real = Math.max(0, Math.min((now - last) / 1000, 0.05)); // первый кадр бывает с меткой раньше старта
  last = now;
  if (!paused) stepAll(vals.speed * 2 * Math.PI * real);
  draw();
  requestAnimationFrame(frame);
}

// тап - частица, которая стоит во вращающейся системе; если потянуть, получит скорость
let drag = null;
const world = e => {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left - cx) / sc, -(e.clientY - r.top - cy) / sc];
};
canvas.addEventListener('pointerdown', e => {
  const [x, y] = world(e);
  drag = { x0: x, y0: y, x1: x, y1: y };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  [drag.x1, drag.y1] = world(e);
});
const COLORS = ['#ffffff', '#8affff', '#ffd36b', '#ff9de2', '#b4ff8a'];
canvas.addEventListener('pointerup', () => {
  if (!drag) return;
  const k = 0.3;
  addRot(drag.x0, drag.y0, (drag.x1 - drag.x0) * k, (drag.y1 - drag.y0) * k, COLORS[parts.length % COLORS.length]);
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });

document.getElementById('go').onclick = scene;
document.getElementById('clear').onclick = () => { parts = []; maxDC = 0; };
const pauseBtn = document.getElementById('pause');
pauseBtn.onclick = () => { paused = !paused; pauseBtn.classList.toggle('on', paused); };

ready = true;
setMu();
buildMap();
scene();
requestAnimationFrame(frame);
