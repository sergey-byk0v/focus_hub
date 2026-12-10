const BASE_PALETTES = {
  dark: {
    '--bg': '#2a2a2a', '--text-on-accent': '#2a2a2a',
    '--surface': '#333', '--surface-alt': '#383838', '--surface-hover': '#4a4a4a',
    '--surface-card': '#363a3c', '--accent-soft': 'rgba(95,201,138,0.18)',
    '--glass-border': 'rgba(255,255,255,0.30)', '--glass-sheen': 'rgba(255,255,255,0.26)',
    '--glass-fill-a': 'rgba(255,255,255,0.11)', '--glass-fill-b': 'rgba(255,255,255,0.035)', '--glass-fill-c': 'rgba(255,255,255,0.07)',
    '--glass-shadow': '0 4px 14px rgba(0,0,0,0.45)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(0,0,0,0.28), 0 3px 10px rgba(0,0,0,0.22)',
    '--shadow-card-hover': '0 2px 4px rgba(0,0,0,0.3), 0 6px 16px rgba(0,0,0,0.28)',
    '--text': '#e0e0e0', '--text-secondary': '#bdbdbd', '--text-muted': '#acacac',
    '--text-label': '#bbb', '--text-subtle': '#b0b0b0', '--text-site': '#ccc',
    '--border': '#555', '--border-light': '#444', '--border-subtle': '#3a3a3a',
    '--accent': '#5fc98a', '--accent-hover': '#4bb97a',
    '--danger': '#ff4757', '--danger-hover': '#e63946', '--danger-text': '#ff8a8a', '--success': '#90ee90', '--white': '#fff',
  },
  slate: {
    '--bg': '#1e1e2e', '--text-on-accent': '#cdd6f4',
    '--surface': '#2a2a3e', '--surface-alt': '#32324a', '--surface-hover': '#3d3d55',
    '--surface-card': '#2e2e44', '--accent-soft': 'rgba(180,190,254,0.16)',
    '--glass-border': 'rgba(255,255,255,0.30)', '--glass-sheen': 'rgba(255,255,255,0.26)',
    '--glass-fill-a': 'rgba(255,255,255,0.11)', '--glass-fill-b': 'rgba(255,255,255,0.035)', '--glass-fill-c': 'rgba(255,255,255,0.07)',
    '--glass-shadow': '0 4px 14px rgba(0,0,0,0.45)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(5,8,20,0.3), 0 3px 10px rgba(5,8,20,0.25)',
    '--shadow-card-hover': '0 2px 4px rgba(5,8,20,0.32), 0 6px 16px rgba(5,8,20,0.3)',
    '--text': '#cdd6f4', '--text-secondary': '#b6bdd6', '--text-muted': '#a6acc4',
    '--text-label': '#bac2de', '--text-subtle': '#a6acc4', '--text-site': '#a6adc8',
    '--border': '#45475a', '--border-light': '#38384e', '--border-subtle': '#313244',
    '--accent': '#b4befe', '--accent-hover': '#9ca3f0',
    '--danger': '#f38ba8', '--danger-hover': '#e06c90', '--danger-text': '#f38ba8', '--success': '#a6e3a1', '--white': '#cdd6f4',
  },
  medium: {
    '--bg': '#363636', '--text-on-accent': '#2a2a2a',
    '--surface': '#444', '--surface-alt': '#4a4a4a', '--surface-hover': '#555',
    '--surface-card': '#474747', '--accent-soft': 'rgba(255,138,101,0.16)',
    '--glass-border': 'rgba(255,255,255,0.30)', '--glass-sheen': 'rgba(255,255,255,0.26)',
    '--glass-fill-a': 'rgba(255,255,255,0.11)', '--glass-fill-b': 'rgba(255,255,255,0.035)', '--glass-fill-c': 'rgba(255,255,255,0.07)',
    '--glass-shadow': '0 4px 14px rgba(0,0,0,0.45)',
    '--aurora-a': '12%', '--aurora-b': '5%',
    '--shadow-card': '0 1px 2px rgba(0,0,0,0.28), 0 3px 10px rgba(0,0,0,0.22)',
    '--shadow-card-hover': '0 2px 4px rgba(0,0,0,0.3), 0 6px 16px rgba(0,0,0,0.28)',
    '--text': '#ececec', '--text-secondary': '#c8c8c8', '--text-muted': '#bdbdbd',
    '--text-label': '#d0d0d0', '--text-subtle': '#bdbdbd', '--text-site': '#c8c8c8',
    '--border': '#666', '--border-light': '#555', '--border-subtle': '#4a4a4a',
    '--accent': '#ff8a65', '--accent-hover': '#ff7043',
    '--danger': '#ef5350', '--danger-hover': '#d32f2f', '--danger-text': '#ff9a8c', '--success': '#81c784', '--white': '#fff',
  },
  light: {
    '--bg': '#f5f5f5', '--text-on-accent': '#222',
    '--surface': '#fff', '--surface-alt': '#eee', '--surface-hover': '#ddd',
    '--surface-card': '#fafafa', '--accent-soft': 'rgba(0,0,0,0.06)',
    '--glass-border': 'rgba(255,255,255,0.75)', '--glass-sheen': 'rgba(255,255,255,0.85)',
    '--glass-fill-a': 'rgba(255,255,255,0.55)', '--glass-fill-b': 'rgba(255,255,255,0.30)', '--glass-fill-c': 'rgba(255,255,255,0.45)',
    '--glass-shadow': '0 4px 14px rgba(80,100,120,0.28)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(0,0,0,0.06), 0 2px 8px rgba(0,0,0,0.05)',
    '--shadow-card-hover': '0 2px 4px rgba(0,0,0,0.08), 0 5px 14px rgba(0,0,0,0.08)',
    '--text': '#222', '--text-secondary': '#666', '--text-muted': '#707070',
    '--text-label': '#555', '--text-subtle': '#707070', '--text-site': '#444',
    '--border': '#ccc', '--border-light': '#ddd', '--border-subtle': '#e0e0e0',
    '--accent': '#d0d0d0', '--accent-hover': '#bbb',
    '--danger': '#e0393f', '--danger-hover': '#c53036', '--danger-text': '#c62828', '--success': '#4caf50', '--white': '#fff',
  },
  pastel: {
    '--bg': '#fce4ec', '--text-on-accent': '#5a3d4a',
    '--surface': '#fff0f3', '--surface-alt': '#f8e8ec', '--surface-hover': '#f0dce4',
    '--surface-card': '#fff6f8', '--accent-soft': 'rgba(218,112,144,0.18)',
    '--glass-border': 'rgba(255,255,255,0.80)', '--glass-sheen': 'rgba(255,255,255,0.90)',
    '--glass-fill-a': 'rgba(255,255,255,0.60)', '--glass-fill-b': 'rgba(255,255,255,0.35)', '--glass-fill-c': 'rgba(255,255,255,0.50)',
    '--glass-shadow': '0 4px 14px rgba(120,80,100,0.22)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(90,61,74,0.1), 0 2px 8px rgba(90,61,74,0.08)',
    '--shadow-card-hover': '0 2px 4px rgba(90,61,74,0.12), 0 5px 14px rgba(90,61,74,0.1)',
    '--text': '#5a3d4a', '--text-secondary': '#7f5c6e', '--text-muted': '#7a5466',
    '--text-label': '#7a5a6a', '--text-subtle': '#8a5f6e', '--text-site': '#6a4a5a',
    '--border': '#e8c8d4', '--border-light': '#f0d4dc', '--border-subtle': '#f4dce4',
    '--accent': '#f8bbd0', '--accent-hover': '#f48fb1',
    '--danger': '#e57373', '--danger-hover': '#d32f2f', '--danger-text': '#9d4a52', '--success': '#81c784', '--white': '#fff',
  },
  vibrant: {
    '--bg': '#1a1a2e', '--text-on-accent': '#1a1a2e',
    '--surface': '#252540', '--surface-alt': '#2d2d50', '--surface-hover': '#3a3a5a',
    '--surface-card': '#272744', '--accent-soft': 'rgba(0,229,255,0.14)',
    '--glass-border': 'rgba(255,255,255,0.30)', '--glass-sheen': 'rgba(255,255,255,0.26)',
    '--glass-fill-a': 'rgba(255,255,255,0.11)', '--glass-fill-b': 'rgba(255,255,255,0.035)', '--glass-fill-c': 'rgba(255,255,255,0.07)',
    '--glass-shadow': '0 4px 14px rgba(0,0,0,0.45)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(0,4,20,0.3), 0 3px 10px rgba(0,4,20,0.25)',
    '--shadow-card-hover': '0 2px 4px rgba(0,4,20,0.32), 0 6px 16px rgba(0,4,20,0.3)',
    '--text': '#e0e0e0', '--text-secondary': '#bcbcd2', '--text-muted': '#a8a8ca',
    '--text-label': '#ccc', '--text-subtle': '#a8a8ca', '--text-site': '#aaaacc',
    '--border': '#3a3a5a', '--border-light': '#2d2d50', '--border-subtle': '#252540',
    '--accent': '#00e5ff', '--accent-hover': '#00b8d4',
    '--danger': '#ff4081', '--danger-hover': '#f50057', '--danger-text': '#ff7aa8', '--success': '#69f0ae', '--white': '#fff',
  },
  golden: {
    '--bg': '#1a0e00', '--text-on-accent': '#1a0e00',
    '--surface': '#2a1800', '--surface-alt': '#3a2200', '--surface-hover': '#4a2c00',
    '--surface-card': '#301b00', '--accent-soft': 'rgba(240,165,0,0.16)',
    '--glass-border': 'rgba(255,255,255,0.30)', '--glass-sheen': 'rgba(255,255,255,0.26)',
    '--glass-fill-a': 'rgba(255,255,255,0.11)', '--glass-fill-b': 'rgba(255,255,255,0.035)', '--glass-fill-c': 'rgba(255,255,255,0.07)',
    '--glass-shadow': '0 4px 14px rgba(0,0,0,0.45)',
    '--aurora-a': '24%', '--aurora-b': '10%',
    '--shadow-card': '0 1px 2px rgba(0,0,0,0.3), 0 3px 10px rgba(0,0,0,0.24)',
    '--shadow-card-hover': '0 2px 4px rgba(0,0,0,0.32), 0 6px 16px rgba(0,0,0,0.3)',
    '--text': '#ffcc00', '--text-secondary': '#dba500', '--text-muted': '#d09400',
    '--text-label': '#ffcc00', '--text-subtle': '#d09400', '--text-site': '#dba500',
    '--border': '#5a3e00', '--border-light': '#4a2c00', '--border-subtle': '#3a2200',
    '--accent': '#f0a500', '--accent-hover': '#d49000',
    '--danger': '#ff6347', '--danger-hover': '#e5533a', '--danger-text': '#ff8c66', '--success': '#7cfc00', '--white': '#fff',
  },
};

// Per-theme token overrides. Pastel tints: every pastel token's OKLCH hue rotated by the
// accent's hue offset from pastel-pink (lightness and chroma kept).
const THEME_PALETTES = {
  'pastel-lavender': { '--bg': '#f4e6f7', '--surface': '#fbf1fa', '--surface-alt': '#f3e9f4', '--surface-hover': '#e9deed', '--surface-card': '#fcf6fc', '--accent-soft': 'rgba(195,119,194,0.18)', '--glass-shadow': '0 4px 14px rgba(106,84,119,0.22)', '--shadow-card': '0 1px 2px rgba(81,64,88,0.1), 0 2px 8px rgba(81,64,88,0.08)', '--shadow-card-hover': '0 2px 4px rgba(81,64,88,0.12), 0 5px 14px rgba(81,64,88,0.1)', '--text': '#514058', '--text-secondary': '#72607e', '--text-muted': '#6d5878', '--text-label': '#6e5d79', '--text-subtle': '#7e6282', '--text-site': '#5f4d69', '--border': '#ddcae3', '--border-light': '#e8d6e9', '--border-subtle': '#ecdeef' },
  'pastel-mint': { '--bg': '#e0f1e0', '--surface': '#ecf8ef', '--surface-alt': '#e5f0e6', '--surface-hover': '#dae7d8', '--surface-card': '#f4fbf5', '--accent-soft': 'rgba(74,174,108,0.18)', '--glass-shadow': '0 4px 14px rgba(77,102,69,0.22)', '--shadow-card': '0 1px 2px rgba(58,77,54,0.1), 0 2px 8px rgba(58,77,54,0.08)', '--shadow-card-hover': '0 2px 4px rgba(58,77,54,0.12), 0 5px 14px rgba(58,77,54,0.1)', '--text': '#3a4d36', '--text-secondary': '#5a6f51', '--text-muted': '#51694a', '--text-label': '#586c51', '--text-subtle': '#577759', '--text-site': '#485c41', '--border': '#c4d9c2', '--border-light': '#cfe3d1', '--border-subtle': '#d8e9d8' },
  'pastel-peach': { '--bg': '#fde5de', '--surface': '#fff1eb', '--surface-alt': '#f8e9e3', '--surface-hover': '#f2ddd8', '--surface-card': '#fff7f3', '--accent-soft': 'rgba(219,120,76,0.18)', '--glass-shadow': '0 4px 14px rgba(125,81,74,0.22)', '--shadow-card': '0 1px 2px rgba(93,62,55,0.1), 0 2px 8px rgba(93,62,55,0.08)', '--shadow-card-hover': '0 2px 4px rgba(93,62,55,0.12), 0 5px 14px rgba(93,62,55,0.1)', '--text': '#5d3e37', '--text-secondary': '#845d57', '--text-muted': '#7e554d', '--text-label': '#7e5b55', '--text-subtle': '#8c6254', '--text-site': '#6e4b45', '--border': '#eacac1', '--border-light': '#f1d6cc', '--border-subtle': '#f5ddd6' },
  'pastel-sky': { '--bg': '#dceefd', '--surface': '#edf5fe', '--surface-alt': '#e4eef9', '--surface-hover': '#d4e5f1', '--surface-card': '#f5f9fe', '--accent-soft': 'rgba(76,156,231,0.18)', '--glass-shadow': '0 4px 14px rgba(58,100,124,0.22)', '--shadow-card': '0 1px 2px rgba(47,75,93,0.1), 0 2px 8px rgba(47,75,93,0.08)', '--shadow-card-hover': '0 2px 4px rgba(47,75,93,0.12), 0 5px 14px rgba(47,75,93,0.1)', '--text': '#2f4b5d', '--text-secondary': '#496d82', '--text-muted': '#41667d', '--text-label': '#496a7d', '--text-subtle': '#4f728e', '--text-site': '#395a6d', '--border': '#bcd6ea', '--border-light': '#cbdff1', '--border-subtle': '#d4e6f5' },
};

const THEMES = [
  { id: 'dark',       name: 'Dark',       color: '#888',     base: 'dark',    accent: '#888',     accentHover: '#777' },
  { id: 'dark-blue',  name: 'Blue',       color: '#4a7dff',  base: 'dark',    accent: '#4a7dff',  accentHover: '#3a6df0' },
  { id: 'dark-green', name: 'Green',      color: '#4caf50',  base: 'dark',    accent: '#4caf50',  accentHover: '#3d9142' },
  { id: 'dark-purple',name: 'Purple',     color: '#ab47bc',  base: 'dark',    accent: '#ab47bc',  accentHover: '#8e24aa' },
  { id: 'dark-red',   name: 'Red',        color: '#ef5350',  base: 'dark',    accent: '#ef5350',  accentHover: '#d32f2f' },

  { id: 'slate-teal',     name: 'Teal',      color: '#4db6ac', base: 'slate',   accent: '#4db6ac', accentHover: '#3b9e94' },
  { id: 'slate-lavender', name: 'Lav',  color: '#b39ddb', base: 'slate',   accent: '#b39ddb', accentHover: '#9575cd' },
  { id: 'slate-rose',     name: 'Rose',      color: '#e57373', base: 'slate',   accent: '#e57373', accentHover: '#d32f2f' },
  { id: 'slate-amber',    name: 'Amber',     color: '#ffb74d', base: 'slate',   accent: '#ffb74d', accentHover: '#ff9800' },
  { id: 'slate-cyan',     name: 'Cyan',      color: '#4dd0e1', base: 'slate',   accent: '#4dd0e1', accentHover: '#00bcd4' },

  { id: 'med-orange', name: 'Orange',   color: '#ff8a65', base: 'medium', accent: '#ff8a65', accentHover: '#ff7043' },
  { id: 'med-pink',   name: 'Pink',     color: '#f06292', base: 'medium', accent: '#f06292', accentHover: '#e91e63' },
  { id: 'med-mint',   name: 'Mint',     color: '#81c784', base: 'medium', accent: '#81c784', accentHover: '#66bb6a' },
  { id: 'med-indigo', name: 'Indigo',   color: '#7986cb', base: 'medium', accent: '#7986cb', accentHover: '#5c6bc0' },
  { id: 'med-coral',  name: 'Coral',    color: '#ff8a80', base: 'medium', accent: '#ff8a80', accentHover: '#ff6f60' },

  { id: 'light',       name: 'Light',      color: '#5c6b7e', base: 'light',   accent: '#5c6b7e', accentHover: '#4a5868' },
  { id: 'light-blue',  name: 'Sky',        color: '#42a5f5', base: 'light',   accent: '#42a5f5', accentHover: '#1e88e5' },
  { id: 'light-green', name: 'Sage',       color: '#66bb6a', base: 'light',   accent: '#66bb6a', accentHover: '#43a047' },
  { id: 'light-pink',  name: 'Blush',      color: '#ef9a9a', base: 'light',   accent: '#ef9a9a', accentHover: '#e57373' },
  { id: 'light-warm',  name: 'Warm',       color: '#ffab91', base: 'light',   accent: '#ffab91', accentHover: '#ff8a65' },

  { id: 'pastel-pink',     name: 'Pink',     color: '#f8bbd0', base: 'pastel', accent: '#f8bbd0', accentHover: '#f48fb1' },
  { id: 'pastel-lavender', name: 'Lav', color: '#e1bee7', base: 'pastel', accent: '#e1bee7', accentHover: '#ce93d8' },
  { id: 'pastel-mint',     name: 'Mint',     color: '#c8e6c9', base: 'pastel', accent: '#c8e6c9', accentHover: '#a5d6a7' },
  { id: 'pastel-peach',    name: 'Peach',    color: '#ffccbc', base: 'pastel', accent: '#ffccbc', accentHover: '#ffab91' },
  { id: 'pastel-sky',      name: 'Sky',      color: '#bbdefb', base: 'pastel', accent: '#bbdefb', accentHover: '#90caf9' },

  { id: 'vib-cyan',    name: 'Cyan',      color: '#00e5ff', base: 'vibrant', accent: '#00e5ff', accentHover: '#00b8d4' },
  { id: 'vib-pink',    name: 'Pink',      color: '#ff4081', base: 'vibrant', accent: '#ff4081', accentHover: '#f50057' },
  { id: 'vib-green',   name: 'Green',     color: '#69f0ae', base: 'vibrant', accent: '#69f0ae', accentHover: '#00e676' },
  { id: 'vib-yellow',    name: 'Yellow',    color: '#ffd740', base: 'vibrant', accent: '#ffd740', accentHover: '#ffab00' },
  { id: 'vib-magenta', name: 'Magenta',   color: '#e040fb', base: 'vibrant', accent: '#e040fb', accentHover: '#d500f9' },
  { id: 'secret-master', name: '👑 Master', color: '#f0a500', base: 'golden', accent: '#f0a500', accentHover: '#d49000', secret: true },
];

function hexToRgbLuminance(hex) {
  let h = (hex || '').trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function hexToRgb(hex) {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

function rgbToOklch(rgb) {
  const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, Math.hypot(A, B), Math.atan2(B, A)];
}

// Out-of-gamut colors keep L and hue; chroma shrinks until the color fits sRGB.
function oklchToHex([L, C, H]) {
  for (let c = C; ; c = Math.max(0, c - 0.005)) {
    const A = c * Math.cos(H), B = c * Math.sin(H);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
    const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
                 -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                 -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
    if (c === 0 || lin.every(v => v >= -1e-4 && v <= 1 + 1e-4)) {
      return '#' + lin.map(v => {
        v = Math.min(1, Math.max(0, v));
        return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)).toString(16).padStart(2, '0');
      }).join('');
    }
  }
}

function contrastRatio(hexA, hexB) {
  const a = hexToRgbLuminance(hexA), b = hexToRgbLuminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// --accent stays the fill color; --accent-ink is the accent used as text, icons, outlines and
// chart strokes. It keeps the accent's hue and chroma and moves OKLCH lightness (darker on light
// grounds, lighter on dark ones) until it reaches 4.5:1 on both the page and card surfaces.
function accentInk(accent, palette) {
  const grounds = [palette['--bg'], palette['--surface-card']];
  const [L, C, H] = rgbToOklch(hexToRgb(accent));
  const dir = hexToRgbLuminance(palette['--bg']) > 0.4 ? -1 : 1;
  for (let k = 0; k <= 100; k++) {
    const ink = k ? oklchToHex([Math.min(1, Math.max(0, L + dir * k * 0.01)), C, H]) : accent;
    if (grounds.every(g => contrastRatio(ink, g) >= 4.5)) return ink;
  }
  return palette['--text'];
}

function applyThemeById(themeId) {
  const theme = THEMES.find(t => t.id === themeId) || THEMES[0];
  const palette = { ...BASE_PALETTES[theme.base], ...THEME_PALETTES[theme.id] };
  const vars = { ...palette, '--accent': theme.accent, '--accent-hover': theme.accentHover, '--accent-ink': accentInk(theme.accent, palette) };
  Object.entries(vars).forEach(([k, v]) => document.body.style.setProperty(k, v));

  // Fix 3: pick a label color for accent fills that passes WCAG AA 4.5:1.
  // Black on the accent when it is light enough (rel. luminance >= 0.18), white otherwise.
  const accentLum = hexToRgbLuminance(theme.accent);
  if (accentLum !== null) {
    const labelColor = accentLum >= 0.18 ? '#111111' : '#ffffff';
    document.body.style.setProperty('--text-on-accent', labelColor);
  }
}
