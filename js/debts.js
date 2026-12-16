// DEBTS: every debt is a monster with HP = what is still owed. Paying hits it.
// The quest is won when every monster is defeated.

import * as store from './store.js';
import { pxText, setPxText, fitScale, clip } from './font.js';
import { spriteEl, monsterEl } from './sprites.js';
import { h, replay, openSheet, confirmDialog, toast, tweenNumber, soundToggle } from './ui.js';
import { hitFx, defeatFx, victoryFx, poofAt, sparkleAt } from './fx.js';
import * as T from './time.js';

const BIG = 1000000;          // debts this size or more are horned bosses
const el = {};
const st = { open: null, busy: false, shownLeft: null };

const RANKS = [
  [100, 'LEGEND'],
  [75, 'HERO'],
  [50, 'KNIGHT'],
  [25, 'FIGHTER'],
  [5, 'SQUIRE'],
  [0, 'ROOKIE'],
];

export const isBusy = () => st.busy;

// ------------------------------------------------------------
// helpers
// ------------------------------------------------------------

function dueInfo(due) {
  if (!due) return { text: 'NO DATE', cls: 'none', days: Infinity };
  const d = T.parseIsoDate(due);
  const days = Math.round((T.startOfDay(d) - T.startOfDay(new Date())) / 86400000);
  const date = `${d.getDate()} ${T.MON[d.getMonth()]}`;
  if (days < 0) return { text: `${date} · ${-days} ${-days === 1 ? 'DAY' : 'DAYS'} LATE!`, cls: 'late', days };
  if (days === 0) return { text: `${date} · TODAY!`, cls: 'late', days };
  if (days === 1) return { text: `${date} · TOMORROW`, cls: 'soon', days };
  if (days <= 7) return { text: `${date} · IN ${days} DAYS`, cls: 'soon', days };
  return { text: `${date} · IN ${days} DAYS`, cls: '', days };
}

function sortedOpen() {
  return store.debts().filter(d => store.debtLeft(d) > 0).sort((a, b) => {
    const da = a.due ? T.parseIsoDate(a.due).getTime() : Infinity;
    const db = b.due ? T.parseIsoDate(b.due).getTime() : Infinity;
    return da - db || store.debtLeft(a) - store.debtLeft(b) || a.createdAt - b.createdAt;
  });
}

function sortedClosed() {
  const last = d => Math.max(0, ...d.payments.map(p => p.ts));
  return store.debts().filter(d => store.debtLeft(d) === 0).sort((a, b) => last(b) - last(a));
}

const money = n => T.fmtNum(n) + ' ֏';
const fit = (s, max, scale, min = 1.3) => fitScale(s, max, scale, true, min);

// ------------------------------------------------------------
// build
// ------------------------------------------------------------

export function buildDebts(view) {
  el.view = view;
  el.rank = pxText('', 1.4, { bold: true, cls: 'rank-chip' });
  el.left = pxText('0 ֏', 4, { bold: true, cls: 'quest-left' });
  el.fill = h('span', { class: 'xp-fill' });
  el.pct = pxText('0%', 2, { bold: true, cls: 'xp-pct' });
  el.paid = pxText('0 ֏', 2, { bold: true, cls: 'inc' });
  el.bosses = pxText('0/0', 2, { bold: true });
  el.next = h('div', { class: 'quest-next' });
  el.quest = h('div', { class: 'quest pbox' },
    h('div', { class: 'quest-head' },
      h('div', { class: 'quest-title' }, spriteEl('sword', 2), pxText('QUEST: DEBT FREE', 2, { bold: true, cls: 'gold' })),
      el.rank),
    h('div', { class: 'quest-mid' }, pxText('LEFT TO BEAT', 1.4, { bold: true, cls: 'muted' }), el.left),
    h('div', { class: 'xp-bar' }, el.fill, h('span', { class: 'xp-ticks' }), el.pct),
    h('div', { class: 'quest-stats' },
      h('div', { class: 'qs' }, pxText('PAID', 1.4, { bold: true, cls: 'muted' }), el.paid),
      h('div', { class: 'qs' }, pxText('DEFEATED', 1.4, { bold: true, cls: 'muted' }), el.bosses)),
    el.next);

  el.list = h('div', { class: 'boss-list' });
  el.doneTitle = h('div', { class: 'section-title' });
  el.done = h('div', { class: 'boss-list done' });
  el.listTitle = pxText('', 2, { bold: true, cls: 'muted' });

  const addBtn = h('button', { class: 'new-debt' }, pxText('+ NEW DEBT', 2, { bold: true }));
  addBtn.addEventListener('click', () => openDebtForm(null));

  view.append(h('div', { class: 'view-inner' },
    h('header', { class: 'page-head' }, pxText('DEBTS', 3.5, { bold: true, cls: 'page-title' }), soundToggle()),
    el.quest,
    h('div', { class: 'section-title' }, el.listTitle),
    el.list,
    addBtn,
    el.doneTitle,
    el.done));
}

// ------------------------------------------------------------
// render
// ------------------------------------------------------------

function renderQuest(animate) {
  const t = store.debtTotals();
  const pct = t.total ? Math.floor((t.paid / t.total) * 100) : 100;
  const rank = RANKS.find(([min]) => pct >= min)[1];
  setPxText(el.rank, 'RANK: ' + rank, 1.4, true);
  el.rank.classList.toggle('legend', rank === 'LEGEND');

  const maxW = () => (el.quest.clientWidth || 340) - 30;
  const from = st.shownLeft === null || !animate ? t.left : st.shownLeft;
  tweenNumber(el.left, from, t.left, {
    dur: animate ? 1200 : 0,
    format: v => money(v),
    scaleFor: s => fit(s, maxW(), 4, 2),
  });
  el.left.classList.toggle('zero', t.left === 0);
  st.shownLeft = t.left;

  el.fill.style.width = (t.total ? (t.paid / t.total) * 100 : 100) + '%';
  setPxText(el.pct, pct + '%', 2, true);
  const half = (el.quest.clientWidth || 340) / 2 - 30;
  setPxText(el.paid, money(t.paid), fit(money(t.paid), half, 2), true);
  setPxText(el.bosses, `${t.closed}/${t.count}`, 2, true);

  el.next.textContent = '';
  const next = sortedOpen().find(d => d.due);
  if (!t.count) {
    el.next.append(pxText('NO DEBTS. ADD ONE BELOW', 1.4, { bold: true, cls: 'muted' }));
  } else if (!t.open) {
    el.next.append(spriteEl('coin', 2), pxText('ALL DEBTS DEFEATED. YOU WIN!', 1.4, { bold: true, cls: 'gold' }));
  } else if (next) {
    const info = dueInfo(next.due);
    const s = `NEXT: ${clip(next.name.toUpperCase(), 14)} · ${info.text}`;
    el.next.append(spriteEl('calendar', 2),
      pxText(s, fit(s, maxW() - 30, 1.4, 1), { bold: true, cls: 'due ' + info.cls }));
  }
}

export function renderDebts(animate = false) {
  if (!el.list) return;
  renderQuest(animate);
  const open = sortedOpen();
  const closed = sortedClosed();
  setPxText(el.listTitle, open.length ? `MONSTERS · ${open.length}` : 'MONSTERS', 2, true);

  el.list.textContent = '';
  el.list.classList.toggle('stagger', animate);
  if (!open.length) {
    el.list.append(h('div', { class: 'empty' },
      spriteEl('coin', 4, { cls: 'empty-coin' }),
      pxText(store.debts().length ? 'NO MONSTERS LEFT!' : 'NO DEBTS', 2, { bold: true, cls: 'muted' })));
  }
  open.forEach((d, i) => el.list.append(bossCard(d, i)));

  el.doneTitle.textContent = '';
  el.done.textContent = '';
  el.done.classList.toggle('stagger', animate);
  if (closed.length) {
    el.doneTitle.append(pxText(`DEFEATED · ${closed.length}`, 2, { bold: true, cls: 'muted' }));
    closed.forEach((d, i) => el.done.append(bossCard(d, open.length + i)));
  }
}

function bossCard(d, index) {
  const left = store.debtLeft(d);
  const paid = store.debtPaid(d);
  const closed = left === 0;
  const big = d.total >= BIG;
  const cardW = (el.list.clientWidth || 340);
  const infoW = cardW - 100;

  const mon = closed ? spriteEl('grave', 3, { cls: 'mon' }) : monsterEl(d.name, big, 3, 'mon');
  const nameStr = clip(d.name.toUpperCase(), 18);
  const leftStr = money(left);
  const ofStr = closed ? `PAID ${money(d.total)}` : `OF ${money(d.total)}`;

  const hpFill = h('span', { class: 'hp-fill' + (left / d.total <= 0.25 ? ' low' : '') });
  hpFill.style.width = (left / d.total) * 100 + '%';
  const leftEl = pxText(leftStr, fit(leftStr, infoW, 2.5), { bold: true, cls: 'boss-left' });

  const main = h('button', { class: 'boss-main', 'aria-expanded': 'false' },
    h('span', { class: 'boss-mon' + (big ? ' big' : '') }, mon),
    h('span', { class: 'boss-info' },
      h('span', { class: 'boss-name' },
        pxText(nameStr, fit(nameStr, infoW - (big && !closed ? 50 : 0), 2), { bold: true }),
        big && !closed ? pxText('BOSS', 1.4, { bold: true, cls: 'boss-tag' }) : null),
      h('span', { class: 'hp' }, pxText('HP', 1.4, { bold: true, cls: 'hp-label' }), h('span', { class: 'hp-bar' }, hpFill)),
      h('span', { class: 'boss-nums' }, leftEl, pxText(ofStr, fit(ofStr, infoW, 1.4, 1), { bold: true, cls: 'muted' }))));

  const card = h('div', { class: 'boss pbox' + (closed ? ' closed' : ''), dataset: { id: d.id }, style: { '--i': Math.min(index, 14) } }, main);
  card._hp = hpFill;
  card._left = leftEl;
  card._mon = mon;

  if (!closed) {
    const info = dueInfo(d.due);
    const hit = h('button', { class: 'pbtn gold small hit-btn' }, spriteEl('sword', 2), pxText('HIT', 2, { bold: true }));
    hit.addEventListener('click', () => openPay(d.id));
    card.append(h('div', { class: 'boss-foot' },
      h('span', { class: 'due-chip ' + info.cls }, pxText(info.text, fit(info.text, cardW - 140, 1.4, 1), { bold: true })),
      hit));
  }

  // details: note, payments, edit / delete
  const more = h('div', { class: 'row-more' }, h('div', { class: 'row-more-in boss-more' }, detailBody(d, paid)));
  card.append(more);
  main.addEventListener('click', () => {
    const isOpen = !card.classList.contains('open');
    el.view.querySelectorAll('.boss.open').forEach(c => {
      c.classList.remove('open');
      c.firstChild.setAttribute('aria-expanded', 'false');
    });
    card.classList.toggle('open', isOpen);
    main.setAttribute('aria-expanded', String(isOpen));
    st.open = isOpen ? d.id : null;
    if (isOpen && !closed) replay(mon, 'boing');
  });
  if (st.open === d.id) {
    card.classList.add('open');
    main.setAttribute('aria-expanded', 'true');
  }
  return card;
}

function detailBody(d, paid) {
  const box = h('div', { class: 'boss-detail' });
  if (d.note) box.append(pxText(clip(d.note.toUpperCase(), 34), 1.4, { bold: true, cls: 'note' }));
  box.append(h('div', { class: 'detail-line' },
    pxText('HITS', 1.4, { bold: true, cls: 'muted' }),
    pxText(`${d.payments.length} · ${money(paid)}`, 1.4, { bold: true, cls: 'inc' })));
  const pays = [...d.payments].sort((a, b) => b.ts - a.ts);
  if (!pays.length) box.append(pxText('NO HITS YET. TAP HIT TO PAY', 1.4, { bold: true, cls: 'muted' }));
  for (const p of pays.slice(0, 20)) {
    const undo = h('button', { class: 'icon-btn pay-undo', 'aria-label': 'Undo payment' }, spriteEl('close', 1.4));
    undo.addEventListener('click', e => { e.stopPropagation(); undoPay(d, p); });
    box.append(h('div', { class: 'pay-row' },
      pxText(`${T.fmtDate(p.ts)} · ${T.fmtTime(p.ts)}`, 1.4, { cls: 'muted' }),
      pxText('-' + money(p.amount), 1.4, { bold: true, cls: 'gold' }),
      undo));
  }
  const edit = h('button', { class: 'pbtn dark small' }, pxText('EDIT', 2, { bold: true }));
  const del = h('button', { class: 'pbtn red small' }, spriteEl('trash', 2), pxText('DELETE', 2, { bold: true }));
  edit.addEventListener('click', e => { e.stopPropagation(); openDebtForm(d); });
  del.addEventListener('click', e => { e.stopPropagation(); deleteDebt(d); });
  box.append(h('div', { class: 'detail-btns' }, edit, del));
  return box;
}

// ------------------------------------------------------------
// pay (= hit the monster)
// ------------------------------------------------------------

function openPay(id) {
  const d = store.debtById(id);
  if (!d) return;
  const left = store.debtLeft(d);
  let digits = '';
  let fromBalance = store.pref('debtFromBalance', true);

  const amtText = pxText('0 ֏', 5, { bold: true, cls: 'amt-text zero' });
  const amtBox = h('div', { class: 'amt-box pbox hit' },
    pxText('HIT FOR', 1.4, { bold: true, cls: 'amt-label muted' }), amtText, h('span', { class: 'amt-cursor' }));

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'DEL'];
  const pad = h('div', { class: 'keypad' });
  for (const k of keys) {
    const b = h('button', { class: 'key pbtn ' + (k === 'DEL' ? 'violet' : 'dark') }, pxText(k, k === 'DEL' ? 2 : 3, { bold: true }));
    b.addEventListener('click', () => press(k, b));
    pad.append(b);
  }

  const allStr = `ALL: ${money(left)}`;
  const allBtn = h('button', { class: 'chip pbox all-chip' }, pxText(allStr, 1.4, { bold: true }));
  allBtn.addEventListener('click', () => { digits = String(left); replay(allBtn, 'boing'); update(); });
  const halfBtn = left >= 2 ? h('button', { class: 'chip pbox' }, pxText('HALF', 1.4, { bold: true })) : null;
  if (halfBtn) halfBtn.addEventListener('click', () => { digits = String(Math.ceil(left / 2)); replay(halfBtn, 'boing'); update(); });

  const box = h('span', { class: 'checkbox' + (fromBalance ? ' on' : '') });
  const toggle = h('button', { class: 'toggle-row pbox', role: 'switch', 'aria-checked': String(fromBalance) },
    box, h('span', { class: 'toggle-text' },
      pxText('TAKE FROM BALANCE', 1.4, { bold: true }),
      pxText('ADDS A "DEBTS" EXPENSE', 1.4, { cls: 'muted' })));
  toggle.addEventListener('click', () => {
    fromBalance = !fromBalance;
    store.setPref('debtFromBalance', fromBalance);
    box.classList.toggle('on', fromBalance);
    toggle.setAttribute('aria-checked', String(fromBalance));
    replay(box, 'boing');
  });

  const goLabel = pxText('HIT!', 3, { bold: true });
  const go = h('button', { class: 'pbtn big wide gold add-btn' }, spriteEl('sword', 2.5), goLabel);

  const head = h('div', { class: 'pay-head' },
    h('span', { class: 'boss-mon' + (d.total >= BIG ? ' big' : '') }, monsterEl(d.name, d.total >= BIG, 3, 'mon idle')),
    h('span', { class: 'pay-head-text' },
      pxText(clip(d.name.toUpperCase(), 16), 2, { bold: true }),
      pxText(`HP ${money(left)}`, 1.4, { bold: true, cls: 'exp' })));

  const body = h('div', { class: 'add-body' },
    head, amtBox,
    h('div', { class: 'quick-row' }, allBtn, halfBtn),
    pad, toggle, go);
  const sheet = openSheet({ title: 'ATTACK!', body, cls: 'add-sheet pay-sheet' });

  function update() {
    const str = (digits ? T.fmtNum(Number(digits)) : '0') + ' ֏';
    setPxText(amtText, str, fit(str, (amtBox.clientWidth || 300) - 40, 5, 2), true);
    amtText.classList.toggle('zero', !digits);
    replay(amtText, 'bump');
    const finish = digits && Number(digits) === left;
    const g = finish ? 'FINISH HIM!' : 'HIT!';
    setPxText(goLabel, g, fit(g, (go.clientWidth || 260) - 70, 3, 2), true);
    go.classList.toggle('dim', !digits);
  }

  function press(k, btn) {
    if (k === 'DEL') {
      if (!digits) { replay(amtBox, 'shake'); return; }
      digits = digits.slice(0, -1);
    } else {
      if (!digits && (k === '0' || k === '000')) { replay(amtBox, 'shake'); return; }
      const next = digits + k;
      if (Number(next) > left) {
        replay(amtBox, 'shake');
        toast(`ONLY ${money(left)} LEFT`, 'bad');
        return;
      }
      digits = next;
    }
    replay(btn, 'boing');
    update();
  }

  go.addEventListener('click', () => {
    if (!digits) { replay(amtBox, 'shake'); toast('ENTER AN AMOUNT', 'bad'); return; }
    st.busy = true;
    const res = store.payDebt(id, Number(digits), { fromBalance });
    if (res.error) {
      st.busy = false;
      toast(res.error === 'SAVE' ? 'COULD NOT SAVE' : res.error === 'TOO_MUCH' ? `ONLY ${money(res.left)} LEFT` : 'SOMETHING WENT WRONG', 'bad');
      return;
    }
    sheet.close();
    playHit(id, res);
  });

  update();
  amtText.classList.remove('bump');
}

function playHit(id, res) {
  const card = el.view.querySelector(`.boss[data-id="${id}"]`);
  const finish = () => { st.busy = false; renderDebts(res.closed); };
  if (!card) { finish(); return; }
  card.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const d = res.debt;
  const left = store.debtLeft(d);
  const before = left + res.payment.amount;

  setTimeout(() => {
    const r = card._mon.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    replay(card._mon, 'hurt');
    replay(card, 'shake');
    hitFx(x, y, '-' + money(res.payment.amount));
    card._hp.style.width = (left / d.total) * 100 + '%';
    card._hp.classList.toggle('low', left / d.total <= 0.25);
    const infoW = (el.list.clientWidth || 340) - 100;
    tweenNumber(card._left, before, left, { dur: 900, format: v => money(v), scaleFor: s => fit(s, infoW, 2.5) });
    renderQuest(true);

    if (!res.closed) {
      setTimeout(finish, 1000);
      return;
    }
    setTimeout(() => {
      const r2 = card._mon.getBoundingClientRect();
      card._mon.classList.add('dying');
      defeatFx(r2.left + r2.width / 2, r2.top + r2.height / 2);
    }, 900);
    setTimeout(() => {
      card.classList.add('removing');
      setTimeout(() => {
        finish();
        if (store.debtTotals().open === 0) setTimeout(victoryFx, 250);
        else toast(`${store.debtTotals().open} MONSTERS TO GO`, 'good');
      }, 300);
    }, 2000);
  }, 380);
}

async function undoPay(d, p) {
  const ok = await confirmDialog({
    title: 'UNDO HIT?',
    lines: [pxText(clip(d.name.toUpperCase(), 18), 2, { bold: true }),
      pxText('+' + money(p.amount) + ' HP', 2, { bold: true, cls: 'exp' }),
      p.txId ? pxText('THE EXPENSE IS REMOVED TOO', 1.4, { bold: true, cls: 'muted' }) : null].filter(Boolean),
    ok: 'UNDO', danger: true,
  });
  if (!ok) return;
  if (!store.undoPayment(d.id, p.id)) toast('COULD NOT UNDO', 'bad');
}

// ------------------------------------------------------------
// new / edit / delete
// ------------------------------------------------------------

function openDebtForm(d) {
  const isNew = !d;
  const field = (label, input) => h('label', { class: 'range-field' }, pxText(label, 1.4, { bold: true, cls: 'muted' }), input);
  const name = h('input', {
    class: 'pinput', type: 'text', maxlength: String(store.MAX_NAME), placeholder: 'Who / which bank',
    autocomplete: 'off', autocorrect: 'off', autocapitalize: 'words', spellcheck: 'false', value: d ? d.name : '',
  });
  const total = h('input', {
    class: 'pinput', type: 'text', inputmode: 'numeric', placeholder: 'Amount ֏', value: d ? String(d.total) : '',
  });
  total.addEventListener('input', () => {
    const clean = total.value.replace(/\D/g, '').slice(0, 12).replace(/^0+(?=\d)/, '');
    if (total.value !== clean) total.value = clean;
  });
  const due = h('input', { class: 'pinput date', type: 'date', value: d ? d.due : '' });
  const note = h('input', {
    class: 'pinput', type: 'text', maxlength: '60', placeholder: 'Note (optional)',
    autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', value: d ? d.note : '',
  });
  const save = h('button', { class: 'pbtn wide big gold', type: 'submit' }, pxText(isNew ? 'ADD MONSTER' : 'SAVE', 2.5, { bold: true }));
  const form = h('form', { class: 'newcat debt-form', autocomplete: 'off' },
    field('NAME', name), field('TOTAL DEBT (֏)', total), field('PAY BY (OPTIONAL)', due), field('NOTE', note),
    d && d.payments.length ? pxText(`ALREADY PAID ${money(store.debtPaid(d))}`, 1.4, { bold: true, cls: 'inc' }) : null,
    save);
  const sheet = openSheet({ title: isNew ? 'NEW DEBT' : 'EDIT DEBT', body: form, cls: 'newcat-sheet' });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const fields = { name: name.value, total: total.value, due: due.value, note: note.value };
    const res = isNew ? store.addDebt(fields) : store.updateDebt(d.id, fields);
    if (res.error) {
      const bad = { EMPTY: name, LONG: name, AMOUNT: total, BELOW_PAID: total }[res.error];
      if (bad) replay(bad, 'shake');
      toast({
        EMPTY: 'TYPE A NAME', LONG: 'NAME TOO LONG', AMOUNT: 'ENTER THE AMOUNT',
        BELOW_PAID: 'LESS THAN ALREADY PAID', SAVE: 'COULD NOT SAVE',
      }[res.error] || 'ERROR', 'bad');
      return;
    }
    const r = save.getBoundingClientRect();
    sparkleAt(r.left + r.width / 2, r.top);
    document.activeElement?.blur();
    setTimeout(() => sheet.close(), 180);
    toast(isNew ? 'A NEW MONSTER APPEARS!' : 'SAVED', 'good');
  });
  if (isNew) name.focus();
}

async function deleteDebt(d) {
  const lines = [pxText(clip(d.name.toUpperCase(), 18), 2, { bold: true })];
  if (d.payments.some(p => p.txId)) lines.push(pxText('ITS EXPENSES STAY IN HISTORY', 1.4, { bold: true, cls: 'muted' }));
  const ok = await confirmDialog({ title: 'DELETE DEBT?', lines, ok: 'DELETE', danger: true });
  if (!ok) return;
  const card = el.view.querySelector(`.boss[data-id="${d.id}"]`);
  if (card) {
    const r = card.getBoundingClientRect();
    poofAt(r.left + r.width / 2, r.top + r.height / 2);
    card.classList.add('removing');
  }
  setTimeout(() => {
    if (!store.removeDebt(d.id)) toast('COULD NOT DELETE', 'bad');
  }, 260);
}
