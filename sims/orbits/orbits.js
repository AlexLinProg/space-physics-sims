// большие полуоси (а.е.) и массы (в массах Солнца), орбиты пока круглые
const PLANETS = [
  { name: { ru: 'Меркурий', en: 'Mercury' }, a: 0.387, m: 1.66e-7, r: 2.5, color: '#b5a99a' },
  { name: { ru: 'Венера', en: 'Venus' }, a: 0.723, m: 2.45e-6, r: 3.5, color: '#e8c27a' },
  { name: { ru: 'Земля', en: 'Earth' }, a: 1.0, m: 3.0e-6, r: 3.7, color: '#5aa7ff' },
  { name: { ru: 'Марс', en: 'Mars' }, a: 1.524, m: 3.2e-7, r: 3, color: '#e0603a' },
  { name: { ru: 'Юпитер', en: 'Jupiter' }, a: 5.203, m: 9.55e-4, r: 6, color: '#d9b38c' },
  { name: { ru: 'Сатурн', en: 'Saturn' }, a: 9.537, m: 2.86e-4, r: 5.5, color: '#e6d39a' },
  { name: { ru: 'Уран', en: 'Uranus' }, a: 19.19, m: 4.37e-5, r: 4.5, color: '#9ee3e8' },
  { name: { ru: 'Нептун', en: 'Neptune' }, a: 30.07, m: 5.15e-5, r: 4.5, color: '#5b7cff' },
];

const canvas = document.getElementById('c');
let W = 0, H = 0;
const ctx = fitCanvas(canvas, (w, h) => { W = w; H = h; });

let sim, paused = false;
const TRAIL = 400;

function reset() {
  sim = new NBody();
  sim.add({ name: { ru: 'Солнце', en: 'Sun' }, x: 0, y: 0, vx: 0, vy: 0, m: 1, r: 9, color: '#ffd36b', trail: [] });
  PLANETS.forEach((p, i) => {
    const ang = i * 2.1; // разбросал по кругу, чтобы не стояли в линию
    const v = Math.sqrt(G * (1 + p.m) / p.a);
    sim.add({
      name: p.name, m: p.m, r: p.r, color: p.color, trail: [],
      x: p.a * Math.cos(ang), y: p.a * Math.sin(ang),
      vx: -v * Math.sin(ang), vy: v * Math.cos(ang),
    });
  });
  sim.fixMomentum();
}

const vals = bindSliders(document.getElementById('panel'));
document.getElementById('pause').onclick = () => { paused = !paused; };
document.getElementById('reset').onclick = reset;
document.getElementById('clear').onclick = () => {
  sim.bodies = sim.bodies.filter(b => !b.mine);
  sim.accel();
};

// 2-й закон Кеплера: секторы за равное время
let showAreas = false, areas = null;
const areasBtn = document.getElementById('areas');
areasBtn.onclick = () => {
  showAreas = !showAreas;
  areasBtn.classList.toggle('on', showAreas);
  areas = null;
};

function trackAreas() {
  const b = focusBody(), sun = sim.bodies[0];
  const p = [b.x - sun.x, b.y - sun.y];
  if (!areas || areas.body !== b) {
    const el = elements(b);
    areas = { body: b, dt: el.bound ? el.T / 12 : 0.05, t0: sim.time, segs: [[p]] };
    return;
  }
  const seg = areas.segs[areas.segs.length - 1];
  seg.push(p);
  if (sim.time - areas.t0 >= areas.dt) {
    areas.t0 += areas.dt;
    areas.segs.push([p]);
    if (areas.segs.length > 12) areas.segs.shift();
  }
}

function drawAreas() {
  const sun = sim.bodies[0];
  const [cx, cy] = toScreen(sun.x, sun.y);
  areas.segs.forEach((seg, i) => {
    if (seg.length < 2) return;
    ctx.fillStyle = i % 2 ? 'rgba(111,179,255,0.25)' : 'rgba(255,197,107,0.25)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (const [x, y] of seg) { const [sx, sy] = toScreen(sun.x + x, sun.y + y); ctx.lineTo(sx, sy); }
    ctx.closePath();
    ctx.fill();
  });
}

// запуск своего тела: тап = круговая орбита вокруг Солнца, протяжка = своя скорость
const EARTH_M = 3.0e-6;
let kind = 'planet';
document.querySelectorAll('[data-kind]').forEach(b => b.addEventListener('click', () => {
  kind = b.dataset.kind;
  document.querySelectorAll('[data-kind]').forEach(x => x.classList.toggle('on', x === b));
}));
let drag = null;

function toWorld(sx, sy) { const s = scale(); return [(sx - W / 2) / s, (H / 2 - sy) / s]; }
function pointer(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  const [sx, sy] = pointer(e);
  drag = { sx, sy, ex: sx, ey: sy };
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return;
  [drag.ex, drag.ey] = pointer(e);
});
canvas.addEventListener('pointerup', () => {
  if (!drag) return;
  launch(drag);
  drag = null;
});
canvas.addEventListener('pointercancel', () => { drag = null; });

function launch(d) {
  const [x, y] = toWorld(d.sx, d.sy);
  const sun = sim.bodies[0];
  const comet = kind === 'comet';
  let vx, vy;
  const len = Math.hypot(d.ex - d.sx, d.ey - d.sy);
  if (len < 8) {
    const rx = x - sun.x, ry = y - sun.y, r = Math.hypot(rx, ry) || 1e-3;
    const v = Math.sqrt(G * sun.m / r);
    vx = sun.vx - v * ry / r; vy = sun.vy + v * rx / r;
  } else {
    // стрелка в четверть экрана = круговая скорость в этой точке, так удобно при любом масштабе
    const r = Math.hypot(x - sun.x, y - sun.y) || 1e-3;
    const k = Math.sqrt(G * sun.m / r) / (Math.min(W, H) / 4);
    vx = sun.vx + (d.ex - d.sx) * k;
    vy = sun.vy - (d.ey - d.sy) * k;
  }
  sim.add({
    mine: true, comet, x, y, vx, vy, trail: [],
    m: comet ? 1e-12 : EARTH_M * 10 ** vals.mass,
    r: comet ? 2.5 : 3 + vals.mass,
    color: comet ? '#cfe8ff' : '#7dffb0',
    name: comet ? { ru: 'комета', en: 'comet' } : { ru: 'моя планета', en: 'my planet' },
  });
}

function scale() { return Math.min(W, H) / 2 / vals.zoom; }
function toScreen(x, y) { const s = scale(); return [W / 2 + x * s, H / 2 - y * s]; }

const DT = 2e-4; // шаг в годах, меньше орбиты Меркурия в ~1200 раз
let last = performance.now(), trailTick = 0;

function frame(now) {
  const real = Math.max(0, Math.min((now - last) / 1000, 0.05)); // первый кадр бывает с меткой раньше старта
  last = now;
  if (!paused) {
    // шаг уменьшается при близких пролётах, если не успели за кадр, симуляция просто чуть притормозит
    const span = vals.speed * real;
    let done = 0;
    for (let i = 0; i < 20000 && done < span; i++) {
      const h = Math.min(sim.safeDt(DT), span - done);
      sim.step(h);
      done += h;
    }
    if (showAreas) trackAreas();
    if (++trailTick % 2 === 0) {
      for (const b of sim.bodies) { b.trail.push(b.x, b.y); if (b.trail.length > TRAIL * 2) b.trail.splice(0, 2); }
    }
  }
  draw();
  requestAnimationFrame(frame);
}

// оскулирующие элементы орбиты относительно Солнца
function elements(b) {
  const sun = sim.bodies[0];
  const rx = b.x - sun.x, ry = b.y - sun.y, vx = b.vx - sun.vx, vy = b.vy - sun.vy;
  const mu = G * (sun.m + b.m);
  const r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy;
  const E = v2 / 2 - mu / r;
  const h = rx * vy - ry * vx;
  const e = Math.sqrt(Math.max(0, 1 + 2 * E * h * h / (mu * mu)));
  if (E >= 0) return { r, e, bound: false };
  const a = -mu / (2 * E);
  const T = 2 * Math.PI * Math.sqrt(a * a * a / mu);
  return { r, e, a, T, bound: true };
}

function focusBody() {
  const mine = sim.bodies.filter(b => b.mine);
  return mine.length ? mine[mine.length - 1] : sim.bodies[3];
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  if (showAreas && areas) drawAreas();
  for (const b of sim.bodies) {
    if (b.trail.length > 2) {
      ctx.strokeStyle = b.color + '66';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < b.trail.length; i += 2) {
        const [sx, sy] = toScreen(b.trail[i], b.trail[i + 1]);
        i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
      }
      ctx.stroke();
    }
  }
  const sun = sim.bodies[0];
  for (const b of sim.bodies) {
    const [sx, sy] = toScreen(b.x, b.y);
    if (b.comet) {
      // хвост смотрит от Солнца и длиннее, когда комета ближе
      const dx = b.x - sun.x, dy = b.y - sun.y, r = Math.hypot(dx, dy) || 1;
      const L = Math.min(60, 25 / r);
      const g = ctx.createLinearGradient(sx, sy, sx + dx / r * L, sy - dy / r * L);
      g.addColorStop(0, 'rgba(200,230,255,0.8)');
      g.addColorStop(1, 'rgba(200,230,255,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx / r * L, sy - dy / r * L); ctx.stroke();
    }
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (drag) {
    const len = Math.hypot(drag.ex - drag.sx, drag.ey - drag.sy);
    ctx.strokeStyle = '#7dffb0';
    ctx.fillStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(drag.sx, drag.sy, 4, 0, Math.PI * 2); ctx.fill();
    if (len >= 8) {
      ctx.beginPath(); ctx.moveTo(drag.sx, drag.sy); ctx.lineTo(drag.ex, drag.ey); ctx.stroke();
    }
  }
  const fb = focusBody();
  const el = elements(fb);
  const [fx, fy] = toScreen(fb.x, fb.y);
  ctx.strokeStyle = '#ffffff88';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(fx, fy, fb.r + 5, 0, Math.PI * 2); ctx.stroke();

  let html = t({ ru: 'Прошло лет: ', en: 'Years passed: ' }) + '<b>' + sim.time.toFixed(2) + '</b><br>' +
    t(fb.name) + ': r = <b>' + el.r.toFixed(2) + '</b> ' + t({ ru: 'а.е.', en: 'AU' }) +
    ', e = <b>' + el.e.toFixed(3) + '</b><br>';
  if (el.bound) {
    html += 'a = <b>' + el.a.toFixed(3) + '</b> ' + t({ ru: 'а.е.', en: 'AU' }) +
      ', T = <b>' + el.T.toFixed(3) + '</b> ' + t({ ru: 'лет', en: 'yr' }) +
      '<br>T&sup2; / a&sup3; = <b>' + (el.T * el.T / el.a ** 3).toFixed(4) + '</b>';
  } else {
    html += t({ ru: 'Орбита незамкнутая: тело улетает навсегда', en: 'Open orbit: the body escapes for good' });
  }
  document.getElementById('readout').innerHTML = html;
}

reset();
requestAnimationFrame(frame);
