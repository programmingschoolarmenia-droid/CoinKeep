// Periods (day / week / month) and number/date formatting.

export const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY',
  'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export const MON = MONTHS.map(m => m.slice(0, 3));
export const DOW = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Weeks start on Monday. */
export function startOfWeek(d) {
  const x = startOfDay(d);
  const dow = (x.getDay() + 6) % 7; // Monday = 0
  x.setDate(x.getDate() - dow);
  return x;
}

export function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** { from, to } as ms timestamps, `to` exclusive. */
export function periodRange(mode, anchor) {
  if (mode === 'day') {
    const s = startOfDay(anchor);
    return { from: s.getTime(), to: addDays(s, 1).getTime() };
  }
  if (mode === 'week') {
    const s = startOfWeek(anchor);
    return { from: s.getTime(), to: addDays(s, 7).getTime() };
  }
  const s = startOfMonth(anchor);
  return { from: s.getTime(), to: new Date(s.getFullYear(), s.getMonth() + 1, 1).getTime() };
}

export function shiftPeriod(mode, anchor, dir) {
  if (mode === 'day') return addDays(startOfDay(anchor), dir);
  if (mode === 'week') return addDays(startOfWeek(anchor), dir * 7);
  return new Date(anchor.getFullYear(), anchor.getMonth() + dir, 1);
}

export function isCurrentPeriod(mode, anchor) {
  const r = periodRange(mode, anchor);
  const now = Date.now();
  return now >= r.from && now < r.to;
}

export function periodLabel(mode, anchor) {
  if (mode === 'day') {
    const d = startOfDay(anchor);
    return `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
  }
  if (mode === 'week') {
    const s = startOfWeek(anchor);
    const e = addDays(s, 6);
    if (s.getMonth() === e.getMonth()) {
      return `${s.getDate()} - ${e.getDate()} ${MON[e.getMonth()]} ${e.getFullYear()}`;
    }
    if (s.getFullYear() === e.getFullYear()) {
      return `${s.getDate()} ${MON[s.getMonth()]} - ${e.getDate()} ${MON[e.getMonth()]} ${e.getFullYear()}`;
    }
    return `${s.getDate()} ${MON[s.getMonth()]} ${s.getFullYear()} - ${e.getDate()} ${MON[e.getMonth()]} ${e.getFullYear()}`;
  }
  return `${MONTHS[anchor.getMonth()]} ${anchor.getFullYear()}`;
}

export function fmtNum(n) {
  return Math.round(Math.abs(n)).toLocaleString('en-US');
}

export function fmtMoney(n) {
  return (n < 0 ? '-' : '') + fmtNum(n) + ' ֏';
}

export function fmtSigned(n, type) {
  return (type === 'income' ? '+' : '-') + fmtNum(n) + ' ֏';
}

export function fmtDate(ts) {
  const d = new Date(ts);
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDayHeader(ts) {
  const d = new Date(ts);
  const today = new Date();
  if (sameDay(d, today)) return 'TODAY';
  if (sameDay(d, addDays(today, -1))) return 'YESTERDAY';
  return `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtTime(ts) {
  const d = new Date(ts);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

export function dayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/** yyyy-mm-dd for <input type="date"> */
export function isoDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseIsoDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
