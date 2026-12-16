// The little night-time pixel world behind the treasure chest on the home screen:
// dithered sky, moon, twinkling stars, shooting stars, Ararat on the horizon, fireflies.

const U = 3;          // CSS px per art pixel
const GROUND = 11;    // ground height in art pixels
const FPS = 24;

const SKY = ['#0d0820', '#140b2e', '#1d1140', '#2a1852', '#3a2164', '#4d2a70', '#653478', '#7e3f7c'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function rnd(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hex(c) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Scene {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.box = canvas.parentElement;
    this.running = false;
    this.t = 0;
    this.acc = 0;
    this.last = 0;
    this.shoot = null;
    this.nextShoot = 2.5;
    this.raf = 0;
    this.W = 0;
    this.H = 0;
    this.loop = this.loop.bind(this);
    new ResizeObserver(() => this.resize()).observe(this.box);
    this.resize();
  }

  resize() {
    const r = this.box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = window.devicePixelRatio || 1;
    const unit = Math.max(1, Math.round(U * dpr));
    const W = Math.ceil(r.width * dpr / unit);
    const H = Math.ceil(r.height * dpr / unit);
    if (W === this.W && H === this.H && unit === this.unit) return;
    this.dpr = dpr; this.unit = unit; this.W = W; this.H = H;
    this.c.width = W * unit;
    this.c.height = H * unit;
    this.c.style.width = (W * unit / dpr) + 'px';
    this.c.style.height = (H * unit / dpr) + 'px';
    this.box.style.setProperty('--ground', (GROUND * unit / dpr) + 'px');
    this.build();
    this.draw();
  }

  mountainY(x) {
    const { W, H } = this;
    const gTop = H - GROUND;
    // Greater Ararat (right, broad) and Little Ararat (left, lower)
    const big = { x: W * 0.68, top: H * 0.2 };
    const small = { x: W * 0.36, top: H * 0.46 };
    const yb = big.top + Math.pow(Math.abs(x - big.x), 1.32) * 0.28;
    const ys = small.top + Math.pow(Math.abs(x - small.x), 1.2) * 0.42;
    return { yb: Math.min(gTop + 2, yb), ys: Math.min(gTop + 2, ys), big, small };
  }

  build() {
    const { W, H } = this;
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const ctx = off.getContext('2d');
    const img = ctx.createImageData(W, H);
    const px = img.data;
    const sky = SKY.map(hex);
    const gTop = H - GROUND;

    // dithered sky gradient
    for (let y = 0; y < H; y++) {
      const f = (y / Math.max(1, gTop)) * (sky.length - 1);
      const i = Math.min(sky.length - 2, Math.floor(f));
      const frac = Math.min(1, f - i);
      for (let x = 0; x < W; x++) {
        const th = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
        const c = frac > th ? sky[i + 1] : sky[i];
        const o = (y * W + x) * 4;
        px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const R = rnd(W * 131 + H);
    const set = (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1); };

    // moon with a dithered halo
    const mx = Math.round(W * 0.17), my = Math.round(H * 0.2), mr = 5;
    for (let y = -mr - 4; y <= mr + 4; y++) {
      for (let x = -mr - 4; x <= mr + 4; x++) {
        const d = Math.hypot(x, y);
        if (d <= mr) {
          const shade = (x + y > 3) ? '#b7aee6' : '#efeaff';
          set(mx + x, my + y, shade);
        } else if (d <= mr + 3 && ((x + y) & 1) === 0) {
          ctx.globalAlpha = 0.18;
          set(mx + x, my + y, '#efeaff');
          ctx.globalAlpha = 1;
        }
      }
    }
    set(mx - 2, my - 1, '#cfc7f2'); set(mx - 1, my - 1, '#cfc7f2'); set(mx + 1, my + 2, '#cfc7f2');

    // mountains
    for (let x = 0; x < W; x++) {
      const { yb, ys, big, small } = this.mountainY(x);
      const jag = ((x * 7) % 3) - 1;
      for (let y = Math.floor(yb); y < gTop + 2; y++) {
        const lit = x < big.x;
        let col = lit ? '#4a3486' : '#3a2768';
        if (y < big.top + 9 + jag + (lit ? 1 : 0)) col = lit ? '#f4f1ff' : '#b9b0e6';
        else if (y < big.top + 11 + jag && ((x + y) & 1)) col = lit ? '#cfc6f5' : '#8f84c8';
        set(x, y, col);
      }
      for (let y = Math.floor(ys); y < gTop + 2; y++) {
        const lit = x < small.x;
        let col = lit ? '#3d2b73' : '#2f2160';
        if (y < small.top + 3 + jag) col = lit ? '#e9e5ff' : '#a99fdc';
        set(x, y, col);
      }
    }

    // rolling ground
    this.groundTopAt = [];
    for (let x = 0; x < W; x++) {
      const gy = gTop + Math.round(Math.sin(x * 0.07) * 1.2 + Math.sin(x * 0.19 + 1.3) * 0.8);
      this.groundTopAt[x] = gy;
      for (let y = gy; y < H; y++) {
        let col = '#173430';
        if (y === gy) col = '#4fa060';
        else if (y === gy + 1) col = '#2f7350';
        else if (y === gy + 2 && (x & 1)) col = '#2f7350';
        set(x, y, col);
      }
      if (R() < 0.12) set(x, gy - 1, '#4fa060');
      if (R() < 0.05) set(x, gy + 3 + Math.floor(R() * 5), R() < 0.5 ? '#ff8fb0' : '#ffe27a');
    }

    // a few poplar trees
    const trees = [Math.round(W * 0.06), Math.round(W * 0.11), Math.round(W * 0.9)];
    for (const tx of trees) {
      const base = this.groundTopAt[Math.min(W - 1, Math.max(0, tx))];
      const th = 11 + Math.floor(R() * 5);
      for (let i = 0; i < th; i++) {
        const half = i < 2 ? 0 : (i > th - 4 ? 1 : 2);
        for (let dx = -half; dx <= half; dx++) set(tx + dx, base - 2 - i, (dx < 0) ? '#1f4a3c' : '#123129');
      }
      set(tx, base - 1, '#2a1a16');
    }

    this.off = off;

    // stars (only where there is open sky)
    this.stars = [];
    const n = Math.round(W * gTop / 70);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(R() * W);
      const y = Math.floor(R() * (gTop - 4));
      const { yb, ys } = this.mountainY(x);
      if (y >= Math.min(yb, ys) - 2) continue;
      if (Math.hypot(x - mx, y - my) < mr + 4) continue;
      this.stars.push({ x, y, ph: R() * 6.28, sp: 0.8 + R() * 2.4, big: R() < 0.12 });
    }

    // fireflies drifting over the grass
    this.flies = [];
    for (let i = 0; i < 6; i++) {
      this.flies.push({ x: R() * W, y: gTop - 3 - R() * 9, ph: R() * 6.28, sp: 0.4 + R() * 0.6, bl: 0.8 + R() * 1.5 });
    }
  }

  draw() {
    const { ctx, unit, W, H } = this;
    if (!this.off) return;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0, W * unit, H * unit);
    const t = this.t;
    const dot = (x, y, col, a = 1) => {
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(x) * unit, Math.round(y) * unit, unit, unit);
    };

    for (const s of this.stars) {
      const b = 0.5 + 0.5 * Math.sin(t * s.sp + s.ph);
      if (b < 0.15) continue;
      dot(s.x, s.y, '#fff6d8', 0.35 + b * 0.65);
      if (s.big && b > 0.75) {
        dot(s.x - 1, s.y, '#fff6d8', 0.55); dot(s.x + 1, s.y, '#fff6d8', 0.55);
        dot(s.x, s.y - 1, '#fff6d8', 0.55); dot(s.x, s.y + 1, '#fff6d8', 0.55);
      }
    }

    if (this.shoot) {
      const s = this.shoot;
      const p = s.age / s.life;
      for (let i = 0; i < 7; i++) {
        dot(s.x + i * 2 * s.dir * -1, s.y - i, i === 0 ? '#ffffff' : '#ffe9a8', (1 - i / 7) * (1 - p));
        dot(s.x + (i * 2 + 1) * s.dir * -1, s.y - i, '#ffe9a8', (1 - i / 7) * (1 - p) * 0.6);
      }
    }

    for (const f of this.flies) {
      const on = Math.sin(t * f.bl + f.ph) > 0.2;
      if (!on) continue;
      const x = f.x + Math.sin(t * f.sp + f.ph) * 6;
      const y = f.y + Math.sin(t * f.sp * 1.7 + f.ph) * 2;
      dot(x - 1, y, '#f8f39a', 0.25); dot(x + 1, y, '#f8f39a', 0.25);
      dot(x, y - 1, '#f8f39a', 0.25); dot(x, y + 1, '#f8f39a', 0.25);
      dot(x, y, '#fbf7c0', 1);
    }
    ctx.globalAlpha = 1;
  }

  step(dt) {
    this.t += dt;
    if (this.shoot) {
      const s = this.shoot;
      s.age += dt;
      s.x += s.vx * dt * s.dir;
      s.y += s.vy * dt;
      if (s.age > s.life) this.shoot = null;
    } else if (this.t > this.nextShoot) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.shoot = {
        x: this.W * (dir < 0 ? 0.55 + Math.random() * 0.45 : Math.random() * 0.45),
        y: 2 + Math.random() * this.H * 0.18,
        vx: 70, vy: 32, dir, age: 0, life: 0.8,
      };
      this.nextShoot = this.t + 5 + Math.random() * 9;
    }
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    if (this.acc >= 1 / FPS) {
      this.step(this.acc);
      this.acc = 0;
      this.draw();
    }
    this.raf = requestAnimationFrame(this.loop);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }
}
