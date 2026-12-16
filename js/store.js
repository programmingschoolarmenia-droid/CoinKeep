// Data layer: categories + transactions, saved on the device (localStorage).

const KEY = 'coinkeep:data:v1';
export const MAX_AMOUNT = 999999999999;
export const MAX_NAME = 20;

const listeners = new Set();
let data = load();

function empty() {
  return { v: 1, categories: [], transactions: [] };
}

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
      });
    }
  }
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
  const idx = data.transactions.findIndex(t => t.id === id);
  if (idx < 0) return false;
  const [removed] = data.transactions.splice(idx, 1);
  if (!save()) {
    data.transactions.splice(idx, 0, removed);
    return false;
  }
  emit({ kind: 'tx', removed });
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
