// задача N тел, интегратор leapfrog (kick-drift-kick)
// единицы: а.е., годы, массы Солнца. тогда G = 4*pi^2
const G = 4 * Math.PI * Math.PI;

class NBody {
  constructor(soft = 0.003) {
    this.bodies = [];
    this.soft2 = soft * soft; // сглаживание, чтобы при близком пролёте сила не улетала в бесконечность
    this.time = 0;
  }

  add(b) {
    b.ax = 0; b.ay = 0;
    this.bodies.push(b);
    this.accel();
    return b;
  }

  accel() {
    const bs = this.bodies, n = bs.length;
    for (const b of bs) { b.ax = 0; b.ay = 0; }
    let tff2 = Infinity;
    for (let i = 0; i < n; i++) {
      const a = bs[i];
      for (let j = i + 1; j < n; j++) {
        const b = bs[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const r2 = dx * dx + dy * dy + this.soft2;
        const r3 = r2 * Math.sqrt(r2), inv = 1 / r3;
        const t2 = r3 / (G * (a.m + b.m)); // квадрат времени свободного падения для этой пары
        if (t2 < tff2) tff2 = t2;
        a.ax += G * b.m * dx * inv; a.ay += G * b.m * dy * inv;
        b.ax -= G * a.m * dx * inv; b.ay -= G * a.m * dy * inv;
      }
    }
    this.tff2 = tff2;
  }

  // шаг для самой близкой пары: при пролёте около Солнца скорость огромная, и обычный шаг
  // перепрыгивает через перицентр, тело получает лишнюю энергию и улетает
  safeDt(maxDt, eta = 0.005) {
    return Math.min(maxDt, eta * Math.sqrt(this.tff2));
  }

  step(dt) {
    const bs = this.bodies;
    for (const b of bs) { b.vx += 0.5 * dt * b.ax; b.vy += 0.5 * dt * b.ay; b.x += dt * b.vx; b.y += dt * b.vy; }
    this.accel();
    for (const b of bs) { b.vx += 0.5 * dt * b.ax; b.vy += 0.5 * dt * b.ay; }
    this.time += dt;
  }

  energy() {
    const bs = this.bodies;
    let e = 0;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      e += 0.5 * a.m * (a.vx * a.vx + a.vy * a.vy);
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j];
        e -= G * a.m * b.m / Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2 + this.soft2);
      }
    }
    return e;
  }

  // перейти в систему центра масс, чтобы вся картинка не уплывала
  fixMomentum() {
    let px = 0, py = 0, m = 0;
    for (const b of this.bodies) { px += b.m * b.vx; py += b.m * b.vy; m += b.m; }
    for (const b of this.bodies) { b.vx -= px / m; b.vy -= py / m; }
  }
}
