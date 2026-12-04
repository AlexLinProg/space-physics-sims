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

function scale() { return Math.min(W, H) / 2 / vals.zoom; }
function toScreen(x, y) { const s = scale(); return [W / 2 + x * s, H / 2 - y * s]; }

const DT = 2e-4; // шаг в годах, меньше орбиты Меркурия в ~1200 раз
let last = performance.now(), trailTick = 0;

function frame(now) {
  const real = Math.min((now - last) / 1000, 0.05);
  last = now;
  if (!paused) {
    const n = Math.min(Math.ceil(vals.speed * real / DT), 5000);
    for (let i = 0; i < n; i++) sim.step(vals.speed * real / n);
    if (++trailTick % 2 === 0) {
      for (const b of sim.bodies) { b.trail.push(b.x, b.y); if (b.trail.length > TRAIL * 2) b.trail.splice(0, 2); }
    }
  }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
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
  for (const b of sim.bodies) {
    const [sx, sy] = toScreen(b.x, b.y);
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(sx, sy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  document.getElementById('readout').innerHTML =
    t({ ru: 'Прошло лет: ', en: 'Years passed: ' }) + '<b>' + sim.time.toFixed(2) + '</b>';
}

reset();
requestAnimationFrame(frame);
