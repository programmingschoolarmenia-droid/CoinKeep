import * as store from './store.js';
import { pxText, setPxText, fitScale, clip } from './font.js';
import { spriteEl, categoryIcon } from './sprites.js';
import { Scene } from './scene.js';
import { incomeFx, expenseFx, chestHop, poofAt, sparkleAt } from './fx.js';
import { h, replay, openSheet, confirmDialog, toast, tweenNumber, bindPress, soundToggle } from './ui.js';
import * as T from './time.js';
import { buildDebts, renderDebts, isBusy as debtsBusy } from './debts.js';

const $ = (s, r = document) => r.querySelector(s);
const TYPE_LABEL = { income: 'INCOME', expense: 'EXPENSE' };

const ui = {
  view: 'home',
  mode: store.pref('mode', 'month'),
  anchor: new Date(),
  shown: { balance: null, income: null, expense: null },
  freshId: null,
  catType: 'expense',
  catEdit: false,
  dirty: { history: true, categories: true, debts: true },
};
if (!['day', 'week', 'month'].includes(ui.mode)) ui.mode = 'month';

// ============================================================
// shared bits
// ============================================================

function segmented(options, value, onChange, cls = '') {
  const ind = h('span', { class: 'seg-ind' });
  const el = h('div', { class: 'seg pbox ' + cls, role: 'tablist', style: { '--n': options.length } }, ind);
  const btns = options.map((o, i) => {
    const b = h('button', { class: 'seg-btn', role: 'tab', dataset: { v: o.v } }, pxText(o.label, 2, { bold: true }));
    b.addEventListener('click', () => {
      if (o.v === api.value) return;
      api.set(o.v);
      onChange(o.v);
    });
    el.append(b);
    return b;
  });
  const api = {
    el, value,
    set(v) {
      api.value = v;
      const i = Math.max(0, options.findIndex(o => o.v === v));
      el.style.setProperty('--i', i);
      btns.forEach((b, j) => b.classList.toggle('on', j === i));
      if (options[i].cls) el.dataset.tone = options[i].cls; else delete el.dataset.tone;
    },
  };
  api.set(value);
  return api;
}

function amountScale(str, maxPx, max = 2) {
  return fitScale(str, maxPx, max, true, 1.3);
}

function txRow(tx, { expandable = false, showDate = false, index = 0 } = {}) {
  const name = store.txName(tx);
  const amt = T.fmtSigned(tx.amount, tx.type);
  const sub = showDate ? `${T.fmtDate(tx.ts)} · ${T.fmtTime(tx.ts)}` : T.fmtTime(tx.ts);
  const main = h('button', { class: 'row-main', 'aria-expanded': expandable ? 'false' : null },
    h('span', { class: 'row-icon' }, categoryIcon(name, 2.5)),
    h('span', { class: 'row-text' },
      pxText(clip(name, 13), 2, { bold: true, cls: 'row-name' }),
      pxText(sub, 1.4, { cls: 'row-sub' })),
    pxText(amt, amountScale(amt, 128), { bold: true, cls: 'row-amt ' + (tx.type === 'income' ? 'inc' : 'exp') }));
  const row = h('div', { class: 'row pbox ' + tx.type, dataset: { id: tx.id }, style: { '--i': Math.min(index, 14) } }, main);
  if (ui.freshId === tx.id) {
    row.classList.add('fresh');
    ui.freshId = null;
  }
  if (expandable) {
    const del = h('button', { class: 'pbtn red small' }, spriteEl('trash', 2), pxText('DELETE', 2, { bold: true }));
    del.addEventListener('click', e => {
      e.stopPropagation();
      deleteTx(tx, row);
    });
    const more = h('div', { class: 'row-more' },
      h('div', { class: 'row-more-in' },
        h('div', { class: 'row-detail' },
          pxText(`${T.fmtDate(tx.ts)} · ${T.fmtTime(tx.ts)}`, 1.4, { cls: 'muted' }),
          pxText(TYPE_LABEL[tx.type], 1.4, { cls: tx.type === 'income' ? 'inc' : 'exp' })),
        del));
    row.append(more);
    main.addEventListener('click', () => {
      const open = !row.classList.contains('open');
      document.querySelectorAll('#hist-list .row.open').forEach(r => {
        r.classList.remove('open');
        r.firstChild.setAttribute('aria-expanded', 'false');
      });
      row.classList.toggle('open', open);
      main.setAttribute('aria-expanded', String(open));
      hist.open = open ? tx.id : null;
    });
    if (hist.open === tx.id) row.classList.add('open');
  }
  return row;
}

async function deleteTx(tx, row) {
  const name = store.txName(tx);
  const ok = await confirmDialog({
    title: 'DELETE?',
    lines: [pxText(clip(name, 18), 2, { bold: true }), pxText(T.fmtSigned(tx.amount, tx.type), 2, { bold: true, cls: tx.type === 'income' ? 'inc' : 'exp' })],
    ok: 'DELETE', danger: true,
  });
  if (!ok) return;
  const r = row.getBoundingClientRect();
  poofAt(r.left + r.width / 2, r.top + r.height / 2);
  row.style.height = row.offsetHeight + 'px';
  row.classList.add('removing');
  setTimeout(() => {
    if (!store.deleteTransaction(tx.id)) toast('COULD NOT DELETE', 'bad');
  }, 260);
}

// ============================================================
// tabs / views
// ============================================================

const TABS = [
  { id: 'home', label: 'HOME', icon: 'home' },
  { id: 'debts', label: 'DEBTS', icon: 'sword' },
  { id: 'history', label: 'HISTORY', icon: 'ledger' },
  { id: 'categories', label: 'CATEGORIES', icon: 'tiles' },
];

function buildTabbar() {
  const bar = $('#tabbar');
  bar.append(h('span', { class: 'tab-ind' }));
  for (const t of TABS) {
    const b = h('button', { class: 'tab', dataset: { view: t.id }, 'aria-label': t.label },
      spriteEl(t.icon, 2.5, { cls: 'tab-icon' }),
      pxText(t.label, 1.4, { cls: 'tab-label' }));
    b.addEventListener('click', () => showView(t.id));
    bar.append(b);
  }
  syncTabbar();
}

function syncTabbar() {
  const i = TABS.findIndex(t => t.id === ui.view);
  $('#tabbar').style.setProperty('--i', i);
  document.querySelectorAll('.tab').forEach(b => {
    const on = b.dataset.view === ui.view;
    if (on && !b.classList.contains('on')) replay(b.querySelector('.tab-icon'), 'hop');
    b.classList.toggle('on', on);
  });
}

function showView(id) {
  const to = $(`#view-${id}`);
  if (id === ui.view) {
    to.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const order = TABS.map(t => t.id);
  const dir = order.indexOf(id) > order.indexOf(ui.view) ? 1 : -1;
  const from = $(`#view-${ui.view}`);
  from.classList.remove('active', 'enter-l', 'enter-r');
  from.classList.add(dir > 0 ? 'leave-l' : 'leave-r');
  setTimeout(() => from.classList.remove('leave-l', 'leave-r'), 320);
  to.classList.remove('leave-l', 'leave-r', 'enter-l', 'enter-r');
  void to.offsetWidth;
  to.classList.add('active', dir > 0 ? 'enter-r' : 'enter-l');
  ui.view = id;
  syncTabbar();
  if (id === 'home') scene.start(); else scene.stop();
  if (id === 'history' && ui.dirty.history) renderHistory(true);
  if (id === 'categories' && ui.dirty.categories) renderCategories(true);
  if (id === 'debts' && ui.dirty.debts) { ui.dirty.debts = false; renderDebts(true); }
}

// ============================================================
// HOME
// ============================================================

let scene, chest, modeSeg;
const home = {};

function buildHome() {
  const view = $('#view-home');

  modeSeg = segmented(
    [{ v: 'day', label: 'DAY' }, { v: 'week', label: 'WEEK' }, { v: 'month', label: 'MONTH' }],
    ui.mode,
    v => {
      if (T.isCurrentPeriod(ui.mode, ui.anchor)) ui.anchor = new Date();
      ui.mode = v;
      store.setPref('mode', v);
      renderPeriodLabel(0);
      renderHome({ animateList: true });
    });

  home.label = pxText('', 2, { bold: true });
  home.labelBtn = h('button', { class: 'period-label pbox', 'aria-label': 'Choose period' },
    spriteEl('calendar', 2, { cls: 'cal-ico' }), home.label);
  home.labelBtn.addEventListener('click', openPicker);
  const prev = h('button', { class: 'icon-btn nav-arrow pbox', 'aria-label': 'Previous' }, pxText('◀', 2.5));
  const next = h('button', { class: 'icon-btn nav-arrow pbox', 'aria-label': 'Next' }, pxText('▶', 2.5));
  prev.addEventListener('click', () => { ui.anchor = T.shiftPeriod(ui.mode, ui.anchor, -1); periodChanged(-1); });
  next.addEventListener('click', () => { ui.anchor = T.shiftPeriod(ui.mode, ui.anchor, 1); periodChanged(1); });

  // hero: pixel world + chest + balance
  const sceneCanvas = h('canvas', { class: 'scene-canvas', 'aria-hidden': 'true' });
  const chestInner = h('div', { class: 'chest-inner' },
    spriteEl('chestClosed', 4, { cls: 'chest-closed' }),
    spriteEl('chestOpen', 4, { cls: 'chest-open' }));
  const chestShake = h('div', { class: 'chest-shake' }, chestInner);
  const sparkle = spriteEl('spark2', 3, { cls: 'chest-spark' });
  const chestEl = h('button', { class: 'chest', 'aria-label': 'Treasure chest' },
    h('span', { class: 'chest-shadow' }), chestShake, sparkle);
  const sceneBox = h('div', { class: 'hero-scene' }, sceneCanvas, chestEl);
  home.balance = pxText('0 ֏', 5, { bold: true, cls: 'balance' });
  home.balanceLabel = pxText('BALANCE', 2, { bold: true, cls: 'muted' });
  const hero = h('div', { class: 'hero pbox' }, sceneBox,
    h('div', { class: 'hero-info' }, home.balanceLabel, home.balance));

  // income / expense totals for the selected period
  home.inc = pxText('+0 ֏', 2.5, { bold: true, cls: 'inc' });
  home.exp = pxText('-0 ֏', 2.5, { bold: true, cls: 'exp' });
  home.incCard = h('div', { class: 'total pbox inc' },
    h('div', { class: 'total-head' }, spriteEl('arrowUp', 2), pxText('INCOME', 2, { bold: true, cls: 'muted' })), home.inc);
  home.expCard = h('div', { class: 'total pbox exp' },
    h('div', { class: 'total-head' }, spriteEl('arrowDown', 2), pxText('EXPENSES', 2, { bold: true, cls: 'muted' })), home.exp);

  home.listTitle = pxText('', 2, { bold: true, cls: 'muted' });
  home.list = h('div', { class: 'tx-list', id: 'home-list' });

  const btnScale = fitScale('+ EXPENSE', (Math.min(window.innerWidth, 560) - 38) / 2 - 38, 2.5, true, 1.5);
  const addExp = h('button', { class: 'pbtn red big' }, pxText('+ EXPENSE', btnScale, { bold: true }));
  const addInc = h('button', { class: 'pbtn green big' }, pxText('+ INCOME', btnScale, { bold: true }));
  addExp.addEventListener('click', () => openAdd('expense'));
  addInc.addEventListener('click', () => openAdd('income'));

  view.append(
    h('div', { class: 'view-inner' },
      h('header', { class: 'period' },
        h('div', { class: 'period-top' }, modeSeg.el, soundToggle()),
        h('div', { class: 'period-nav' }, prev, home.labelBtn, next)),
      hero,
      h('div', { class: 'totals' }, home.incCard, home.expCard),
      h('div', { class: 'section-title' }, home.listTitle),
      home.list),
    h('div', { class: 'actions' }, addExp, addInc));

  scene = new Scene(sceneCanvas);

  const anim = cls => {
    chestInner.classList.remove('pop', 'gulp', 'thud');
    void chestInner.offsetWidth;
    chestInner.classList.add(cls);
  };
  chestInner.addEventListener('animationend', () => chestInner.classList.remove('pop', 'gulp', 'thud'));
  chest = {
    rect: () => chestInner.getBoundingClientRect(),
    open() { if (!chestEl.classList.contains('is-open')) { chestEl.classList.add('is-open'); anim('pop'); } },
    close() { if (chestEl.classList.contains('is-open')) { chestEl.classList.remove('is-open'); anim('thud'); } },
    gulp() { anim('gulp'); },
    shake() { replay(chestShake, 'shake'); },
  };

  let lastHop = 0;
  chestEl.addEventListener('click', () => {
    const now = Date.now();
    if (now - lastHop < 900 || chestEl.classList.contains('is-open')) return;
    lastHop = now;
    chestHop(chest);
  });

  // idle twinkles on the chest
  setInterval(() => {
    if (ui.view !== 'home' || document.hidden) return;
    const w = chestInner.offsetWidth, hh = chestInner.offsetHeight;
    sparkle.style.left = (8 + Math.random() * (w - 16)) + 'px';
    sparkle.style.top = (6 + Math.random() * (hh * 0.7)) + 'px';
    replay(sparkle, 'twinkle');
  }, 2300);

  renderPeriodLabel(0);
}

function renderPeriodLabel(dir) {
  const max = home.labelBtn.clientWidth ? home.labelBtn.clientWidth - 44 : 220;
  const str = T.periodLabel(ui.mode, ui.anchor);
  setPxText(home.label, str, fitScale(str, max, 2, true, 1.3), true);
  if (dir) replay(home.label, dir > 0 ? 'slide-l' : 'slide-r');
  home.labelBtn.classList.toggle('current', T.isCurrentPeriod(ui.mode, ui.anchor));
}

function periodChanged(dir) {
  renderPeriodLabel(dir);
  renderHome({ animateList: true, dir });
}

function moneyScale(el, max, maxScale) {
  return s => fitScale(s, max(), maxScale, true, 1.3);
}

function renderHome({ animateList = false, fxDelay = 0, dir = 0 } = {}) {
  const bal = store.balance();
  const { from, to } = T.periodRange(ui.mode, ui.anchor);
  const tot = store.totals(from, to);
  const heroW = () => (home.balance.parentElement.clientWidth || 300) - 24;
  const cardW = () => (home.incCard.clientWidth || 150) - 24;

  const first = ui.shown.balance === null;
  const fromBal = first ? bal : ui.shown.balance;
  const delay = fxDelay;
  tweenNumber(home.balance, fromBal, bal, {
    dur: first ? 0 : 1300, delay,
    format: v => T.fmtMoney(v),
    scaleFor: moneyScale(home.balance, heroW, 5),
  });
  home.balance.classList.toggle('neg', bal < 0);
  ui.shown.balance = bal;

  const sameIncome = ui.shown.income === tot.income;
  const sameExpense = ui.shown.expense === tot.expense;
  tweenNumber(home.inc, first || dir ? tot.income : ui.shown.income, tot.income, {
    dur: first || dir ? 0 : 1100, delay,
    format: v => '+' + T.fmtNum(v) + ' ֏',
    scaleFor: moneyScale(home.inc, cardW, 2.5),
  });
  tweenNumber(home.exp, first || dir ? tot.expense : ui.shown.expense, tot.expense, {
    dur: first || dir ? 0 : 1100, delay,
    format: v => '-' + T.fmtNum(v) + ' ֏',
    scaleFor: moneyScale(home.exp, cardW, 2.5),
  });
  if (!first && !dir) {
    if (!sameIncome) setTimeout(() => replay(home.incCard, 'bump'), delay + 200);
    if (!sameExpense) setTimeout(() => replay(home.expCard, 'bump'), delay + 200);
  }
  if (dir) {
    replay(home.incCard, 'flip');
    replay(home.expCard, 'flip');
  }
  ui.shown.income = tot.income;
  ui.shown.expense = tot.expense;

  const txs = store.inRange(from, to);
  const word = ui.mode === 'day' ? 'DAY' : ui.mode === 'week' ? 'WEEK' : 'MONTH';
  setPxText(home.listTitle, `TRANSACTIONS · ${txs.length}`, 2, true);

  home.list.textContent = '';
  home.list.classList.toggle('stagger', animateList || first);
  if (!txs.length) {
    home.list.append(h('div', { class: 'empty' },
      spriteEl('coin', 4, { cls: 'empty-coin' }),
      pxText(`NOTHING THIS ${word} YET`, 2, { bold: true, cls: 'muted' })));
    return;
  }
  const showDate = ui.mode !== 'day';
  txs.forEach((t, i) => home.list.append(txRow(t, { showDate, index: i })));
}

// ---------- period picker ----------

function openPicker() {
  const mode = ui.mode;
  let cursor = mode === 'month'
    ? new Date(ui.anchor.getFullYear(), 0, 1)
    : new Date(ui.anchor.getFullYear(), ui.anchor.getMonth(), 1);
  const headLabel = pxText('', 2.5, { bold: true });
  const prev = h('button', { class: 'icon-btn nav-arrow pbox', 'aria-label': 'Previous' }, pxText('◀', 2.5));
  const next = h('button', { class: 'icon-btn nav-arrow pbox', 'aria-label': 'Next' }, pxText('▶', 2.5));
  const grid = h('div', { class: 'picker-grid' });
  const todayBtn = h('button', { class: 'pbtn violet wide' }, pxText('BACK TO TODAY', 2, { bold: true }));
  const body = h('div', { class: 'picker' },
    h('div', { class: 'picker-head' }, prev, headLabel, next), grid, todayBtn);
  const title = mode === 'month' ? 'PICK A MONTH' : mode === 'week' ? 'PICK A WEEK' : 'PICK A DAY';
  const sheet = openSheet({ title, body });

  const choose = (d, dirHint) => {
    const before = T.periodRange(mode, ui.anchor).from;
    ui.anchor = d;
    const after = T.periodRange(mode, ui.anchor).from;
    sheet.close();
    if (before !== after) periodChanged(dirHint ?? (after > before ? 1 : -1));
  };
  todayBtn.addEventListener('click', () => choose(new Date()));

  const render = dir => {
    grid.textContent = '';
    grid.classList.remove('slide-l', 'slide-r');
    if (dir) { void grid.offsetWidth; grid.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
    const now = new Date();
    if (mode === 'month') {
      setPxText(headLabel, String(cursor.getFullYear()), 2.5, true);
      grid.className = 'picker-grid months' + (dir ? (dir > 0 ? ' slide-l' : ' slide-r') : '');
      T.MON.forEach((m, i) => {
        const sel = ui.anchor.getFullYear() === cursor.getFullYear() && ui.anchor.getMonth() === i;
        const isNow = now.getFullYear() === cursor.getFullYear() && now.getMonth() === i;
        const b = h('button', { class: 'month-cell pbox' + (sel ? ' sel' : '') + (isNow ? ' now' : ''), style: { '--i': i } },
          pxText(m, 2, { bold: true }));
        b.addEventListener('click', () => choose(new Date(cursor.getFullYear(), i, 1)));
        grid.append(b);
      });
      return;
    }
    setPxText(headLabel, `${T.MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`, 2.5, true);
    grid.className = 'picker-grid days' + (mode === 'week' ? ' weeks' : '') + (dir ? (dir > 0 ? ' slide-l' : ' slide-r') : '');
    for (const d of ['M', 'T', 'W', 'T', 'F', 'S', 'S']) grid.append(h('span', { class: 'dow' }, pxText(d, 1.4, { bold: true, cls: 'muted' })));
    const start = T.startOfWeek(cursor);
    const selRange = T.periodRange(mode, ui.anchor);
    for (let i = 0; i < 42; i++) {
      const d = T.addDays(start, i);
      if (i % 7 === 0 && i > 0 && d.getMonth() !== cursor.getMonth() && d > cursor) break;
      const inMonth = d.getMonth() === cursor.getMonth();
      const sel = d.getTime() >= selRange.from && d.getTime() < selRange.to;
      const col = i % 7;
      const cls = ['cal-day'];
      if (!inMonth) cls.push('out');
      if (sel) cls.push('sel');
      if (sel && mode === 'week') cls.push(col === 0 ? 'wk-first' : col === 6 ? 'wk-last' : 'wk-mid');
      if (T.sameDay(d, now)) cls.push('today');
      const b = h('button', { class: cls.join(' '), style: { '--i': i } }, pxText(String(d.getDate()), 2, { bold: true }));
      b.addEventListener('click', () => choose(d));
      grid.append(b);
    }
  };
  prev.addEventListener('click', () => {
    cursor = mode === 'month' ? new Date(cursor.getFullYear() - 1, 0, 1) : new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1);
    setTimeout(() => render(-1));
  });
  next.addEventListener('click', () => {
    cursor = mode === 'month' ? new Date(cursor.getFullYear() + 1, 0, 1) : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    setTimeout(() => render(1));
  });
  render(0);
}

// ============================================================
// ADD INCOME / EXPENSE
// ============================================================

function openAdd(type) {
  const isInc = type === 'income';
  let digits = '';
  let selected = null;

  const amtText = pxText('0 ֏', 5, { bold: true, cls: 'amt-text zero' });
  const amtBox = h('div', { class: 'amt-box pbox ' + (isInc ? 'inc' : 'exp') },
    pxText('AMOUNT', 1.4, { bold: true, cls: 'amt-label muted' }), amtText, h('span', { class: 'amt-cursor' }));

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'DEL'];
  const pad = h('div', { class: 'keypad' });
  for (const k of keys) {
    const b = h('button', { class: 'key pbtn ' + (k === 'DEL' ? 'violet' : 'dark') }, pxText(k, k === 'DEL' ? 2 : 3, { bold: true }));
    b.addEventListener('click', () => press(k, b));
    pad.append(b);
  }

  const grid = h('div', { class: 'cat-grid' });
  const addBtn = h('button', { class: 'pbtn big wide ' + (isInc ? 'green' : 'red') + ' add-btn' },
    pxText(isInc ? 'ADD INCOME' : 'ADD EXPENSE', 3, { bold: true }));

  const body = h('div', { class: 'add-body' },
    amtBox, pad,
    h('div', { class: 'section-title' }, pxText('CATEGORY', 2, { bold: true, cls: 'muted' })),
    grid, addBtn);

  const sheet = openSheet({
    title: isInc ? '+ INCOME' : '+ EXPENSE',
    titleCls: isInc ? 'inc' : 'exp',
    body,
    cls: 'add-sheet ' + type,
  });

  function updateAmount() {
    const str = (digits ? T.fmtNum(Number(digits)) : '0') + ' ֏';
    const max = (amtBox.clientWidth || 300) - 40;
    setPxText(amtText, str, fitScale(str, max, 5, true, 2), true);
    amtText.classList.toggle('zero', !digits);
    replay(amtText, 'bump');
    updateAddBtn();
  }

  function press(k, btn) {
    if (k === 'DEL') {
      if (!digits) { replay(amtBox, 'shake'); return; }
      digits = digits.slice(0, -1);
    } else {
      if (!digits && (k === '0' || k === '000')) { replay(amtBox, 'shake'); return; }
      const nextDigits = digits + k;
      if (nextDigits.length > 12) { replay(amtBox, 'shake'); toast('THAT IS A LOT OF DRAM!', 'bad'); return; }
      digits = nextDigits;
    }
    replay(btn, 'boing');
    updateAmount();
  }

  function updateAddBtn() {
    addBtn.classList.toggle('dim', !(digits && selected));
  }

  function renderGrid() {
    grid.textContent = '';
    const cats = store.categories(type);
    if (selected && !cats.some(c => c.id === selected)) selected = null;
    cats.forEach((c, i) => {
      const t = h('button', { class: 'tile pbox' + (c.id === selected ? ' sel' : ''), style: { '--i': i } },
        h('span', { class: 'tile-icon' }, categoryIcon(c.name, 3)),
        pxText(clip(c.name, 8), 1.4, { bold: true, cls: 'tile-name' }));
      t.addEventListener('click', () => {
        selected = c.id;
        grid.querySelectorAll('.tile.sel').forEach(x => x.classList.remove('sel'));
        t.classList.add('sel');
        replay(t, 'boing');
        updateAddBtn();
      });
      grid.append(t);
    });
    const nt = h('button', { class: 'tile tile-new pbox', style: { '--i': cats.length } },
      h('span', { class: 'tile-icon plus' }, pxText('+', 4, { bold: true })),
      pxText('NEW', 1.4, { bold: true, cls: 'tile-name' }));
    nt.addEventListener('click', () => openNewCategory(type, cat => {
      selected = cat.id;
      renderGrid();
      updateAddBtn();
    }));
    grid.append(nt);
    if (!cats.length) {
      grid.append(h('div', { class: 'grid-hint' }, pxText('ADD YOUR FIRST CATEGORY', 1.4, { bold: true, cls: 'muted' })));
    }
  }

  addBtn.addEventListener('click', () => {
    if (!digits) { replay(amtBox, 'shake'); toast('ENTER AN AMOUNT', 'bad'); return; }
    if (!selected) { replay(grid, 'shake'); toast('PICK A CATEGORY', 'bad'); return; }
    const res = store.addTransaction({ type, amount: Number(digits), categoryId: selected });
    if (res.error) {
      toast(res.error === 'SAVE' ? 'COULD NOT SAVE' : 'SOMETHING WENT WRONG', 'bad');
      return;
    }
    sheet.close();
    celebrate(res.tx);
  });

  renderGrid();
  updateAmount();
  amtText.classList.remove('bump');
}

function celebrate(tx) {
  ui.freshId = tx.id;
  if (ui.view !== 'home') showView('home');
  const view = $('#view-home');
  if (view.scrollTop > 0) view.scrollTo({ top: 0, behavior: 'smooth' });
  // jump to the period that holds the new entry if we're looking elsewhere
  const r = T.periodRange(ui.mode, ui.anchor);
  if (tx.ts < r.from || tx.ts >= r.to) {
    ui.anchor = new Date(tx.ts);
    renderPeriodLabel(1);
  }
  renderHome({ fxDelay: tx.type === 'income' ? 900 : 500 });
  setTimeout(() => {
    const text = T.fmtSigned(tx.amount, tx.type);
    if (tx.type === 'income') incomeFx(text, tx.amount, chest);
    else expenseFx(text, tx.amount, chest);
  }, 340);
}

// ---------- new category ----------

function openNewCategory(type, onCreated) {
  const input = h('input', {
    class: 'pinput', type: 'text', maxlength: String(store.MAX_NAME), placeholder: 'Category name',
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done',
  });
  const iconBox = h('div', { class: 'preview-icon pbox' }, categoryIcon('', 5));
  const previewName = pxText('NEW CATEGORY', 2, { bold: true });
  const typeChip = pxText(TYPE_LABEL[type], 1.4, { bold: true, cls: 'type-chip ' + (type === 'income' ? 'inc' : 'exp') });
  const save = h('button', { class: 'pbtn wide big ' + (type === 'income' ? 'green' : 'red') }, pxText('ADD CATEGORY', 2.5, { bold: true }));
  const form = h('form', { class: 'newcat', autocomplete: 'off' },
    h('div', { class: 'preview' }, iconBox, h('div', { class: 'preview-text' }, previewName, typeChip)),
    input, save);
  const sheet = openSheet({ title: 'NEW CATEGORY', body: form, cls: 'newcat-sheet' });

  let iconTimer = 0;
  input.addEventListener('input', () => {
    const v = input.value.trim();
    setPxText(previewName, v ? clip(v.toUpperCase(), 16) : 'NEW CATEGORY', 2, true);
    clearTimeout(iconTimer);
    iconTimer = setTimeout(() => {
      iconBox.textContent = '';
      iconBox.append(categoryIcon(v, 5));
      replay(iconBox, 'boing');
    }, 120);
  });
  form.addEventListener('submit', e => {
    e.preventDefault();
    const res = store.addCategory(type, input.value);
    if (res.error) {
      replay(input, 'shake');
      toast({ EMPTY: 'TYPE A NAME', EXISTS: 'ALREADY EXISTS', LONG: 'NAME TOO LONG', SAVE: 'COULD NOT SAVE' }[res.error] || 'ERROR', 'bad');
      return;
    }
    const r = iconBox.getBoundingClientRect();
    sparkleAt(r.left + r.width / 2, r.top + r.height / 2);
    input.blur();
    setTimeout(() => sheet.close(), 180);
    toast('CATEGORY ADDED', 'good');
    if (onCreated) onCreated(res.category);
  });
  input.focus();
}

// ============================================================
// HISTORY (all transactions: search, filter, sort)
// ============================================================

const hist = {
  q: '', type: 'all', cats: new Set(), date: 'all', from: '', to: '', min: '', max: '',
  sort: 'new', open: null, limit: 120,
};
const histEl = {};

const SORTS = [
  { v: 'new', label: 'NEWEST FIRST' },
  { v: 'old', label: 'OLDEST FIRST' },
  { v: 'high', label: 'BIGGEST AMOUNT' },
  { v: 'low', label: 'SMALLEST AMOUNT' },
  { v: 'name', label: 'CATEGORY A-Z' },
];
const DATES = [
  { v: 'all', label: 'ALL TIME' },
  { v: 'today', label: 'TODAY' },
  { v: 'week', label: 'THIS WEEK' },
  { v: 'month', label: 'THIS MONTH' },
  { v: 'lastmonth', label: 'LAST MONTH' },
  { v: 'year', label: 'THIS YEAR' },
  { v: 'custom', label: 'CUSTOM' },
];

function buildHistory() {
  const view = $('#view-history');
  const input = h('input', {
    class: 'search-input', type: 'search', placeholder: 'Search category, amount, date…',
    autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search',
  });
  const clearBtn = h('button', { class: 'icon-btn search-clear', 'aria-label': 'Clear search' }, spriteEl('close', 2));
  let qTimer = 0;
  input.addEventListener('input', () => {
    clearBtn.classList.toggle('show', !!input.value);
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { hist.q = input.value; hist.limit = 120; renderHistory(true); }, 90);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.classList.remove('show');
    hist.q = '';
    renderHistory(true);
  });
  histEl.input = input;

  histEl.filterBadge = h('span', { class: 'badge' });
  const filterBtn = h('button', { class: 'icon-btn tool-btn pbox', 'aria-label': 'Filters' }, spriteEl('funnel', 2.5), histEl.filterBadge);
  const sortBtn = h('button', { class: 'icon-btn tool-btn pbox', 'aria-label': 'Sort' }, spriteEl('bars', 2.5));
  filterBtn.addEventListener('click', openFilters);
  sortBtn.addEventListener('click', openSort);

  histEl.typeSeg = segmented(
    [{ v: 'all', label: 'ALL' }, { v: 'income', label: 'INCOME', cls: 'inc' }, { v: 'expense', label: 'EXPENSES', cls: 'exp' }],
    hist.type,
    v => { hist.type = v; hist.limit = 120; renderHistory(true); },
    'type-seg');

  histEl.chips = h('div', { class: 'chips-row' });
  histEl.count = pxText('0', 2.5, { bold: true });
  histEl.sumInc = pxText('+0 ֏', 2, { bold: true, cls: 'inc' });
  histEl.sumExp = pxText('-0 ֏', 2, { bold: true, cls: 'exp' });
  histEl.sumNet = pxText('0 ֏', 2, { bold: true });
  histEl.summary = h('div', { class: 'summary pbox' },
    h('div', { class: 'sum-cell' }, pxText('FOUND', 1.4, { bold: true, cls: 'muted' }), histEl.count),
    h('div', { class: 'sum-cell' }, pxText('INCOME', 1.4, { bold: true, cls: 'muted' }), histEl.sumInc),
    h('div', { class: 'sum-cell' }, pxText('EXPENSES', 1.4, { bold: true, cls: 'muted' }), histEl.sumExp),
    h('div', { class: 'sum-cell' }, pxText('DIFFERENCE', 1.4, { bold: true, cls: 'muted' }), histEl.sumNet));
  histEl.sortLabel = pxText('', 1.4, { bold: true, cls: 'muted' });
  histEl.list = h('div', { class: 'tx-list', id: 'hist-list' });
  histEl.sentinel = h('div', { class: 'sentinel' });

  view.append(h('div', { class: 'view-inner' },
    h('header', { class: 'page-head' }, pxText('HISTORY', 3.5, { bold: true, cls: 'page-title' })),
    h('div', { class: 'search-row' },
      h('label', { class: 'search pbox' }, spriteEl('search', 2.5, { cls: 'search-ico' }), input, clearBtn),
      filterBtn, sortBtn),
    histEl.typeSeg.el,
    histEl.chips,
    histEl.summary,
    h('div', { class: 'section-title' }, histEl.sortLabel),
    histEl.list,
    histEl.sentinel));

  new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting) && histEl.total > hist.limit && ui.view === 'history') {
      hist.limit += 120;
      renderHistory(false, true);
    }
  }, { root: view, rootMargin: '400px' }).observe(histEl.sentinel);
}

function dateBounds() {
  const now = new Date();
  switch (hist.date) {
    case 'today': return T.periodRange('day', now);
    case 'week': return T.periodRange('week', now);
    case 'month': return T.periodRange('month', now);
    case 'lastmonth': return T.periodRange('month', new Date(now.getFullYear(), now.getMonth() - 1, 1));
    case 'year': return { from: new Date(now.getFullYear(), 0, 1).getTime(), to: new Date(now.getFullYear() + 1, 0, 1).getTime() };
    case 'custom': {
      const f = T.parseIsoDate(hist.from);
      const t = T.parseIsoDate(hist.to);
      return { from: f ? f.getTime() : -Infinity, to: t ? T.addDays(t, 1).getTime() : Infinity };
    }
    default: return { from: -Infinity, to: Infinity };
  }
}

const catKey = (type, name) => type + '|' + name.trim().toLowerCase();

function applyFilters() {
  const terms = hist.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const { from, to } = dateBounds();
  const min = hist.min !== '' ? Number(hist.min) : null;
  const max = hist.max !== '' ? Number(hist.max) : null;
  const out = store.transactions().filter(t => {
    if (hist.type !== 'all' && t.type !== hist.type) return false;
    if (t.ts < from || t.ts >= to) return false;
    if (min != null && t.amount < min) return false;
    if (max != null && t.amount > max) return false;
    const name = store.txName(t);
    if (hist.cats.size && !hist.cats.has(catKey(t.type, name))) return false;
    if (terms.length) {
      const hay = `${name} ${t.type} ${t.type === 'income' ? 'in +' : 'out spent -'} ${t.amount} ${T.fmtNum(t.amount)} ${T.fmtDate(t.ts)} ${T.fmtDayHeader(t.ts)} ${T.MONTHS[new Date(t.ts).getMonth()]} ${T.fmtTime(t.ts)}`.toLowerCase();
      for (const term of terms) {
        const digits = term.replace(/,/g, '');
        if (!hay.includes(term) && !(/^\d+$/.test(digits) && String(t.amount).includes(digits))) return false;
      }
    }
    return true;
  });
  const byName = (a, b) => store.txName(a).localeCompare(store.txName(b), undefined, { sensitivity: 'base' });
  const sorters = {
    new: (a, b) => b.ts - a.ts,
    old: (a, b) => a.ts - b.ts,
    high: (a, b) => b.amount - a.amount || b.ts - a.ts,
    low: (a, b) => a.amount - b.amount || b.ts - a.ts,
    name: (a, b) => byName(a, b) || b.ts - a.ts,
  };
  out.sort(sorters[hist.sort] || sorters.new);
  return out;
}

function activeFilterCount() {
  let n = 0;
  if (hist.cats.size) n++;
  if (hist.date !== 'all') n++;
  if (hist.min !== '' || hist.max !== '') n++;
  return n;
}

function renderChips() {
  const row = histEl.chips;
  row.textContent = '';
  const chip = (label, onRemove, cls = '') => {
    const c = h('button', { class: 'chip pbox ' + cls }, pxText(label, 1.4, { bold: true }), spriteEl('close', 1.4, { cls: 'chip-x' }));
    c.addEventListener('click', () => { onRemove(); hist.limit = 120; renderHistory(true); });
    row.append(c);
  };
  if (hist.date !== 'all') {
    let label = DATES.find(d => d.v === hist.date).label;
    if (hist.date === 'custom') {
      const f = T.parseIsoDate(hist.from), t = T.parseIsoDate(hist.to);
      label = `${f ? T.fmtDate(f) : '…'} - ${t ? T.fmtDate(t) : '…'}`;
    }
    chip(label, () => { hist.date = 'all'; hist.from = ''; hist.to = ''; });
  }
  for (const key of hist.cats) {
    const [type, name] = key.split('|');
    chip(clip(name.toUpperCase(), 14), () => hist.cats.delete(key), type === 'income' ? 'inc' : 'exp');
  }
  if (hist.min !== '' || hist.max !== '') {
    const label = hist.min !== '' && hist.max !== '' ? `${T.fmtNum(hist.min)} - ${T.fmtNum(hist.max)} ֏`
      : hist.min !== '' ? `FROM ${T.fmtNum(hist.min)} ֏` : `UP TO ${T.fmtNum(hist.max)} ֏`;
    chip(label, () => { hist.min = ''; hist.max = ''; });
  }
  if (row.childElementCount > 1) {
    const all = h('button', { class: 'chip pbox clear-all' }, pxText('CLEAR ALL', 1.4, { bold: true }));
    all.addEventListener('click', () => { resetFilters(); renderHistory(true); });
    row.append(all);
  }
  row.classList.toggle('empty', !row.childElementCount);
  const n = activeFilterCount();
  histEl.filterBadge.textContent = '';
  if (n) histEl.filterBadge.append(pxText(String(n), 1.4, { bold: true }));
  histEl.filterBadge.classList.toggle('show', n > 0);
}

function resetFilters() {
  hist.cats.clear();
  hist.date = 'all'; hist.from = ''; hist.to = '';
  hist.min = ''; hist.max = '';
  hist.limit = 120;
}

function renderHistory(animate = false, append = false) {
  if (!histEl.list) return;
  ui.dirty.history = false;
  const list = applyFilters();
  histEl.total = list.length;

  if (!append) {
    renderChips();
    let inc = 0, exp = 0;
    for (const t of list) { if (t.type === 'income') inc += t.amount; else exp += t.amount; }
    const net = inc - exp;
    const cellW = (histEl.summary.clientWidth || 340) / 2 - 24;
    const sc = s => fitScale(s, cellW, 2, true, 1.3);
    const s1 = String(list.length), s2 = '+' + T.fmtNum(inc) + ' ֏', s3 = '-' + T.fmtNum(exp) + ' ֏';
    const s4 = (net > 0 ? '+' : net < 0 ? '-' : '') + T.fmtNum(net) + ' ֏';
    const changed = histEl.count._pxStr !== s1 || histEl.sumNet._pxStr !== s4;
    setPxText(histEl.count, s1, sc(s1) * 1.25, true);
    setPxText(histEl.sumInc, s2, sc(s2), true);
    setPxText(histEl.sumExp, s3, sc(s3), true);
    setPxText(histEl.sumNet, s4, sc(s4), true);
    histEl.sumNet.classList.toggle('inc', net > 0);
    histEl.sumNet.classList.toggle('exp', net < 0);
    if (changed && animate) replay(histEl.summary, 'bump');
    setPxText(histEl.sortLabel, 'SORTED: ' + SORTS.find(s => s.v === hist.sort).label, 1.4, true);

    histEl.list.textContent = '';
    histEl.list.classList.toggle('stagger', animate);
    histEl.lastKey = null;
    histEl.rendered = 0;
    if (!list.length) {
      const any = store.transactions().length > 0;
      histEl.list.append(h('div', { class: 'empty' },
        spriteEl('search', 5, { cls: 'empty-coin' }),
        pxText(any ? 'NOTHING MATCHES' : 'NO TRANSACTIONS YET', 2, { bold: true, cls: 'muted' }),
        any ? pxText('TRY OTHER FILTERS', 1.4, { bold: true, cls: 'muted' }) : null));
      return;
    }
  } else {
    histEl.list.classList.remove('stagger');
  }

  const grouped = hist.sort === 'new' || hist.sort === 'old';
  const end = Math.min(list.length, hist.limit);
  const frag = document.createDocumentFragment();
  let dayTotals = null;
  if (grouped) {
    dayTotals = new Map();
    for (const t of list) {
      const k = T.dayKey(t.ts);
      dayTotals.set(k, (dayTotals.get(k) || 0) + (t.type === 'income' ? t.amount : -t.amount));
    }
  }
  for (let i = histEl.rendered; i < end; i++) {
    const t = list[i];
    if (grouped) {
      const k = T.dayKey(t.ts);
      if (k !== histEl.lastKey) {
        histEl.lastKey = k;
        const net = dayTotals.get(k);
        const netStr = (net > 0 ? '+' : net < 0 ? '-' : '') + T.fmtNum(net) + ' ֏';
        frag.append(h('div', { class: 'day-head', style: { '--i': Math.min(i, 14) } },
          pxText(T.fmtDayHeader(t.ts), 1.4, { bold: true, cls: 'muted' }),
          pxText(netStr, 1.4, { bold: true, cls: net > 0 ? 'inc' : net < 0 ? 'exp' : 'muted' })));
      }
    }
    frag.append(txRow(t, { expandable: true, showDate: !grouped, index: i - histEl.rendered }));
  }
  histEl.rendered = end;
  histEl.list.append(frag);
}

function openFilters() {
  const body = h('div', { class: 'filters' });
  const resultsLabel = pxText('', 2.5, { bold: true });
  const showBtn = h('button', { class: 'pbtn violet wide big' }, resultsLabel);
  const resetBtn = h('button', { class: 'pbtn dark wide' }, pxText('RESET FILTERS', 2, { bold: true }));
  const sheet = openSheet({ title: 'FILTERS', body: h('div', {}, body, h('div', { class: 'filter-btns' }, resetBtn, showBtn)), cls: 'filter-sheet' });
  showBtn.addEventListener('click', () => sheet.close());
  resetBtn.addEventListener('click', () => {
    resetFilters();
    histEl.typeSeg.set('all');
    hist.type = 'all';
    build();
    changed();
  });

  function changed() {
    hist.limit = 120;
    renderHistory(true);
    const n = histEl.total;
    const label = n === 1 ? 'SHOW 1 RESULT' : `SHOW ${n} RESULTS`;
    setPxText(resultsLabel, label, fitScale(label, (showBtn.clientWidth || 200) - 30, 2.5, true, 1.3), true);
    replay(showBtn, 'bump');
  }

  function section(title, ...content) {
    return h('div', { class: 'f-section' }, pxText(title, 2, { bold: true, cls: 'muted f-title' }), ...content);
  }

  function build() {
    body.textContent = '';

    // date
    const dateChips = h('div', { class: 'chip-wrap' });
    for (const d of DATES) {
      const c = h('button', { class: 'chip pbox' + (hist.date === d.v ? ' on' : '') }, pxText(d.label, 1.4, { bold: true }));
      c.addEventListener('click', () => {
        hist.date = d.v;
        if (d.v === 'custom' && !hist.from && !hist.to) {
          const now = new Date();
          hist.from = T.isoDate(new Date(now.getFullYear(), now.getMonth(), 1));
          hist.to = T.isoDate(now);
        }
        build();
        changed();
      });
      dateChips.append(c);
    }
    const dateSec = section('DATE', dateChips);
    if (hist.date === 'custom') {
      const fromIn = h('input', { class: 'pinput date', type: 'date', value: hist.from });
      const toIn = h('input', { class: 'pinput date', type: 'date', value: hist.to });
      fromIn.addEventListener('change', () => { hist.from = fromIn.value; changed(); });
      toIn.addEventListener('change', () => { hist.to = toIn.value; changed(); });
      dateSec.append(h('div', { class: 'range-row' },
        h('label', { class: 'range-field' }, pxText('FROM', 1.4, { bold: true, cls: 'muted' }), fromIn),
        h('label', { class: 'range-field' }, pxText('TO', 1.4, { bold: true, cls: 'muted' }), toIn)));
    }
    body.append(dateSec);

    // categories (current ones + names found in history, for the selected type)
    const map = new Map();
    for (const c of store.categories()) map.set(catKey(c.type, c.name), { type: c.type, name: c.name });
    for (const t of store.transactions()) {
      const n = store.txName(t);
      const k = catKey(t.type, n);
      if (!map.has(k)) map.set(k, { type: t.type, name: n });
    }
    const catChips = h('div', { class: 'chip-wrap' });
    const entries = [...map.entries()].filter(([, c]) => hist.type === 'all' || c.type === hist.type)
      .sort((a, b) => a[1].type.localeCompare(b[1].type) || a[1].name.localeCompare(b[1].name));
    if (!entries.length) catChips.append(pxText('NO CATEGORIES YET', 1.4, { bold: true, cls: 'muted' }));
    for (const [k, c] of entries) {
      const chipEl = h('button', { class: 'chip pbox cat-chip ' + (c.type === 'income' ? 'inc' : 'exp') + (hist.cats.has(k) ? ' on' : '') },
        categoryIcon(c.name, 1.4), pxText(clip(c.name, 14), 1.4, { bold: true }));
      chipEl.addEventListener('click', () => {
        if (hist.cats.has(k)) hist.cats.delete(k); else hist.cats.add(k);
        chipEl.classList.toggle('on', hist.cats.has(k));
        replay(chipEl, 'boing');
        changed();
      });
      catChips.append(chipEl);
    }
    body.append(section('CATEGORIES', catChips));

    // amount
    const minIn = h('input', { class: 'pinput', type: 'text', inputmode: 'numeric', placeholder: 'Min', value: hist.min });
    const maxIn = h('input', { class: 'pinput', type: 'text', inputmode: 'numeric', placeholder: 'Max', value: hist.max });
    const onAmt = (inp, key) => () => {
      const clean = inp.value.replace(/\D/g, '').slice(0, 12).replace(/^0+(?=\d)/, '');
      if (inp.value !== clean) inp.value = clean;
      hist[key] = clean;
      changed();
    };
    minIn.addEventListener('input', onAmt(minIn, 'min'));
    maxIn.addEventListener('input', onAmt(maxIn, 'max'));
    body.append(section('AMOUNT (֏)', h('div', { class: 'range-row' },
      h('label', { class: 'range-field' }, pxText('FROM', 1.4, { bold: true, cls: 'muted' }), minIn),
      h('label', { class: 'range-field' }, pxText('TO', 1.4, { bold: true, cls: 'muted' }), maxIn))));
  }

  build();
  changed();
}

function openSort() {
  const body = h('div', { class: 'sort-list' });
  const sheet = openSheet({ title: 'SORT BY', body });
  SORTS.forEach((s, i) => {
    const b = h('button', { class: 'sort-opt pbox' + (hist.sort === s.v ? ' on' : ''), style: { '--i': i } },
      h('span', { class: 'radio' }), pxText(s.label, 2, { bold: true }));
    b.addEventListener('click', () => {
      hist.sort = s.v;
      body.querySelectorAll('.sort-opt').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
      replay(b, 'boing');
      hist.limit = 120;
      renderHistory(true);
      setTimeout(() => sheet.close(), 220);
    });
    body.append(b);
  });
}

// ============================================================
// CATEGORIES
// ============================================================

const catEl = {};

function buildCategories() {
  const view = $('#view-categories');
  catEl.editLabel = pxText('EDIT', 2, { bold: true });
  catEl.editBtn = h('button', { class: 'pbtn dark small edit-btn' }, catEl.editLabel);
  catEl.editBtn.addEventListener('click', () => {
    ui.catEdit = !ui.catEdit;
    renderCategories(false);
  });
  catEl.seg = segmented(
    [{ v: 'expense', label: 'EXPENSE', cls: 'exp' }, { v: 'income', label: 'INCOME', cls: 'inc' }],
    ui.catType,
    v => { ui.catType = v; renderCategories(true); });
  catEl.grid = h('div', { class: 'cat-grid big' });
  catEl.hint = pxText('', 1.4, { bold: true, cls: 'muted' });
  view.append(h('div', { class: 'view-inner' },
    h('header', { class: 'page-head' }, pxText('CATEGORIES', 3.5, { bold: true, cls: 'page-title' }), catEl.editBtn),
    catEl.seg.el,
    h('div', { class: 'section-title' }, catEl.hint),
    catEl.grid));
}

function renderCategories(animate = false) {
  if (!catEl.grid) return;
  ui.dirty.categories = false;
  const type = ui.catType;
  const cats = store.categories(type);
  if (!cats.length && ui.catEdit) ui.catEdit = false;
  setPxText(catEl.editLabel, ui.catEdit ? 'DONE' : 'EDIT', 2, true);
  catEl.editBtn.classList.toggle('on', ui.catEdit);
  catEl.editBtn.style.visibility = cats.length ? '' : 'hidden';
  setPxText(catEl.hint, ui.catEdit ? 'TAP A CATEGORY TO REMOVE IT'
    : `${cats.length} ${TYPE_LABEL[type]} ${cats.length === 1 ? 'CATEGORY' : 'CATEGORIES'}`, 1.4, true);

  const grid = catEl.grid;
  grid.textContent = '';
  grid.classList.toggle('stagger', animate);
  grid.classList.toggle('editing', ui.catEdit);

  cats.forEach((c, i) => {
    const t = h('button', { class: 'tile pbox', style: { '--i': i, '--w': (i % 3) } },
      h('span', { class: 'tile-icon' }, categoryIcon(c.name, 4)),
      pxText(clip(c.name, 9), 1.4, { bold: true, cls: 'tile-name' }),
      h('span', { class: 'tile-x' }, spriteEl('close', 1.4)));
    t.addEventListener('click', () => {
      if (ui.catEdit) removeCategory(c, t);
      else replay(t, 'boing');
    });
    grid.append(t);
  });
  if (!ui.catEdit) {
    const nt = h('button', { class: 'tile tile-new pbox', style: { '--i': cats.length } },
      h('span', { class: 'tile-icon plus' }, pxText('+', 5, { bold: true })),
      pxText('NEW', 1.4, { bold: true, cls: 'tile-name' }));
    nt.addEventListener('click', () => openNewCategory(type, () => {}));
    grid.append(nt);
  }
  if (!cats.length) {
    grid.append(h('div', { class: 'grid-hint' }, pxText(`NO ${TYPE_LABEL[type]} CATEGORIES YET`, 1.4, { bold: true, cls: 'muted' })));
  }
}

async function removeCategory(c, tile) {
  const n = store.countForCategory(c);
  const lines = [pxText(clip(c.name.toUpperCase(), 18), 2, { bold: true })];
  if (n) lines.push(pxText(`${n} ${n === 1 ? 'TRANSACTION STAYS' : 'TRANSACTIONS STAY'} IN HISTORY`, 1.4, { bold: true, cls: 'muted' }));
  const ok = await confirmDialog({ title: 'REMOVE?', lines, ok: 'REMOVE', danger: true });
  if (!ok) return;
  const r = tile.getBoundingClientRect();
  poofAt(r.left + r.width / 2, r.top + r.height / 2);
  tile.classList.add('removing');
  setTimeout(() => {
    if (!store.removeCategory(c.id)) toast('COULD NOT REMOVE', 'bad');
  }, 260);
}

// ============================================================
// boot
// ============================================================

store.subscribe(evt => {
  if (evt.error === 'save') { toast('PHONE STORAGE IS FULL', 'bad'); return; }
  ui.dirty.history = true;
  ui.dirty.categories = true;
  ui.dirty.debts = true;
  if (!evt.added) renderHome({});
  if (ui.view === 'history') renderHistory(false);
  if (ui.view === 'categories') renderCategories(false);
  if (ui.view === 'debts' && !debtsBusy()) { ui.dirty.debts = false; renderDebts(false); }
});

function boot() {
  buildTabbar();
  buildHome();
  buildHistory();
  buildCategories();
  buildDebts($('#view-debts'));
  bindPress(document.body);
  renderHome({ animateList: true });
  scene.start();

  // keep "today" correct if the app stays open across midnight
  let wasCurrent = true;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      wasCurrent = T.isCurrentPeriod(ui.mode, ui.anchor);
      scene.stop();
    } else {
      if (wasCurrent && !T.isCurrentPeriod(ui.mode, ui.anchor)) {
        ui.anchor = new Date();
        renderPeriodLabel(0);
        renderHome({});
      }
      if (ui.view === 'home') scene.start();
      if (ui.view === 'history') renderHistory(false);
      if (ui.view === 'debts' && !debtsBusy()) renderDebts(false);
      else ui.dirty.debts = true;
    }
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      renderPeriodLabel(0);
      ui.shown.balance = null;
      renderHome({});
      ui.dirty.history = true;
      if (ui.view === 'history') renderHistory(false);
      ui.dirty.debts = true;
      if (ui.view === 'debts' && !debtsBusy()) { ui.dirty.debts = false; renderDebts(false); }
    }, 150);
  });

  document.addEventListener('gesturestart', e => e.preventDefault());

  requestAnimationFrame(() => document.body.classList.add('ready'));
  setTimeout(() => $('#splash')?.remove(), 1200);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    if (local) {
      // during development always load fresh files
      navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
      if (window.caches) caches.keys().then(ks => ks.forEach(k => caches.delete(k))).catch(() => {});
    } else {
      navigator.serviceWorker.register('./sw.js').catch(err => console.warn('SW registration failed', err));
    }
  }
}

boot();
