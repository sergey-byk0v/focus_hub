// Candidate theme fixes, injected into the real popup/dashboard pages by the audit harness.
// Nothing here is loaded by the extension.
(() => {
  const PALETTE_PATCH = {
    dark:    { '--text-secondary': '#bdbdbd', '--text-muted': '#acacac', '--text-subtle': '#b0b0b0' },
    slate:   { '--text-secondary': '#b6bdd6', '--text-muted': '#a6acc4', '--text-subtle': '#a6acc4' },
    vibrant: { '--text-secondary': '#bcbcd2', '--text-muted': '#a8a8ca', '--text-subtle': '#a8a8ca' },
    medium:  { '--bg': '#363636', '--text': '#ececec', '--text-secondary': '#c8c8c8', '--text-muted': '#bdbdbd',
               '--text-label': '#d0d0d0', '--text-subtle': '#bdbdbd', '--text-site': '#c8c8c8' },
    golden:  { '--text-muted': '#d09400', '--text-subtle': '#d09400' },
  };
  for (const [base, patch] of Object.entries(PALETTE_PATCH)) Object.assign(BASE_PALETTES[base], patch);

  const rgb = h => { h = h.trim().replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lum = c => { const l = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * l(c[0]) + 0.7152 * l(c[1]) + 0.0722 * l(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');

  // Accent as ink (text, icons, outlines, chart strokes): move the accent's OKLCH lightness
  // (hue and chroma kept, chroma trimmed only to stay in sRGB) until it reads on bg and cards.
  const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const toSrgb = v => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  function oklch(c) {
    const [r, g, b] = c.map(toLin);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return [L, Math.hypot(A, B), Math.atan2(B, A)];
  }
  function fromOklch([L, C, H]) {
    const A = C * Math.cos(H), B = C * Math.sin(H);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
            -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function inGamut([L, C, H]) {
    for (let c = C; c >= 0; c -= 0.005) {
      const lin = fromOklch([L, c, H]);
      if (lin.every(v => v >= -1e-4 && v <= 1 + 1e-4)) return lin.map(v => Math.min(255, Math.max(0, toSrgb(Math.max(0, v)))));
    }
    return fromOklch([L, 0, H]).map(v => toSrgb(Math.max(0, v)));
  }
  function accentInk(accent, pal) {
    const a = rgb(accent), grounds = [rgb(pal['--bg']), rgb(pal['--surface-card'])];
    const [L, C, H] = oklch(a), dir = lum(grounds[0]) > 0.4 ? -1 : 1;
    for (let k = 0; k <= 100; k++) {
      const m = inGamut([Math.min(1, Math.max(0, L + dir * k * 0.01)), C, H]);
      if (grounds.every(g => ratio(m, g) >= 4.5)) return hex(m);
    }
    return pal['--text'];
  }

  const orig = window.applyThemeById;
  window.applyThemeById = function (id) {
    orig(id);
    const theme = THEMES.find(t => t.id === id) || THEMES[0];
    document.body.style.setProperty('--accent-ink', accentInk(theme.accent, BASE_PALETTES[theme.base]));
  };

  const css = document.createElement('style');
  css.textContent = `
    .goal-left svg, .goal-left.done, .wk-day.today,
    .add-chip .plus, .home-value.active, .home-card.card-tint-timer .card-label svg { color: var(--accent-ink) !important; }
    #timeline.drop-target, .card.drop-target { outline-color: var(--accent-ink) !important; }
    .aero-btn.clear-btn, .card-delete { color: var(--danger-text) !important; }
    .aero-chip { box-shadow: inset 3px 0 0 var(--accent-ink), inset 0 1px 0 color-mix(in srgb, var(--glass-sheen) 55%, transparent), 0 1px 3px rgba(0,0,0,0.2) !important; }
    .aero-chip.selected { box-shadow: inset 3px 0 0 var(--accent-ink), inset 0 1px 0 color-mix(in srgb, var(--glass-sheen) 55%, transparent), 0 0 0 2px var(--accent-ink) !important; }
    .aero-track.st-low { --accent-ink: var(--danger); }
  `;
  document.head.appendChild(css);

  // Canvas track reads --accent through getComputedStyle; the fix points it at --accent-ink.
  const gpv = CSSStyleDeclaration.prototype.getPropertyValue;
  CSSStyleDeclaration.prototype.getPropertyValue = function (p) {
    if (p === '--accent') { const ink = gpv.call(this, '--accent-ink'); if (ink && ink.trim()) return ink; }
    return gpv.call(this, p);
  };

  chrome.storage.local.get('selectedTheme').then(r => { window.applyThemeById(r.selectedTheme || 'dark'); dispatchEvent(new Event('resize')); });
})();
