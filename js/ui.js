// Small UI toolkit: element builder, bottom sheets, confirm dialog, toast, number tweening.

import { pxText, setPxText } from './font.js';
import { spriteEl } from './sprites.js';
import { sfx, isOn as soundOn, setOn as setSound } from './sound.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, String(sv));
        else el.style[sk] = sv;
      }
    }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : String(kid));
  }
  return el;
}

/** Restart a CSS animation class on an element. */
export function replay(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  el.addEventListener('animationend', () => el.classList.remove(cls), { once: true });
}

// ---------- keyboard-aware bottom offset (iOS) ----------
const vv = window.visualViewport;
function syncKeyboard() {
  if (!vv) return;
  const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  document.documentElement.style.setProperty('--kb', kb + 'px');
}
if (vv) {
  vv.addEventListener('resize', syncKeyboard);
  vv.addEventListener('scroll', syncKeyboard);
}

// ---------- sheets ----------
const layer = () => document.getElementById('sheet-layer');
const openSheets = [];

export function closeAllSheets() {
  for (const s of [...openSheets]) s.close();
}

export function openSheet({ title, titleCls = '', body, onClose, cls = '' }) {
  const titleEl = typeof title === 'string' ? pxText(title, 3, { bold: true, cls: 'sheet-title ' + titleCls }) : title;
  const closeBtn = h('button', { class: 'icon-btn sheet-x', 'aria-label': 'Close' }, spriteEl('close', 3));
  const grip = h('div', { class: 'sheet-grip' }, h('span'));
  const bodyEl = h('div', { class: 'sheet-body' }, body);
  const panel = h('div', { class: 'sheet pbox ' + cls, role: 'dialog', 'aria-modal': 'true' },
    grip,
    h('div', { class: 'sheet-head' }, titleEl, closeBtn),
    bodyEl);
  const backdrop = h('div', { class: 'backdrop' });
  const wrap = h('div', { class: 'sheet-wrap' }, backdrop, panel);
  layer().appendChild(wrap);
  document.body.classList.add('sheet-open');
  sfx.open();

  let closed = false;
  const api = {
    panel, body: bodyEl, wrap,
    close() {
      if (closed) return;
      closed = true;
      const i = openSheets.indexOf(api);
      if (i >= 0) openSheets.splice(i, 1);
      if (document.activeElement && panel.contains(document.activeElement)) document.activeElement.blur();
      wrap.classList.remove('open');
      wrap.classList.add('closing');
      setTimeout(() => {
        wrap.remove();
        if (!openSheets.length) document.body.classList.remove('sheet-open');
      }, 320);
      if (onClose) onClose();
    },
  };
  openSheets.push(api);
  requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));

  backdrop.addEventListener('click', () => api.close());
  closeBtn.addEventListener('click', () => api.close());

  // drag down to dismiss
  let startY = 0, dy = 0, dragging = false;
  const startDrag = e => {
    dragging = true;
    startY = e.touches[0].clientY;
    dy = 0;
    panel.style.transition = 'none';
  };
  const moveDrag = e => {
    if (!dragging) return;
    dy = Math.max(0, e.touches[0].clientY - startY);
    panel.style.transform = `translateY(${dy}px)`;
  };
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    panel.style.transition = '';
    panel.style.transform = '';
    if (dy > 90) api.close();
  };
  for (const el of [grip, panel.querySelector('.sheet-head')]) {
    el.addEventListener('touchstart', startDrag, { passive: true });
    el.addEventListener('touchmove', moveDrag, { passive: true });
    el.addEventListener('touchend', endDrag);
    el.addEventListener('touchcancel', endDrag);
  }
  return api;
}

// ---------- confirm dialog ----------
export function confirmDialog({ title, lines = [], ok = 'OK', cancel = 'CANCEL', danger = false }) {
  return new Promise(resolve => {
    const okBtn = h('button', { class: 'pbtn ' + (danger ? 'red' : 'violet') }, pxText(ok, 2, { bold: true }));
    const noBtn = h('button', { class: 'pbtn dark' }, pxText(cancel, 2, { bold: true }));
    const box = h('div', { class: 'dialog pbox', role: 'alertdialog' },
      pxText(title, 3, { bold: true, cls: 'dialog-title' }),
      h('div', { class: 'dialog-lines' }, lines.map(l => (l instanceof Node ? l : pxText(l, 2, { cls: 'muted' })))),
      h('div', { class: 'dialog-btns' }, noBtn, okBtn));
    const wrap = h('div', { class: 'dialog-wrap' }, h('div', { class: 'backdrop' }), box);
    layer().appendChild(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('open')));
    const done = v => {
      wrap.classList.remove('open');
      wrap.classList.add('closing');
      setTimeout(() => wrap.remove(), 260);
      resolve(v);
    };
    okBtn.addEventListener('click', () => done(true));
    noBtn.addEventListener('click', () => done(false));
    wrap.firstChild.addEventListener('click', () => done(false));
  });
}

// ---------- toast ----------
let toastTimer = 0;
export function toast(msg, kind = '') {
  const el = document.getElementById('toast');
  if (kind === 'bad') sfx.error();
  el.className = 'pbox ' + kind;
  el.textContent = '';
  el.append(pxText(msg, 2, { bold: true }));
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- number tweening on pixel text ----------
const tweens = new WeakMap();
export function tweenNumber(el, from, to, { dur = 900, delay = 0, format, scaleFor, bold = true } = {}) {
  const prev = tweens.get(el);
  if (prev) cancelAnimationFrame(prev.raf);
  const state = { raf: 0 };
  tweens.set(el, state);
  const t0 = performance.now() + delay;
  const render = v => {
    const s = format(v);
    setPxText(el, s, scaleFor ? scaleFor(s) : el._pxScale, bold);
  };
  if (from === to || dur <= 0) {
    render(to);
    return;
  }
  const frame = now => {
    const k = Math.min(1, Math.max(0, (now - t0) / dur));
    const e = 1 - Math.pow(1 - k, 3);
    render(Math.round(from + (to - from) * e));
    if (k < 1) state.raf = requestAnimationFrame(frame);
    else tweens.delete(el);
  };
  render(from);
  state.raf = requestAnimationFrame(frame);
}

// ---------- sound on/off button (every copy stays in sync) ----------
const soundBtns = new Set();
function syncSoundBtns() {
  for (const b of soundBtns) {
    b.textContent = '';
    b.append(spriteEl(soundOn() ? 'speaker' : 'muted', 2.5));
    b.setAttribute('aria-label', soundOn() ? 'Sound on' : 'Sound off');
    b.classList.toggle('off', !soundOn());
  }
}
export function soundToggle(cls = '') {
  const b = h('button', { class: 'icon-btn sound-btn pbox ' + cls });
  b.addEventListener('click', () => {
    setSound(!soundOn());
    syncSoundBtns();
    replay(b, 'boing');
    toast(soundOn() ? 'SOUND ON' : 'SOUND OFF', 'good');
  });
  soundBtns.add(b);
  syncSoundBtns();
  return b;
}

/** Visual press feedback (and a little click sound) for any tappable pixel element. */
export function bindPress(root) {
  root.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t || t.disabled) return;
    if (t.classList.contains('key')) sfx.key();
    else if (t.classList.contains('tab')) sfx.tab();
    else if (t.matches('.seg-btn, .chip, .tile, .cal-day, .month-cell, .sort-opt, .nav-arrow, .period-label')) sfx.tap();
  }, true);
  root.addEventListener('touchstart', e => {
    const t = e.target.closest('.pbtn, .tile, .chip, .icon-btn, .key, .tab, .row-main, .seg-btn, .cal-day, .month-cell, .boss-main, .new-debt, .toggle-row');
    if (t) t.classList.add('pressed');
  }, { passive: true });
  const clear = () => document.querySelectorAll('.pressed').forEach(x => x.classList.remove('pressed'));
  root.addEventListener('touchend', clear, { passive: true });
  root.addEventListener('touchcancel', clear, { passive: true });
}
