// планета летит по прямой (Солнце тут не считаем, рядом с планетой это норм приближение),
// зонд пролетает мимо. единицы условные
const canvas = document.getElementById('c');
let W = 0, H = 0;
const ctx = fitCanvas(canvas, (w, h) => { W = w; H = h; });
const Y0 = 9, R_PLANET = 0.45, VIEW = 9;
let sim, planet, probe, v0, hist, crashed, planetView = false;
let ready = false;
const vals = bindSliders(document.getElementById('panel'), () => { if (ready) start(); });

function start() {
  sim = new NBody(0.01);
  const tCross = Y0 / vals.v; // когда зонд пересечёт линию движения планеты
  planet = sim.add({ x: -vals.U * tCross, y: 0, vx: vals.U, vy: 0, m: vals.mu / G });
  probe = sim.add({ x: vals.b, y: -Y0, vx: 0, vy: vals.v, m: 1e-12 });
  v0 = vals.v;
  hist = [];
  crashed = false;
}

document.getElementById('go').onclick = start;
const frameBtn = document.getElementById('frame');
frameBtn.onclick = () => { planetView = !planetView; frameBtn.classList.toggle('on', planetView); };

const DT = 0.002;
let last = performance.now();

function frame(now) {
  const real = Math.max(0, Math.min((now - last) / 1000, 0.05)); // первый кадр бывает с меткой раньше старта
  last = now;
  if (!crashed && sim.time < 40) {
    const n = Math.ceil(real / DT);
    for (let i = 0; i < n; i++) {
      sim.step(real / n);
      if (Math.hypot(probe.x - planet.x, probe.y - planet.y) < R_PLANET) { crashed = true; break; }
    }
    hist.push({
      t: sim.time, px: probe.x, py: probe.y, qx: planet.x, qy: planet.y,
      v: Math.hypot(probe.vx, probe.vy),
      vr: Math.hypot(probe.vx - planet.vx, probe.vy - planet.vy),
    });
  }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const graphH = Math.min(90, H * 0.22);
  const vh = H - graphH;
  const s = Math.min(W, vh) / 2 / VIEW;
  const cx = planetView ? planet.x : 0, cy = planetView ? planet.y : 0;
  const scr = (x, y) => [W / 2 + (x - cx) * s, vh / 2 - (y - cy) * s];

  // след зонда: в виде от планеты вычитаем её положение в тот же момент
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  hist.forEach((h, i) => {
    const x = planetView ? h.px - h.qx + planet.x : h.px;
    const y = planetView ? h.py - h.qy + planet.y : h.py;
    const [sx, sy] = scr(x, y);
    i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
  });
  ctx.stroke();

  const [px, py] = scr(planet.x, planet.y);
  ctx.fillStyle = '#d9b38c';
  ctx.beginPath(); ctx.arc(px, py, R_PLANET * s, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d9b38c88';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + planet.vx * s * 0.6, py); ctx.stroke();

  const [zx, zy] = scr(probe.x, probe.y);
  ctx.fillStyle = crashed ? '#ff5050' : '#fff';
  ctx.beginPath(); ctx.arc(zx, zy, 3, 0, Math.PI * 2); ctx.fill();

  drawGraph(vh, graphH);

  const cur = hist.length ? hist[hist.length - 1] : { v: v0, vr: 0 };
  const dv = cur.v - v0;
  let html = t({ ru: 'Скорость зонда: была ', en: 'Probe speed: was ' }) + '<b>' + v0.toFixed(2) + '</b>' +
    t({ ru: ', сейчас ', en: ', now ' }) + '<b>' + cur.v.toFixed(2) +
    '</b> (' + (dv >= 0 ? '+' : '') + dv.toFixed(2) + ')<br>' +
    t({ ru: 'Относительно планеты: ', en: 'Relative to the planet: ' }) + '<b>' + cur.vr.toFixed(2) + '</b>';
  if (crashed) html += '<br>' + t({ ru: 'Зонд врезался в планету', en: 'The probe hit the planet' });
  document.getElementById('readout').innerHTML = html;
}

// внизу график: скорость в обычной системе (жёлтая) и относительно планеты (синяя)
function drawGraph(top, h) {
  ctx.fillStyle = '#0b0f1a';
  ctx.fillRect(0, top, W, h);
  if (hist.length < 2) return;
  const tMax = Math.max(10, hist[hist.length - 1].t);
  const vMax = Math.max(v0 + 2 * vals.U, v0 + vals.U) * 1.1 + 0.1;
  const line = (key, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    hist.forEach((p, i) => {
      const x = p.t / tMax * W, y = top + h - 4 - p[key] / vMax * (h - 8);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  };
  line('vr', '#6fb3ff');
  line('v', '#ffc56b');
}

ready = true;
start();
requestAnimationFrame(frame);
