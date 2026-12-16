// Hand-drawn pixel sprites. Each letter is a palette colour; '.' is transparent.

export const PAL = {
  k: '#1b1026', // outline
  W: '#ffffff',
  S: '#c9c2e0', // light grey
  D: '#6d6390', // dark grey
  y: '#fff1a8', // gold highlight
  g: '#f5c542', // gold
  G: '#c4862b', // gold shade
  l: '#d9965b', // wood light
  w: '#a4603c', // wood
  b: '#6e3a2a', // wood dark
  d: '#2b1530', // chest inside
  r: '#ff5d73', // red
  R: '#b8324a', // red shade
  e: '#5ee27a', // green
  E: '#2f9e4f', // green shade
  u: '#6cb6ff', // blue
  U: '#3b6fd1', // blue shade
  p: '#f3e6c4', // paper
  P: '#c9b384', // paper shade
  v: '#8c6cff', // violet
  V: '#5a3fc4', // violet shade
  o: '#ff9f43', // orange
};

const LID_CLOSED = [
  '.....................',
  '.....................',
  '..kkkkkkkkkkkkkkkkk..',
  '.kgylllllllllllllygk.',
  'kgGwwwwwwwwwwwwwwwGgk',
  'kgGwwwwwwwwwwwwwwwGgk',
  'kgGbbbbbbbbbbbbbbbGgk',
];
const LID_OPEN = [
  '..kkkkkkkkkkkkkkkkk..',
  '.kbbbbbbbbbbbbbbbbbk.',
  'kbdddddddddddddddddbk',
  'kbdddddddddddddddddbk',
  'kbdddddddddddddddddbk',
  'kbdddddddddddddddddbk',
  'kygygygygygygygygygyk',
];
const BODY = [
  'kkkkkkkkkkkkkkkkkkkkk',
  'kgglllllkkkkklllllggk',
  'kgGwwwwwkyygkwwwwwGgk',
  'kgGwwwwwkgkGkwwwwwGgk',
  'kgGbbbbbkGGGkbbbbbGgk',
  'kgGlllllkkkkklllllGgk',
  'kgGwwwwwwwwwwwwwwwGgk',
  'kgGwwwwwwwwwwwwwwwGgk',
  'kGGbbbbbbbbbbbbbbbGGk',
  'kkkkkkkkkkkkkkkkkkkkk',
];

export const SPRITES = {
  chestClosed: [...LID_CLOSED, ...BODY],
  chestOpen: [...LID_OPEN, ...BODY],

  coin: [
    '..kkkk..',
    '.kyygGk.',
    'kyygggGk',
    'kygyGgGk',
    'kygyGgGk',
    'kgggggGk',
    '.kGGGGk.',
    '..kkkk..',
  ],
  coin2: [
    '...kk...',
    '..kyGk..',
    '..kygk..',
    '..kygk..',
    '..kygk..',
    '..kggk..',
    '..kGGk..',
    '...kk...',
  ],
  coin3: [
    '...kk...',
    '...yG...',
    '...gG...',
    '...gG...',
    '...gG...',
    '...gG...',
    '...GG...',
    '...kk...',
  ],
  wingUp: [
    '...kk',
    '..kWk',
    '.kWWk',
    'kWSk.',
  ],
  wingDown: [
    'kWSk.',
    '.kWWk',
    '..kWk',
    '...kk',
  ],
  spark1: [
    '.....',
    '..y..',
    '.yWy.',
    '..y..',
    '.....',
  ],
  spark2: [
    '..y..',
    '..y..',
    'yyWyy',
    '..y..',
    '..y..',
  ],
  poof1: [
    '........',
    '..SS....',
    '.SWWS.S.',
    '.SWWWSW.',
    '..SWWWS.',
    '...SSS..',
    '........',
    '........',
  ],
  poof2: [
    '.S....S.',
    'S.S..S.S',
    '..S.....',
    '........',
    '.....S..',
    'S......S',
    '.S..S...',
    '........',
  ],

  // ---- tab bar icons (12x12) ----
  home: [
    '.....kk.....',
    '....krrk....',
    '...krrrrk...',
    '..krrrrrrk..',
    '.krrrrrrrrk.',
    'kkkkkkkkkkkk',
    '.kppppppppk.',
    '.kpyypkkppk.',
    '.kpyypbbppk.',
    '.kppppbbppk.',
    '.kppppbbppk.',
    '.kkkkkkkkkk.',
  ],
  ledger: [
    '..kkkkkkkk..',
    '.kppppppppk.',
    '.kpkkkkkppk.',
    '.kppppppppk.',
    '.kpkkkkkkpk.',
    '.kppppppppk.',
    '.kpkkkkpppk.',
    '.kppppppppk.',
    '.kpkkkkkppk.',
    '.kppppppppk.',
    '.kPPPPPPPPk.',
    '..kkkkkkkk..',
  ],
  tiles: [
    'kkkkk..kkkkk',
    'krrRk..keeEk',
    'krrRk..keeEk',
    'kRRRk..kEEEk',
    'kkkkk..kkkkk',
    '............',
    '............',
    'kkkkk..kkkkk',
    'kuuUk..kggGk',
    'kuuUk..kggGk',
    'kUUUk..kGGGk',
    'kkkkk..kkkkk',
  ],

  // ---- small UI icons ----
  arrowUp: [
    '...k...',
    '..kek..',
    '.keeek.',
    'keeeeek',
    'kkeeekk',
    '.keeEk.',
    '.keeEk.',
    '.kkkkk.',
  ],
  arrowDown: [
    '.kkkkk.',
    '.krrRk.',
    '.krrRk.',
    'kkrrRkk',
    'krrrrRk',
    '.krrRk.',
    '..kRk..',
    '...k...',
  ],
  search: [
    '..kkkk...',
    '.kuuuuk..',
    'kuWuuuuk.',
    'kuWuuuuk.',
    'kuuuuuuk.',
    '.kuuuuk..',
    '..kkkkk..',
    '.....kGk.',
    '......kGk',
  ],
  funnel: [
    'kkkkkkkkk',
    'kWvvvvvVk',
    '.kvvvvVk.',
    '..kvvVk..',
    '...kvk...',
    '...kvk...',
    '...kvk...',
    '...kVk...',
    '...kkk...',
  ],
  bars: [
    'kkkkkkkkk',
    'kWWWWWWWk',
    'kkkkkkkkk',
    '.........',
    'kkkkkkk..',
    'kSSSSSk..',
    'kkkkkkk..',
    '.........',
    'kkkkk....',
    'kDDDk....',
    'kkkkk....',
  ],
  trash: [
    '...kkk...',
    'kkkkkkkkk',
    'kWSSSSSDk',
    'kkkkkkkkk',
    '.kSkSkDk.',
    '.kSkSkDk.',
    '.kSkSkDk.',
    '.kSkSkDk.',
    '.kkkkkkk.',
  ],
  close: [
    'kk...kk',
    'kWk.kWk',
    '.kWkWk.',
    '..kWk..',
    '.kWkWk.',
    'kWk.kWk',
    'kk...kk',
  ],
  calendar: [
    '.k.....k.',
    'kkkkkkkkk',
    'krrrrrrrk',
    'kkkkkkkkk',
    'kpppppppk',
    'kpkpkpkpk',
    'kpppppppk',
    'kpkpkpkpk',
    'kpppppppk',
    'kkkkkkkkk',
  ],

  // ---- debts: monsters to beat (a = main, A = shade, h = highlight, tinted per debt) ----
  slime: [
    '.....kkkk.....',
    '...kkhhaaakk..',
    '..khhaaaaaaAk.',
    '.khaaaaaaaaaAk',
    '.khaWWkaaWWkAk',
    '.khaWWkaaWWkAk',
    'khaaaaaaaaaaAk',
    'khaaakkkkaaaAk',
    'kaaaaaaaaaaaAk',
    'kAaaaaaaaaaAAk',
    '.kAAAAAAAAAAk.',
    '..kkkkkkkkkk..',
  ],
  beast: [
    '.kk..........kk.',
    '.kWk........kWk.',
    '.kWSk.kkkk.kSWk.',
    '..kSkkhhhhkkSk..',
    '..kkhaaaaaaAkk..',
    '.khaaaaaaaaaaAk.',
    '.khyykaaaakyyAk.',
    '.khyykaaaakyyAk.',
    'khaaaaaaaaaaaaAk',
    'khaakWkWkWkWaaAk',
    'khaakkkkkkkkaaAk',
    'kaaaaaaaaaaaaaAk',
    'kAaaaaaaaaaaaAAk',
    '.kAAAAAAAAAAAAk.',
    '..kkkkkkkkkkkk..',
  ],
  grave: [
    '...kkkkkk...',
    '..kSSSSSSk..',
    '.kSWSSSSSDk.',
    '.kSSSkkSSDk.',
    '.kSSkkkkSDk.',
    '.kSSSkkSSDk.',
    '.kSSSkkSSDk.',
    '.kSSSSSSSDk.',
    '.kSSSSSSSDk.',
    'eekkkkkkkkee',
    'EeeEeeEeeEee',
  ],
  sword: [
    '.........kkk',
    '........kWSk',
    '.......kWSk.',
    '......kWSk..',
    '.....kWSk...',
    '.kk.kWSk....',
    '.kgkWSk.....',
    '..kgSk......',
    '..kGgk......',
    '.kgkkGk.....',
    'kgk..kk.....',
    'kk..........',
  ],

  // ---- sound on / off ----
  speaker: [
    '....kk.....',
    '...kWk...y.',
    'kkkWSk.y..y',
    'kWWWSk..y.y',
    'kWWWSk..y.y',
    'kWWWSk..y.y',
    'kkkWSk.y..y',
    '...kWk...y.',
    '....kk.....',
  ],
  muted: [
    '....kk.....',
    '...kWk.....',
    'kkkWSk.....',
    'kWWWSk.r..r',
    'kWWWSk..rr.',
    'kWWWSk..rr.',
    'kkkWSk.r..r',
    '...kWk.....',
    '....kk.....',
  ],

  // Default category icon: a "?" block tinted per category (a = main, A = shade, h = highlight)
  mystery: [
    '.kkkkkkkkkk.',
    'khhhhhhhhhak',
    'khaaaaaaaaAk',
    'khaaWWWWaaAk',
    'khaWWaaWWaAk',
    'khaaaaaWWaAk',
    'khaaaaWWaaAk',
    'khaaaWWaaaAk',
    'khaaaaaaaaAk',
    'khaaaWWaaaAk',
    'kaAAAAAAAAAk',
    '.kkkkkkkkkk.',
  ],
};

// Category icons drawn later go here, keyed by lower-case category name.
// e.g. CATEGORY_SPRITES['food'] = 'food'  (value = key into SPRITES)
export const CATEGORY_SPRITES = { debts: 'sword' };

const unitCache = new Map();

/** Sprite drawn at 1 canvas pixel per art pixel (for scaled drawImage with smoothing off). */
export function spriteCanvas(name, pal) {
  const key = name + (pal ? JSON.stringify(pal) : '');
  let c = unitCache.get(key);
  if (c) return c;
  c = renderSprite(name, 1, pal);
  unitCache.set(key, c);
  return c;
}

function renderSprite(name, unit, pal) {
  const rows = SPRITES[name];
  if (!rows) throw new Error('Unknown sprite ' + name);
  const w = Math.max(...rows.map(r => r.length));
  const h = rows.length;
  const c = document.createElement('canvas');
  c.width = w * unit;
  c.height = h * unit;
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const col = (pal && pal[ch]) || PAL[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * unit, y * unit, unit, unit);
    }
  }
  return c;
}

/** A <canvas> element showing a sprite at `scale` CSS px per art pixel, sharp on any screen. */
export function spriteEl(name, scale = 3, opts = {}) {
  const dpr = window.devicePixelRatio || 1;
  const unit = Math.max(1, Math.round(scale * dpr));
  const c = renderSprite(name, unit, opts.pal);
  c.className = 'sprite' + (opts.cls ? ' ' + opts.cls : '');
  c.style.width = (c.width / dpr) + 'px';
  c.style.height = (c.height / dpr) + 'px';
  c.setAttribute('aria-hidden', 'true');
  return c;
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Palette for the default "?" block, tinted by the category name so tiles look distinct. */
export function categoryPalette(name) {
  const hue = hashStr(String(name).trim().toLowerCase()) % 360;
  return {
    a: `hsl(${hue} 70% 58%)`,
    A: `hsl(${hue} 62% 38%)`,
    h: `hsl(${hue} 90% 78%)`,
  };
}

/** A debt's monster: a horned beast for big debts, a slime for the rest, coloured by name. */
export function monsterEl(name, big, scale = 3, cls = '') {
  return spriteEl(big ? 'beast' : 'slime', scale, { pal: categoryPalette(name), cls });
}

export function categoryIcon(name, scale = 3, cls = '') {
  const key = String(name).trim().toLowerCase();
  const sprite = CATEGORY_SPRITES[key];
  if (sprite && SPRITES[sprite]) return spriteEl(sprite, scale, { cls });
  return spriteEl('mystery', scale, { pal: categoryPalette(key), cls });
}
