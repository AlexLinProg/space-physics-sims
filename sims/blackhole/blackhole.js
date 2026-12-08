// лучи света около невращающейся чёрной дыры (Шварцшильд), G = c = M = 1
// орбита света в плоскости: u = 1/r, u'' = -u + 3u^2 (производные по углу)
// u'' зависит только от u, поэтому подходит Верле, как leapfrog у орбит
const canvas = document.getElementById('c');
const R0 = 400, VIEW = 16, B_CRIT = 3 * Math.sqrt(3);
let W = 0, H = 0, rays = [], main = null, ready = false;
const ctx = fitCanvas(canvas, (w, h) => { W = w; H = h; draw(); });

function trace(b) {
  const sgn = Math.sign(b) || 1;
  b = Math.abs(b);
  let u = 1 / R0;
  const phi0 = Math.PI - Math.asin(b / R0);
  let du = Math.sqrt(Math.max(0, 1 / (b * b) - u * u + 2 * u * u * u));
  let psi = 0;
  const h = 0.003;
  const pts = [];
  let captured = false;
  for (let i = 0; i < 40000; i++) {
    const phi = phi0 - psi;
    if (i % 3 === 0 && u > 1 / (2 * VIEW)) pts.push(Math.cos(phi) / u, sgn * Math.sin(phi) / u);
    const acc = -u + 3 * u * u;
    du += 0.5 * h * acc;
    u += h * du;
    du += 0.5 * h * (-u + 3 * u * u);
    psi += h;
    if (u > 0.5) { captured = true; break; } // внутри горизонта, r < 2M
    if (u < 1 / R0 && du < 0) break;      // улетел
  }
  // прямая между двумя точками на расстоянии R0 заметает угол pi - 2*asin(b/R0), остальное и есть отклонение
  return { pts, captured, defl: psi - Math.PI + 2 * Math.asin(b / R0) };
}

function rebuild() {
  rays = [];
  const n = vals.n | 0;
  for (let i = 0; i < n; i++) {
    const b = -12 + 24 * (i + 0.5) / n;
    rays.push(trace(b));
  }
  main = trace(vals.b);
  draw();
}

const vals = bindSliders(document.getElementById('panel'), () => { if (ready) rebuild(); });
ready = true;

function draw() {
  if (!main) return;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const s = Math.min(W, H) / 2 / VIEW;
  const scr = (x, y) => [W / 2 + x * s, H / 2 - y * s];
  const circle = (r, style, dash) => {
    ctx.setLineDash(dash || []);
    ctx.strokeStyle = style;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, r * s, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  };

  const path = (ray, color, w) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i < ray.pts.length; i += 2) {
      const [x, y] = scr(ray.pts[i], ray.pts[i + 1]);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  };
  for (const r of rays) path(r, r.captured ? 'rgba(255,120,80,0.45)' : 'rgba(255,220,150,0.45)', 1);
  path(main, '#7dffb0', 2);

  ctx.lineWidth = 1;
  circle(B_CRIT, '#ffffff44', [4, 4]);
  circle(3, '#6fb3ff99', [2, 3]);
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 2 * s, 0, Math.PI * 2); ctx.fill();
  circle(2, '#ff8a5c');

  let html = 'b = <b>' + vals.b.toFixed(2) + '</b> M, ' +
    t({ ru: 'критическое ', en: 'critical ' }) + 'b = 3&radic;3 M &asymp; <b>' + B_CRIT.toFixed(3) + '</b><br>';
  if (main.captured) {
    html += t({ ru: 'Луч упал за горизонт', en: 'The ray fell behind the horizon' });
  } else {
    const defl = main.defl * 180 / Math.PI;
    html += t({ ru: 'Отклонение: ', en: 'Bending: ' }) + '<b>' + defl.toFixed(1) + '&deg;</b>, ' +
      t({ ru: 'слабое поле 4M/b: ', en: 'weak field 4M/b: ' }) + '<b>' + (4 / vals.b * 180 / Math.PI).toFixed(1) + '&deg;</b>';
  }
  document.getElementById('readout').innerHTML = html;
}

document.addEventListener('langchange', draw);
rebuild();
