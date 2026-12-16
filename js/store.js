// Data layer: categories, transactions and debts, saved on the device (localStorage).

const KEY = 'coinkeep:data:v1';
export const MAX_AMOUNT = 999999999999;
export const MAX_NAME = 20;

const listeners = new Set();
let data = load();

function empty() {
  return { v: 1, categories: [], transactions: [], debts: [], debtsSeeded: false };
}

// The debts the app starts with (added once; after that they live in saved data like the rest).
const SEED_DEBTS = [
  { name: 'Ineco', total: 504544, due: '2027-01-01', note: '' },
  { name: 'Fast Bank', total: 100000, due: '', note: '' },
  { name: 'Heraxos', total: 350000, due: '2026-12-21', note: 'Due date not sure (21?)' },
  { name: 'Amio Voski', total: 2200000, due: '2027-01-08', note: '' },
  { name: 'Amio Voski Tatenc', total: 1970000, due: '2027-01-08', note: '' },
];

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (e) {
    console.error('Storage unavailable', e);
    return empty();
  }
  if (!raw) return empty();
  try {
    return sanitize(JSON.parse(raw));
  } catch (e) {
    // Never silently throw data away: keep the unreadable copy aside.
    console.error('Saved data unreadable, keeping a backup', e);
    try { localStorage.setItem(KEY + ':broken:' + Date.now(), raw); } catch (_) { /* ignore */ }
    return empty();
  }
}

function sanitize(d) {
  const out = empty();
  if (!d || typeof d !== 'object') return out;
  if (Array.isArray(d.categories)) {
    for (const c of d.categories) {
      if (!c || typeof c.id !== 'string' || typeof c.name !== 'string') continue;
      if (c.type !== 'income' && c.type !== 'expense') continue;
      out.categories.push({ id: c.id, type: c.type, name: c.name, createdAt: Number(c.createdAt) || 0 });
    }
  }
  if (Array.isArray(d.transactions)) {
    for (const t of d.transactions) {
      if (!t || typeof t.id !== 'string') continue;
      if (t.type !== 'income' && t.type !== 'expense') continue;
      const amount = Math.round(Number(t.amount));
      const ts = Number(t.ts);
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(ts)) continue;
      out.transactions.push({
        id: t.id,
        type: t.type,
        amount,
        categoryId: typeof t.categoryId === 'string' ? t.categoryId : null,
        categoryName: typeof t.categoryName === 'string' ? t.categoryName : '?',
        ts,
        ...(typeof t.debtPay === 'string' ? { debtPay: t.debtPay } : {}),
      });
    }
  }
  if (Array.isArray(d.debts)) {
    for (const x of d.debts) {
      if (!x || typeof x.id !== 'string' || typeof x.name !== 'string') continue;
      const total = Math.round(Number(x.total));
      if (!Number.isFinite(total) || total <= 0) continue;
      const payments = [];
      if (Array.isArray(x.payments)) {
        for (const p of x.payments) {
          const amount = Math.round(Number(p && p.amount));
          const ts = Number(p && p.ts);
          if (!p || typeof p.id !== 'string' || !Number.isFinite(amount) || amount <= 0 || !Number.isFinite(ts)) continue;
          payments.push({ id: p.id, amount, ts, txId: typeof p.txId === 'string' ? p.txId : null });
        }
      }
      out.debts.push({
        id: x.id, name: x.name, total,
        due: typeof x.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.due) ? x.due : '',
        note: typeof x.note === 'string' ? x.note : '',
        createdAt: Number(x.createdAt) || 0,
        payments,
      });
    }
  }
  out.debtsSeeded = d.debtsSeeded === true;
  return out;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('Save failed', e);
    emit({ error: 'save' });
    return false;
  }
}

function emit(evt = {}) {
  for (const fn of listeners) {
    try { fn(evt); } catch (e) { console.error(e); }
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ---------- categories ----------

export function normName(name) {
  return String(name).trim().replace(/\s+/g, ' ');
}

export function categories(type) {
  return data.categories
    .filter(c => !type || c.type === type)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function categoryById(id) {
  return data.categories.find(c => c.id === id) || null;
}

export function addCategory(type, name) {
  name = normName(name);
  if (!name) return { error: 'EMPTY' };
  if (Array.from(name).length > MAX_NAME) return { error: 'LONG' };
  const lower = name.toLowerCase();
  if (data.categories.some(c => c.type === type && c.name.toLowerCase() === lower)) return { error: 'EXISTS' };
  const category = { id: uid(), type, name, createdAt: Date.now() };
  data.categories.push(category);
  if (!save()) {
    data.categories.pop();
    return { error: 'SAVE' };
  }
  emit({ kind: 'category' });
  return { category };
}

export function removeCategory(id) {
  const idx = data.categories.findIndex(c => c.id === id);
  if (idx < 0) return false;
  const [removed] = data.categories.splice(idx, 1);
  if (!save()) {
    data.categories.splice(idx, 0, removed);
    return false;
  }
  emit({ kind: 'category' });
  return true;
}

export function countForCategory(cat) {
  const lower = cat.name.toLowerCase();
  return data.transactions.filter(t => t.type === cat.type &&
    (t.categoryId === cat.id || txName(t).toLowerCase() === lower)).length;
}

// ---------- transactions ----------

export function transactions() {
  return data.transactions;
}

/** Name shown for a transaction: current category name, or the name it had when saved. */
export function txName(t) {
  const c = t.categoryId && categoryById(t.categoryId);
  return c ? c.name : t.categoryName;
}

export function addTransaction({ type, amount, categoryId }) {
  amount = Math.round(Number(amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return { error: 'AMOUNT' };
  const cat = categoryById(categoryId);
  if (!cat || cat.type !== type) return { error: 'CATEGORY' };
  const tx = { id: uid(), type, amount, categoryId: cat.id, categoryName: cat.name, ts: Date.now() };
  data.transactions.push(tx);
  if (!save()) {
    data.transactions.pop();
    return { error: 'SAVE' };
  }
  emit({ kind: 'tx', added: tx });
  return { tx };
}

export function deleteTransaction(id) {
  const before = snapshot();
  const idx = data.transactions.findIndex(t => t.id === id);
  if (idx < 0) return false;
  const [removed] = data.transactions.splice(idx, 1);
  // a debt payment taken from the balance goes away together with its expense
  if (removed.debtPay) {
    for (const d of data.debts) d.payments = d.payments.filter(p => p.id !== removed.debtPay);
  }
  if (!save()) {
    restore(before);
    return false;
  }
  emit({ kind: 'tx', removed });
  return true;
}

function snapshot() {
  return JSON.stringify(data);
}

function restore(snap) {
  data = sanitize(JSON.parse(snap));
}

// ---------- debts ----------

export const DEBT_CATEGORY = 'Debts';

export function debts() {
  return data.debts;
}

export function debtById(id) {
  return data.debts.find(d => d.id === id) || null;
}

export function debtPaid(d) {
  return d.payments.reduce((s, p) => s + p.amount, 0);
}

export function debtLeft(d) {
  return Math.max(0, d.total - debtPaid(d));
}

export function debtTotals() {
  let total = 0, paid = 0, open = 0, closed = 0;
  for (const d of data.debts) {
    total += d.total;
    paid += Math.min(d.total, debtPaid(d));
    if (debtLeft(d) > 0) open++; else closed++;
  }
  return { total, paid, left: total - paid, open, closed, count: data.debts.length };
}

function cleanDebtFields({ name, total, due, note }) {
  name = normName(name || '');
  if (!name) return { error: 'EMPTY' };
  if (Array.from(name).length > MAX_NAME) return { error: 'LONG' };
  total = Math.round(Number(total));
  if (!Number.isFinite(total) || total <= 0 || total > MAX_AMOUNT) return { error: 'AMOUNT' };
  due = typeof due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : '';
  note = String(note || '').trim().slice(0, 60);
  return { name, total, due, note };
}

export function addDebt(fields) {
  const f = cleanDebtFields(fields);
  if (f.error) return f;
  const debt = { id: uid(), ...f, createdAt: Date.now(), payments: [] };
  data.debts.push(debt);
  if (!save()) {
    data.debts.pop();
    return { error: 'SAVE' };
  }
  emit({ kind: 'debt' });
  return { debt };
}

export function updateDebt(id, fields) {
  const d = debtById(id);
  if (!d) return { error: 'MISSING' };
  const f = cleanDebtFields(fields);
  if (f.error) return f;
  if (f.total < debtPaid(d)) return { error: 'BELOW_PAID' };
  const before = snapshot();
  Object.assign(d, f);
  if (!save()) {
    restore(before);
    return { error: 'SAVE' };
  }
  emit({ kind: 'debt' });
  return { debt: d };
}

/** Removes the debt. Expenses already recorded for it stay in history as plain expenses. */
export function removeDebt(id) {
  const before = snapshot();
  const idx = data.debts.findIndex(d => d.id === id);
  if (idx < 0) return false;
  data.debts.splice(idx, 1);
  for (const t of data.transactions) if (t.debtPay && !data.debts.some(d => d.payments.some(p => p.id === t.debtPay))) delete t.debtPay;
  if (!save()) {
    restore(before);
    return false;
  }
  emit({ kind: 'debt' });
  return true;
}

function debtCategory() {
  const lower = DEBT_CATEGORY.toLowerCase();
  let c = data.categories.find(x => x.type === 'expense' && x.name.toLowerCase() === lower);
  if (!c) {
    c = { id: uid(), type: 'expense', name: DEBT_CATEGORY, createdAt: Date.now() };
    data.categories.push(c);
  }
  return c;
}

/** Pay part of a debt. fromBalance: also record it as an expense so the balance goes down. */
export function payDebt(id, amount, { fromBalance = true } = {}) {
  const d = debtById(id);
  if (!d) return { error: 'MISSING' };
  amount = Math.round(Number(amount));
  const left = debtLeft(d);
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'AMOUNT' };
  if (amount > left) return { error: 'TOO_MUCH', left };
  const before = snapshot();
  const ts = Date.now();
  const payment = { id: uid(), amount, ts, txId: null };
  if (fromBalance) {
    const cat = debtCategory();
    const tx = { id: uid(), type: 'expense', amount, categoryId: cat.id, categoryName: `${cat.name}`, ts, debtPay: payment.id };
    data.transactions.push(tx);
    payment.txId = tx.id;
  }
  d.payments.push(payment);
  if (!save()) {
    restore(before);
    return { error: 'SAVE' };
  }
  emit({ kind: 'debt', paid: payment });
  return { payment, debt: d, closed: debtLeft(d) === 0 };
}

/** Undo a payment (and the expense recorded with it). */
export function undoPayment(debtId, paymentId) {
  const d = debtById(debtId);
  if (!d) return false;
  const before = snapshot();
  const p = d.payments.find(x => x.id === paymentId);
  if (!p) return false;
  d.payments = d.payments.filter(x => x.id !== paymentId);
  data.transactions = data.transactions.filter(t => t.debtPay !== paymentId);
  if (!save()) {
    restore(before);
    return false;
  }
  emit({ kind: 'debt' });
  return true;
}

export function balance() {
  let b = 0;
  for (const t of data.transactions) b += t.type === 'income' ? t.amount : -t.amount;
  return b;
}

/** Totals for [from, to) in ms. */
export function totals(from, to) {
  let income = 0, expense = 0;
  for (const t of data.transactions) {
    if (t.ts < from || t.ts >= to) continue;
    if (t.type === 'income') income += t.amount; else expense += t.amount;
  }
  return { income, expense };
}

export function inRange(from, to) {
  return data.transactions.filter(t => t.ts >= from && t.ts < to).sort((a, b) => b.ts - a.ts);
}

// ---------- small UI preferences ----------

export function pref(name, fallback) {
  try {
    const v = localStorage.getItem('coinkeep:pref:' + name);
    return v == null ? fallback : JSON.parse(v);
  } catch (_) {
    return fallback;
  }
}

export function setPref(name, value) {
  try { localStorage.setItem('coinkeep:pref:' + name, JSON.stringify(value)); } catch (_) { /* ignore */ }
}

// first launch with debts: add the starting list once
if (!data.debtsSeeded) {
  const now = Date.now();
  SEED_DEBTS.forEach((d, i) => data.debts.push({ id: uid(), ...d, createdAt: now + i, payments: [] }));
  data.debtsSeeded = true;
  save();
}
