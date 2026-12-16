// Full-screen effects layer: coin rain for income, winged coins flying away for expenses,
// sparkles, confetti, floating amounts and banners.

import { spriteCanvas } from './sprites.js';
import { pxText, fitScale } from './font.js';
import { sfx } from './sound.js';

const U = 3; // CSS px per art pixel
const cvs = document.getElementById('fx');
const ctx = cvs.getContext('2d');
const textLayer = document.getElementById('fx-text');
let dpr = 1, unit = 3, VW = 0, VH = 0;

function resize() {
  dpr = window.devicePixelRatio || 1;
  unit = Math.max(1, Math.round(U * dpr));
  VW = window.innerWidth;
  VH = window.innerHeight;
  cvs.width = Math.round(VW * dpr);
  cvs.height = Math.round(VH * dpr);
  cvs.style.width = VW + 'px';
  cvs.style.height = VH + 'px';
}
window.addEventListener('resize', resize);
resize();

const parts = [];
let raf = 0, last = 0;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const snap = v => Math.round(v * dpr / unit) * unit; // CSS px -> snapped device px

function drawSprite(name, cx, cy, { flip = false, alpha = 1, scale = 1, pal } = {}) {
  const img = spriteCanvas(name, pal);
  const w = img.width * unit * scale;
  const h = img.height * unit * scale;
  const x = snap(cx - (img.width * U * scale) / 2);
  const y = snap(cy - (img.height * U * scale) / 2);
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save();
    ctx.translate(x + w, y);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.drawImage(img, x, y, w, h);
  }
  ctx.globalAlpha = 1;
}

function drawBit(x, y, col, size, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.fillRect(snap(x), snap(y), unit * size, unit * size);
  ctx.globalAlpha = 1;
}

const COIN_FRAMES = [['coin', false], ['coin2', false], ['coin3', false], ['coin2', true]];
function drawCoin(x, y, t, alpha = 1, speed = 12) {
  const [name, flip] = COIN_FRAMES[Math.floor(t * speed) % COIN_FRAMES.length];
  drawSprite(name, x, y, { flip, alpha });
}

function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cvs.width, cvs.height);
  ctx.imageSmoothingEnabled = false;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    if (p.age < p.delay) continue;
    const alive = p.update ? p.update(p, dt) : true;
    if (alive === false || p.age - p.delay > p.life) {
      parts.splice(i, 1);
      if (p.onEnd) p.onEnd();
    }
  }
  for (const p of parts) if (p.age >= p.delay) p.draw(p);
  if (parts.length) raf = requestAnimationFrame(loop);
  else { raf = 0; ctx.clearRect(0, 0, cvs.width, cvs.height); }
}

function add(p) {
  p.age = 0;
  p.delay = p.delay || 0;
  p.life = p.life ?? 2;
  parts.push(p);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
}

// ---------- particle recipes ----------

function sparkle(x, y, delay = 0) {
  add({
    delay, life: 0.42,
    draw(p) {
      const k = (p.age - p.delay) / p.life;
      const name = k < 0.3 || k > 0.75 ? 'spark1' : 'spark2';
      drawSprite(name, x, y, { alpha: k > 0.85 ? 0.5 : 1 });
    },
  });
}

function bits(x, y, n, colors, { up = 260, spread = 200, grav = 700, life = 1.1, delay = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const vx = rand(-spread, spread);
    const vy = -rand(up * 0.5, up);
    const col = pick(colors);
    const size = Math.random() < 0.3 ? 2 : 1;
    const p = {
      delay, life: life * rand(0.7, 1.1), x, y, vx, vy,
      update(p, dt) {
        if (p.age < p.delay) return true;
        p.vy += grav * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        return p.y < VH + 20;
      },
      draw(p) {
        const k = (p.age - p.delay) / p.life;
        const blink = k > 0.7 && Math.floor(p.age * 20) % 2 === 0;
        if (!blink) drawBit(p.x, p.y, col, size, 1);
      },
    };
    add(p);
  }
}

function poof(x, y, delay = 0) {
  add({
    delay, life: 0.5,
    draw(p) {
      const k = (p.age - p.delay) / p.life;
      drawSprite(k < 0.5 ? 'poof1' : 'poof2', x, y - k * 10, { alpha: 1 - k * 0.6, scale: 1 });
    },
  });
}

function floatText(str, x, y, cls, scale = 4) {
  const maxW = VW - 32;
  const s = fitScale(str, maxW, scale, true, 2);
  const el = pxText(str, s, { bold: true, cls: 'fx-amount ' + cls });
  el.style.left = x + 'px';
  el.style.top = y + 'px';
  textLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 3000);
}

function banner(str, cls, y) {
  const s = fitScale(str, VW - 40, 5, true, 2);
  const el = pxText(str, s, { bold: true, cls: 'fx-banner ' + cls });
  el.style.top = Math.max(70, y) + 'px';
  textLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 3000);
}

function flash(cls) {
  const el = document.createElement('div');
  el.className = 'fx-flash ' + cls;
  textLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
  setTimeout(() => el.remove(), 1500);
}

function coinCount(amount, min, max) {
  // more coins for bigger amounts, on a log scale
  const n = Math.round(min + Math.log10(Math.max(10, amount)) * 2.4);
  return Math.max(min, Math.min(max, n));
}

const GOLD = ['#fff1a8', '#f5c542', '#c4862b', '#ffffff'];
const PARTY = ['#fff1a8', '#f5c542', '#5ee27a', '#6cb6ff', '#ff8fb0', '#8c6cff', '#ffffff'];
const INCOME_WORDS = ['KA-CHING!', 'NICE!', 'SHINY!', 'LOOT GET!', 'COINS IN!', 'SUPER!'];
const EXPENSE_WORDS = ['WHOOSH!', 'BYE-BYE!', 'SPENT!', 'FLY AWAY!', 'POOF!'];

/**
 * Coins rain from the sky into the chest. chest: { rect(), open(), close(), gulp() }
 */
export function incomeFx(amountText, amount, chest) {
  const r = chest.rect();
  const cx = r.left + r.width / 2;
  const mouth = r.top + r.height * 0.42;
  const n = coinCount(amount, 9, 26);
  chest.open();
  flash('gold');

  let landed = 0;
  let lastDelay = 0;
  for (let i = 0; i < n; i++) {
    const delay = 0.12 + i * 0.05 + rand(0, 0.05);
    lastDelay = Math.max(lastDelay, delay);
    const sx = Math.max(12, Math.min(VW - 12, cx + rand(-VW * 0.45, VW * 0.45)));
    const sy = -rand(16, 90);
    const tx = cx + rand(-r.width * 0.22, r.width * 0.22);
    const dur = rand(0.42, 0.62);
    add({
      delay, life: dur, t0: rand(0, 1),
      update() { return true; },
      draw(p) {
        const k = Math.min(1, (p.age - p.delay) / dur);
        const x = sx + (tx - sx) * (1 - (1 - k) * (1 - k));
        const y = sy + (mouth - sy) * k * k;
        drawCoin(x, y, p.age + p.t0);
      },
      onEnd() {
        landed++;
        sfx.coin();
        chest.gulp();
        sparkle(tx + rand(-8, 8), mouth - rand(4, 18));
        if (landed % 3 === 0) bits(tx, mouth, 3, GOLD, { up: 180, spread: 80, life: 0.6 });
      },
    });
  }

  const finale = (lastDelay + 0.65) * 1000;
  setTimeout(() => {
    sfx.income();
    bits(cx, mouth, 46, PARTY, { up: 520, spread: 230, life: 1.5 });
    for (let i = 0; i < 6; i++) sparkle(cx + rand(-70, 70), mouth - rand(10, 90), i * 0.07);
    floatText(amountText, cx, r.top - 6, 'inc');
    banner(pick(INCOME_WORDS), 'inc', r.top - 95);
  }, finale);
  setTimeout(() => chest.close(), finale + 900);
}

/**
 * Coins sprout wings and flutter out of the chest.
 */
export function expenseFx(amountText, amount, chest) {
  const r = chest.rect();
  const cx = r.left + r.width / 2;
  const mouth = r.top + r.height * 0.4;
  const n = coinCount(amount, 4, 12);
  chest.shake();
  flash('red');
  setTimeout(() => {
    sfx.expense();
    chest.open();
    poof(cx, mouth);
    bits(cx, mouth, 10, ['#c9c2e0', '#ffffff', '#6d6390'], { up: 160, spread: 90, life: 0.6 });
  }, 260);

  for (let i = 0; i < n; i++) {
    const delay = 0.32 + i * 0.09;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const vx = dir * rand(30, 110);
    const vy = -rand(120, 190);
    const ph = rand(0, 6.28);
    add({
      delay, life: 2.4, x: cx + rand(-10, 10), y: mouth,
      update(p, dt) {
        if (p.age < p.delay) return true;
        const a = p.age - p.delay;
        p.x += (vx + Math.sin(a * 7 + ph) * 60) * dt;
        p.y += vy * dt * (0.8 + 0.4 * Math.abs(Math.sin(a * 9 + ph)));
        return p.y > -40;
      },
      draw(p) {
        const a = p.age - p.delay;
        const flapUp = Math.floor(a * 12) % 2 === 0;
        if (flapUp !== p.up && a < 1.2 && Math.random() < 0.25) sfx.flap();
        p.up = flapUp;
        const wing = flapUp ? 'wingUp' : 'wingDown';
        const alpha = a > 1.8 ? Math.max(0, 1 - (a - 1.8) / 0.6) : 1;
        drawSprite(wing, p.x - 14, p.y - 2, { flip: true, alpha });
        drawSprite(wing, p.x + 14, p.y - 2, { alpha });
        drawCoin(p.x, p.y, a, alpha, 8);
      },
    });
  }

  setTimeout(() => {
    floatText(amountText, cx, r.top - 6, 'exp');
    banner(pick(EXPENSE_WORDS), 'exp', r.top - 95);
  }, 420);
  setTimeout(() => chest.close(), 1500);
}

/** Tapping the chest for fun: one coin hops out and drops back in. */
export function chestHop(chest) {
  const r = chest.rect();
  const cx = r.left + r.width / 2;
  const mouth = r.top + r.height * 0.42;
  chest.open();
  sfx.hop();
  const vx = rand(-40, 40);
  add({
    life: 1.0, x: cx, y: mouth, vy: -330,
    update(p, dt) {
      p.vy += 760 * dt;
      p.x += vx * dt;
      p.y += p.vy * dt;
      if (p.vy > 0 && p.y >= mouth) return false;
      return true;
    },
    draw(p) { drawCoin(p.x, p.y, p.age, 1, 14); },
    onEnd() {
      sfx.coin();
      chest.gulp();
      sparkle(cx + rand(-10, 10), mouth - 10);
      sparkle(cx + rand(-20, 20), mouth - 24, 0.08);
      setTimeout(() => chest.close(), 220);
    },
  });
  sparkle(cx, mouth - 14);
}

/** Small burst used when something is removed. */
export function poofAt(x, y) {
  sfx.poof();
  poof(x, y);
  bits(x, y, 10, ['#c9c2e0', '#ffffff', '#6d6390'], { up: 150, spread: 90, life: 0.6 });
}

/** Little celebratory burst used when a category is created. */
export function sparkleAt(x, y) {
  sfx.sparkle();
  for (let i = 0; i < 4; i++) sparkle(x + rand(-24, 24), y + rand(-18, 18), i * 0.06);
  bits(x, y, 14, PARTY, { up: 260, spread: 130, life: 0.9 });
}

// ---------- debts: boss battles ----------

const HIT_WORDS = ['POW!', 'BAM!', 'WHACK!', 'CRIT!', 'SMASH!', 'HIT!'];

/** A payment lands on a debt monster at (x, y). */
export function hitFx(x, y, dmgText) {
  sfx.hit();
  flash('gold');
  for (let i = 0; i < 3; i++) sparkle(x + rand(-30, 30), y + rand(-24, 12), i * 0.05);
  bits(x, y, 18, GOLD, { up: 300, spread: 160, life: 0.9 });
  floatText(dmgText, x, y - 20, 'dmg', 3);
  banner(pick(HIT_WORDS), 'inc', y - 90);
}

/** A debt is fully paid: the monster bursts. */
export function defeatFx(x, y) {
  sfx.defeat();
  poof(x, y);
  poof(x - 18, y + 6, 0.08);
  poof(x + 18, y + 4, 0.14);
  bits(x, y, 50, PARTY, { up: 520, spread: 240, life: 1.5 });
  for (let i = 0; i < 7; i++) sparkle(x + rand(-80, 80), y - rand(0, 90), i * 0.07);
  banner('DEFEATED!', 'inc', y - 110);
}

/** Every debt is closed. */
export function victoryFx() {
  sfx.victory();
  flash('gold');
  for (let w = 0; w < 4; w++) {
    setTimeout(() => {
      const x = rand(VW * 0.15, VW * 0.85);
      const y = rand(VH * 0.2, VH * 0.5);
      bits(x, y, 60, PARTY, { up: 620, spread: 260, life: 1.8 });
      for (let i = 0; i < 6; i++) sparkle(x + rand(-90, 90), y + rand(-70, 70), i * 0.06);
    }, w * 380);
  }
  for (let i = 0; i < 30; i++) {
    const sx = rand(12, VW - 12);
    const vy = rand(260, 420);
    add({
      delay: rand(0, 1.6), life: 3, x: sx, y: -20, t0: rand(0, 1),
      update(p, dt) { if (p.age < p.delay) return true; p.y += vy * dt; return p.y < VH + 30; },
      draw(p) { drawCoin(p.x, p.y, p.age + p.t0); },
    });
  }
  banner('DEBT FREE!', 'inc', VH * 0.32);
}
