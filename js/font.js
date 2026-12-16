// Hand-drawn 5x7 pixel font, rendered as crisp SVG masks so text takes its colour from CSS.
// Strings with characters the font doesn't cover (e.g. Armenian or Cyrillic names) fall back
// to the system monospace font, so every name you type still shows up.

const G = {
  'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
  'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
  'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  'I': ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  'J': ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
  'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  'N': ['#...#', '##..#', '##..#', '#.#.#', '#..##', '#..##', '#...#'],
  'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
  'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
  'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
  'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
  'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
  '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
  '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  '6': ['.###.', '#...#', '#....', '####.', '#...#', '#...#', '.###.'],
  '7': ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
  '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  '9': ['.###.', '#...#', '#...#', '.####', '....#', '#...#', '.###.'],
  ' ': ['...', '...', '...', '...', '...', '...', '...'],
  '.': ['.', '.', '.', '.', '.', '.', '#'],
  ',': ['..', '..', '..', '..', '..', '.#', '#.'],
  ':': ['.', '#', '.', '.', '.', '#', '.'],
  ';': ['..', '.#', '..', '..', '..', '.#', '#.'],
  '!': ['#', '#', '#', '#', '#', '.', '#'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  '-': ['...', '...', '...', '###', '...', '...', '...'],
  '–': ['....', '....', '....', '####', '....', '....', '....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
  '=': ['....', '....', '####', '....', '####', '....', '....'],
  '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
  "'": ['#', '#', '.', '.', '.', '.', '.'],
  '"': ['#.#', '#.#', '...', '...', '...', '...', '...'],
  '(': ['.#', '#.', '#.', '#.', '#.', '#.', '.#'],
  ')': ['#.', '.#', '.#', '.#', '.#', '.#', '#.'],
  '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
  '&': ['.##..', '#..#.', '#.#..', '.#...', '#.#.#', '#..#.', '.##.#'],
  '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  '#': ['.#.#.', '.#.#.', '#####', '.#.#.', '#####', '.#.#.', '.#.#.'],
  '_': ['.....', '.....', '.....', '.....', '.....', '.....', '#####'],
  '<': ['...#', '..#.', '.#..', '#...', '.#..', '..#.', '...#'],
  '>': ['#...', '.#..', '..#.', '...#', '..#.', '.#..', '#...'],
  '$': ['..#..', '.####', '#.#..', '.###.', '..#.#', '####.', '..#..'],
  '@': ['.###.', '#...#', '#.###', '#.#.#', '#.###', '#....', '.###.'],
  '·': ['.', '.', '.', '#', '.', '.', '.'],
  '…': ['.....', '.....', '.....', '.....', '.....', '.....', '#.#.#'],
  '×': ['.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'],
  '◀': ['...#', '..##', '.###', '####', '.###', '..##', '...#'],
  '▶': ['#...', '##..', '###.', '####', '###.', '##..', '#...'],
  '▲': ['.......', '...#...', '..###..', '.#####.', '#######', '.......', '.......'],
  '▼': ['.......', '.......', '#######', '.#####.', '..###..', '...#...', '.......'],
  // Armenian dram sign, drawn as an arch with two bars
  '֏': ['..###..', '.#...#.', '.#...#.', '#######', '.#...#.', '#######', '.#...#.'],
};

export const GLYPH_H = 7;
const SPACING = 1;
// glyphs that stay thin in bold text (the dram sign turns into a blob when thickened)
const NO_BOLD = new Set(['֏']);

function glyph(ch) {
  return G[ch] || G[ch.toUpperCase()] || null;
}

function boldRows(rows) {
  return rows.map(r => {
    let out = '';
    for (let x = 0; x <= r.length; x++) {
      out += (r[x] === '#' || r[x - 1] === '#') ? '#' : '.';
    }
    return out;
  });
}

export function canRender(str) {
  for (const ch of String(str)) if (!glyph(ch)) return false;
  return true;
}

/** Width of a string in font pixels. */
export function measure(str, bold = false) {
  let w = 0, n = 0;
  for (const ch of String(str)) {
    const g = glyph(ch);
    if (!g) continue;
    w += g[0].length + (bold && !NO_BOLD.has(ch) ? 1 : 0);
    n++;
  }
  return Math.max(0, w + (n - 1) * SPACING);
}

const maskCache = new Map();

function buildMask(str, bold) {
  const key = (bold ? 'b|' : 'n|') + str;
  const hit = maskCache.get(key);
  if (hit) return hit;
  let x = 0, d = '';
  let first = true;
  for (const ch of str) {
    let rows = glyph(ch);
    if (!rows) continue;
    if (bold && !NO_BOLD.has(ch)) rows = boldRows(rows);
    if (!first) x += SPACING;
    first = false;
    for (let y = 0; y < GLYPH_H; y++) {
      const row = rows[y];
      let run = -1;
      for (let i = 0; i <= row.length; i++) {
        const on = row[i] === '#';
        if (on && run < 0) run = i;
        if (!on && run >= 0) {
          d += `M${x + run} ${y}h${i - run}v1h-${i - run}z`;
          run = -1;
        }
      }
    }
    x += rows[0].length;
  }
  const w = Math.max(1, x);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${GLYPH_H}" viewBox="0 0 ${w} ${GLYPH_H}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
  const res = { w: x, url: `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")` };
  if (maskCache.size > 4000) maskCache.clear();
  maskCache.set(key, res);
  return res;
}

/** Snap a scale so one font pixel lands on whole device pixels (keeps edges razor sharp). */
export function snapScale(scale) {
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.round(scale * dpr)) / dpr;
}

/** Largest crisp scale (<= max) at which `str` fits into `maxPx` CSS pixels. */
export function fitScale(str, maxPx, max = 4, bold = false, min = 1) {
  const units = measure(str, bold);
  if (!units) return snapScale(max);
  const dpr = window.devicePixelRatio || 1;
  let s = Math.min(max, maxPx / units);
  s = Math.floor(s * dpr) / dpr;
  return Math.max(snapScale(min), s);
}

/** Shorten a string to at most n characters, ending with an ellipsis. */
export function clip(str, n) {
  const chars = Array.from(String(str));
  return chars.length > n ? chars.slice(0, Math.max(1, n - 1)).join('') + '…' : String(str);
}

/**
 * Create a pixel-text element. opts: { bold, cls }
 * Colour comes from CSS `color` (or a background gradient on `.px` for fancy fills).
 */
export function pxText(str, scale = 2, opts = {}) {
  const wrap = document.createElement('span');
  wrap.className = 'pxw' + (opts.cls ? ' ' + opts.cls : '');
  setPxText(wrap, str, scale, opts.bold);
  return wrap;
}

export function setPxText(wrap, str, scale = wrap._pxScale || 2, bold = wrap._pxBold || false) {
  str = String(str ?? '');
  if (wrap._pxStr === str && wrap._pxScale === scale && wrap._pxBold === bold) return wrap;
  wrap._pxStr = str;
  wrap._pxScale = scale;
  wrap._pxBold = bold;
  wrap.setAttribute('role', 'img');
  wrap.setAttribute('aria-label', str);
  const s = snapScale(scale);

  if (!canRender(str)) {
    wrap.classList.add('fb');
    wrap.textContent = str;
    wrap.style.fontSize = Math.round(s * GLYPH_H * 1.25) + 'px';
    wrap.style.lineHeight = (s * GLYPH_H + 2) + 'px';
    return wrap;
  }
  wrap.classList.remove('fb');
  wrap.style.fontSize = '';
  wrap.style.lineHeight = '';
  let inner = wrap.firstElementChild;
  if (!inner || !inner.classList || !inner.classList.contains('px')) {
    wrap.textContent = '';
    inner = document.createElement('span');
    inner.className = 'px';
    wrap.appendChild(inner);
  }
  const m = buildMask(str, bold);
  inner.style.width = (m.w * s) + 'px';
  inner.style.height = (GLYPH_H * s) + 'px';
  inner.style.webkitMaskImage = m.url;
  inner.style.maskImage = m.url;
  return wrap;
}
