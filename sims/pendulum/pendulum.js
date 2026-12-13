// двойной маятник: уравнения гамильтона в углах и импульсах, неявная средняя точка.
// leapfrog тут не подходит, кинетическая энергия зависит от углов
const canvas = document.getElementById('c');
let W = 0, H = 0;
const ctx = fitCanvas(canvas, (w, h) => { W = w; H = h; });
const DEG = Math.PI / 180;
const DT = 0.002;
let P = [];          // маятники: {s: [th1, th2, p1, p2], trail: [...]}
let time = 0, E0 = 0, tSep = null, sepHist = [], paused = false, dragging = 0, ready = false;
let m1, m2, l1, l2, g;

const vals = bindSliders(document.getElementById('panel'), () => { if (ready) start(); });

// производные состояния [th1, th2, p1, p2]
function deriv(s, out) {
  const d = s[0] - s[1], c = Math.cos(d), sn = Math.sin(d);
  const D = m1 + m2 * sn * sn;
  const p1 = s[2], p2 = s[3];
  const C1 = p1 * p2 * sn / (l1 * l2 * D);
  const C2 = (m2 * l2 * l2 * p1 * p1 + (m1 + m2) * l1 * l1 * p2 * p2 - 2 * m2 * l1 * l2 * p1 * p2 * c) *
    Math.sin(2 * d) / (2 * l1 * l1 * l2 * l2 * D * D);
  out[0] = (l2 * p1 - l1 * p2 * c) / (l1 * l1 * l2 * D);
  out[1] = ((m1 + m2) * l1 * p2 - m2 * l2 * p1 * c) / (m2 * l1 * l2 * l2 * D);
  out[2] = -(m1 + m2) * g * l1 * Math.sin(s[0]) - C1 + C2;
  out[3] = -m2 * g * l2 * Math.sin(s[1]) + C1 - C2;
}

function energy(s) {
  const d = s[0] - s[1], p1 = s[2], p2 = s[3];
  const D = m1 + m2 * Math.sin(d) ** 2;
  const T = (m2 * l2 * l2 * p1 * p1 + (m1 + m2) * l1 * l1 * p2 * p2 - 2 * m2 * l1 * l2 * p1 * p2 * Math.cos(d)) /
    (2 * m2 * l1 * l1 * l2 * l2 * D);
  return T - (m1 + m2) * g * l1 * Math.cos(s[0]) - m2 * g * l2 * Math.cos(s[1]);
}

// s_new = s + h * f((s + s_new) / 2), решаем простыми итерациями (сходится за 4-6 шагов)
const k = [0, 0, 0, 0], k2 = [0, 0, 0, 0], mid = [0, 0, 0, 0];
function step(s, h) {
  deriv(s, k);
  for (let it = 0; it < 12; it++) {
    for (let i = 0; i < 4; i++) mid[i] = s[i] + 0.5 * h * k[i];
    deriv(mid, k2);
    let diff = 0;
    for (let i = 0; i < 4; i++) { diff = Math.max(diff, Math.abs(k2[i] - k[i])); k[i] = k2[i]; }
    if (diff * h < 1e-13) break;
  }
  for (let i = 0; i < 4; i++) s[i] += h * k[i];
}

function start() {
  ({ m1, m2, l1, l2, g } = vals);
  const n = vals.n, eps = Math.pow(10, vals.eps);
  P = [];
  for (let i = 0; i < n; i++) {
    P.push({ s: [vals.th1 * DEG, vals.th2 * DEG + i * eps, 0, 0], trail: [] });
  }
  E0 = energy(P[0].s);
  time = 0;
  tSep = null;
  sepHist = [];
}

// сколько точек следа держать: чем больше маятников, тем короче след у каждого
function trailLen() { return Math.max(30, Math.min(600, Math.floor(6000 / P.length))); }

function pos(s) {
  const x1 = l1 * Math.sin(s[0]), y1 = l1 * Math.cos(s[0]);
  return [x1, y1, x1 + l2 * Math.sin(s[1]), y1 + l2 * Math.cos(s[1])];
}

function color(i, a) {
  if (P.length === 1) return 'rgba(111,179,255,' + a + ')';
  if (P.length === 2) return i ? 'rgba(255,197,107,' + a + ')' : 'rgba(111,179,255,' + a + ')';
  return 'hsla(' + Math.round(200 + 300 * i / (P.length - 1)) % 360 + ',90%,65%,' + a + ')';
}

let last = performance.now();
function frame(now) {
  const real = Math.max(0, Math.min((now - last) / 1000, 0.05)); // первый кадр бывает с меткой раньше старта
  last = now;
  if (!paused && !dragging) {
    const span = real * vals.speed;
    const n = Math.max(1, Math.ceil(span / DT));
    for (let j = 0; j < n; j++) for (const p of P) step(p.s, span / n);
    time += span;
    const L = trailLen();
    for (const p of P) {
      const q = pos(p.s);
      p.trail.push(q[2], q[3]);
      if (p.trail.length > 2 * L) p.trail.splice(0, p.trail.length - 2 * L);
    }
    if (P.length > 1) {
      const a = P[0].s, b = P[1].s;
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      sepHist.push(time, d);
      if (tSep === null && d > 1) tSep = time;
    }
  }
  draw();
  requestAnimationFrame(frame);
}

let cx = 0, cy = 0, sc = 1, vh = 0;
function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const graphH = P.length > 1 ? Math.min(90, H * 0.22) : 0;
  vh = H - graphH;
  sc = Math.min(W, vh) / 2 * 0.9 / (l1 + l2);
  cx = W / 2; cy = vh / 2;

  // следы нижних грузов
  ctx.lineWidth = P.length > 20 ? 1 : 1.5;
  P.forEach((p, i) => {
    const tr = p.trail;
    if (tr.length < 4) return;
    ctx.strokeStyle = color(i, P.length > 20 ? 0.35 : 0.6);
    ctx.beginPath();
    ctx.moveTo(cx + tr[0] * sc, cy + tr[1] * sc);
    for (let j = 2; j < tr.length; j += 2) ctx.lineTo(cx + tr[j] * sc, cy + tr[j + 1] * sc);
    ctx.stroke();
  });

  // стержни и грузы, первый маятник рисуем последним, чтобы он был сверху
  const r1 = 3 + 3 * Math.sqrt(m1), r2 = 3 + 3 * Math.sqrt(m2);
  const many = P.length > 20;
  for (let i = P.length - 1; i >= 0; i--) {
    const [x1, y1, x2, y2] = pos(P[i].s);
    ctx.strokeStyle = color(i, many ? 0.25 : 0.8);
    ctx.lineWidth = many ? 1 : 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + x1 * sc, cy + y1 * sc);
    ctx.lineTo(cx + x2 * sc, cy + y2 * sc);
    ctx.stroke();
    ctx.fillStyle = color(i, 1);
    const rs = many ? 0.5 : 1;
    ctx.beginPath(); ctx.arc(cx + x1 * sc, cy + y1 * sc, r1 * rs, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + x2 * sc, cy + y2 * sc, r2 * rs, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#8a96b3';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();

  if (graphH) drawGraph(vh, graphH);

  const scale = (m1 + m2) * g * l1 + m2 * g * l2;
  const dE = Math.abs(energy(P[0].s) - E0) / scale;
  let html = t({ ru: 'Время: ', en: 'Time: ' }) + '<b>' + time.toFixed(1) + ' ' + t({ ru: 'с', en: 's' }) + '</b>';
  if (P.length > 1) {
    html += '<br>' + t({ ru: 'Разошлись (разница углов больше 1 рад): ', en: 'Split apart (angles differ by more than 1 rad): ' }) +
      '<b>' + (tSep === null ? t({ ru: 'ещё нет', en: 'not yet' }) : t({ ru: 'через ', en: 'after ' }) + tSep.toFixed(1) + ' ' + t({ ru: 'с', en: 's' })) + '</b>';
  }
  html += '<br>' + t({ ru: 'Ошибка энергии: ', en: 'Energy error: ' }) + '<b>' + dE.toExponential(1) + '</b>';
  if (paused || dragging) html += '<br>' + t({ ru: 'Пауза', en: 'Paused' });
  document.getElementById('readout').innerHTML = html;
}

// внизу: расстояние между первыми двумя маятниками в логарифмическом масштабе
const LOG_MIN = -10, LOG_MAX = 1;
function drawGraph(top, h) {
  ctx.fillStyle = '#0b0f1a';
  ctx.fillRect(0, top, W, h);
  const tMax = Math.max(20, time);
  const y = v => top + h - 4 - (Math.log10(Math.max(v, 1e-10)) - LOG_MIN) / (LOG_MAX - LOG_MIN) * (h - 8);
  // линия "разошлись" на уровне 1 рад
  ctx.strokeStyle = '#ffffff30';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(0, y(1)); ctx.lineTo(W, y(1)); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#8a96b3';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(t({ ru: 'разница (лог.)', en: 'difference (log)' }), 6, top + 13);
  if (sepHist.length < 4) return;
  ctx.strokeStyle = '#7dffb0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  // точек может быть много, рисуем не больше одной на пиксель
  const stride = Math.max(2, 2 * Math.floor(sepHist.length / 2 / W));
  for (let j = 0; j < sepHist.length; j += stride) {
    const x = sepHist[j] / tMax * W, yy = y(sepHist[j + 1]);
    j ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy);
  }
  ctx.stroke();
}

// кнопки
const pauseBtn = document.getElementById('pause');
pauseBtn.onclick = () => { paused = !paused; pauseBtn.classList.toggle('on', paused); };
document.getElementById('go').onclick = start;

function setSlider(id, v) {
  const inp = document.getElementById(id);
  inp.value = v;
  inp.dispatchEvent(new Event('input'));
}
document.getElementById('fan').onclick = () => {
  ready = false;
  setSlider('n', 100);
  setSlider('eps', -6);
  ready = true;
  start();
};

// грузы можно тянуть пальцем: верхний меняет первый угол, нижний второй
function toWorld(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left - cx) / sc, (e.clientY - r.top - cy) / sc];
}
canvas.addEventListener('pointerdown', e => {
  const [x, y] = toWorld(e);
  const [x1, y1, x2, y2] = pos(P[0].s);
  const d1 = Math.hypot(x - x1, y - y1), d2 = Math.hypot(x - x2, y - y2);
  const near = 40 / sc;
  if (Math.min(d1, d2) > near) return;
  dragging = d2 <= d1 ? 2 : 1;
  canvas.setPointerCapture(e.pointerId);
  e.preventDefault();
});
canvas.addEventListener('pointermove', e => {
  if (!dragging) return;
  const [x, y] = toWorld(e);
  if (dragging === 1) {
    setSlider('th1', Math.round(Math.atan2(x, y) / DEG));
  } else {
    const [x1, y1] = pos(P[0].s);
    setSlider('th2', Math.round(Math.atan2(x - x1, y - y1) / DEG));
  }
});
const endDrag = () => { if (dragging) { dragging = 0; start(); } };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

ready = true;
start();
requestAnimationFrame(frame);
