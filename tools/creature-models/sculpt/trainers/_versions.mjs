// Other people in the same clothes: every kind of townsperson comes in a few versions with another skin, other hair and other colours, so
// two foragers in one town are two persons (content `data/people.ts` gives each name its version). The base (`forager`) stays with the
// player bodies and the story's own faces.
//
//   build:   node src/build.mjs --trainers forager-v1
//   VERSIONS[id][n - 1] = { skin?, hair?, eyes?, [ramp name]: '#mid colour' }
//
// `skin` is a SKIN name or false (keep), `hair` a name of HAIR; every other key is a ramp of that sculpt, given as the colour it has in its lit middle:
// the ramp's own light and dark steps are kept and moved to that colour.
import { SKIN } from './_human.mjs';

const HAIR = {
  black: ['#0c0a10', '#1d1a22', '#35303b', '#575060', '#8d8494'], brown: ['#1f120d', '#40261a', '#68402a', '#94643f', '#cb9a68'], chestnut: ['#2a130f', '#56281a', '#8a4526', '#bf7038', '#f0b066'],
  blond: ['#4a3018', '#7f5626', '#b88438', '#e0b35a', '#ffe3a0'], red: ['#3d120c', '#742312', '#ad3f1a', '#d9682c', '#ffa564'], grey: ['#2c2b30', '#55545b', '#86848a', '#b5b2b3', '#e8e4de'], white: ['#5d5a62', '#918d92', '#c4bfbd', '#e8e2da', '#fffaf0'],
};
const EYES = { brown: ['#170c08', '#4a2a17', '#85532c', '#d8a868'], blue: ['#0c1a33', '#28548c', '#5a96cc', '#c8ecff'], green: ['#0f2413', '#2f6a35', '#66ab52', '#dff5b0'], grey: ['#1a2027', '#4b5a66', '#8b9ca6', '#e2edf0'], hazel: ['#1d1408', '#5e4a1c', '#a08638', '#efdc94'] };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const hex = (c) => `#${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('')}`;
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); const srgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);
const lab = (h) => { const [r, g, b] = rgb(h).map(lin); const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b); const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b); const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const unlab = ([L, a, b]) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3; const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3; const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return hex([4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(srgb)); };
const at = (ramp, t) => { for (let i = 1; i < ramp.length; i++) if (t <= ramp[i][0]) { const u = (t - ramp[i - 1][0]) / (ramp[i][0] - ramp[i - 1][0] || 1); const p = lab(ramp[i - 1][1]); const q = lab(ramp[i][1]); return p.map((x, k) => x + (q[k] - x) * u); } return lab(ramp[ramp.length - 1][1]); };
/** The ramp moved so that its lit middle has colour `to`: lightness shifted (less at the ends), hue and chroma taken over in proportion to the step's own depth. */
export function dye(ramp, to) {
  const m = at(ramp, 0.65); const T = lab(to); const [c0, c1] = [Math.hypot(m[1], m[2]), Math.hypot(T[1], T[2])];
  return ramp.map(([t, c]) => { const [L, a, b] = lab(c); const w = 1 - 0.45 * Math.abs(t - 0.6) / 0.6; const own = c0 > 0.02 ? Math.min(1.25, Math.max(0.45, Math.hypot(a, b) / c0)) : 1 - 0.5 * Math.abs(t - 0.6); const k = c1 * own; const h = Math.atan2(T[2], T[1]);
    return [t, unlab([Math.min(0.99, Math.max(0.12, L + (T[0] - m[0]) * w)), Math.cos(h) * k, Math.sin(h) * k])]; });
}
const five = (cs) => cs.map((c, i) => [[0, 0.25, 0.5, 0.75, 1][i], c]); const four = (cs) => cs.map((c, i) => [[0, 0.35, 0.7, 1][i], c]);

export const VERSIONS = {
  witness: [
    { skin: 'brown', hair: 'black', eyes: 'brown', pale: '#35303b', cream: '#e9c46a', teal: '#a83f3a', slate: '#5b5148', scarf: '#3f7fa8' },
    { skin: 'tan', hair: 'blond', eyes: 'blue', pale: '#e0b35a', cream: '#c7d3c0', teal: '#4d5f9e', slate: '#6d5a45', scarf: '#d9b13b' },
    { skin: 'deep', hair: 'brown', eyes: 'hazel', pale: '#68402a', cream: '#f0d9c4', teal: '#d0702e', slate: '#3d5a4c', scarf: '#8a3d74' },
  ],
  emberwright: [{ skin: 'tan', hair: 'brown', eyes: 'green', coal: '#7a4a2c', ember: '#e0b35a', vest: '#5a4a3e', rust: '#2f6e7a', apron: '#8c6a48' }],
  tidewarden: [{ skin: 'deep', hair: 'white', eyes: 'brown', oil: '#d6bf4a', coat: '#b39a34', navy: '#7a3236' }],
  stormrunner: [{ skin: 'brown', hair: 'black', cyan: '#ff9a3c', violet: '#2f8f7c', coral: '#e8b23a' }, { skin: 'pale', hair: 'red', cyan: '#ffe08a', violet: '#b8375c', coral: '#3c62b8' }],
  starcounter: [{ skin: 'pale', hair: 'black', eyes: 'grey', robe: ['#1f5a5c', '#2f8f6a'], moon: '#f2e4c8', lilac: '#8fc4b4' }],
  // Mira Thornwell, the grove-keeper, is the first
  wayfinder: [
    { skin: 'fair', hair: 'red', eyes: 'green', moss: '#3f8f5a', cream: '#f2e6b8', berry: '#d9a53a', tights: '#5a4632', ribbon: '#f0f0d8' },
    { skin: 'deep', hair: 'black', eyes: 'brown', moss: '#c8722c', cream: '#f4dcc0', berry: '#2f8a92', tights: '#3a3560', ribbon: '#ffd24a' },
    { skin: 'pale', hair: 'blond', eyes: 'blue', moss: '#5878b8', cream: '#e8e4ec', berry: '#e8e0d0', tights: '#6a3a4a', ribbon: '#e2606a' },
  ],
  apprentice: [
    { skin: 'brown', hair: 'black', eyes: 'brown', blue: '#3fae6a', red: '#e8a62c', khaki: '#7c86a8' },
    { skin: 'tan', hair: 'chestnut', eyes: 'green', blue: '#d85a4a', red: '#3f74c8', khaki: '#8a7a52' },
    { skin: 'deep', hair: 'brown', eyes: 'hazel', blue: '#a874c8', red: '#38a89a', khaki: '#c89a62' },
  ],
  drifter: [
    { skin: 'brown', hair: 'black', eyes: 'hazel', ember: '#6ad0c0', coat: '#5d7a86', lining: '#d8a23a', vest: '#c8b48a', lace: '#d8a23a' },
    { skin: 'tan', hair: 'brown', eyes: 'blue', ember: '#e0b35a', coat: '#8a6a4a', lining: '#3a7a6a', vest: '#4a7ab0', lace: '#e8dcc0' },
  ],
  // the livery stays: only the person and the waistcoat change
  provisioner: [
    { skin: 'brown', hair: 'black', grey: '#575060', mid: '#35303b', eyes: 'brown', wine: '#2f7a72', slate: '#c89a4a' },
    { skin: 'tan', hair: 'grey', grey: '#c8c4c0', mid: '#a8a4a4', eyes: 'blue', wine: '#4a5a9a', slate: '#a84a4a' },
    { skin: 'deep', hair: 'brown', grey: '#94643f', mid: '#68402a', eyes: 'hazel', wine: '#c0862c', slate: '#3f7a5a' },
    { skin: 'pale', hair: 'red', grey: '#e09a6a', mid: '#c06a3a', eyes: 'green', wine: '#7a4a8a', slate: '#4a8a8a' },
  ],
  healer: [
    { skin: 'fair', hair: 'chestnut', eyes: 'green', teal: '#5a78b8', deep: '#2c3a62', rose: '#e8a23c' },
    { skin: 'deep', hair: 'black', eyes: 'brown', teal: '#b85a8a', deep: '#5a2c4a', rose: '#4ab0a8' },
    { skin: 'tan', hair: 'blond', eyes: 'blue', teal: '#8a6ab8', deep: '#3f3062', rose: '#5ab86a' },
  ],
  gatekeeper: [
    { skin: 'deep', hair: 'black', eyes: 'brown', ochre: '#c8483a', slate: '#4a7a62' },
    { skin: 'fair', hair: 'red', eyes: 'green', ochre: '#3f86a8', slate: '#7a5a8a' },
  ],
  forager: [
    { skin: 'deep', hair: 'grey', grey: '#b5b2b3', eyes: 'brown', vest: '#a8542c', shirt: '#e8c86a', trim: '#e8c86a', check: '#8a4a2a', hat: '#6a5a4a', trouser: '#5a6a5a' },
    { skin: 'brown', hair: 'black', grey: '#35303b', eyes: 'hazel', vest: '#5a6a8a', shirt: '#6aa86a', trim: '#6aa86a', check: '#f0f0d8', hat: '#c8b48a', trouser: '#7a6a8a' },
    { skin: 'fair', hair: 'blond', grey: '#ffe3a0', eyes: 'blue', vest: '#7a4a3a', shirt: '#4a86b8', trim: '#4a86b8', check: '#e8f0f0', hat: '#4a5a42', trouser: '#a88a5a' },
  ],
  stonewright: [
    { skin: 'deep', hair: 'black', crop: '#1d1a22', eyes: 'hazel', vest: '#d8c0a8', shirt: '#a83f4a', scarf: '#4aa8a0', trouser: '#5a6272' },
    { skin: 'fair', hair: 'blond', crop: '#a8763a', eyes: 'blue', vest: '#a8b08a', shirt: '#c87a2c', scarf: '#c84a4a', trouser: '#6a5a4a' },
  ],
  foreman: [
    { skin: 'deep', hair: 'black', eyes: 'brown', shirt: '#b84a32', hide: '#8a6a4a', trouser: '#5a6068' },
    { skin: 'tan', hair: 'grey', eyes: 'blue', shirt: '#4a7a5a', hide: '#b87a4a', trouser: '#6a5a4a' },
    { skin: 'brown', hair: 'brown', eyes: 'green', shirt: '#c89a3a', hide: '#6a4a3a', trouser: '#4a4a5a' },
  ],
  lineman: [
    { skin: 'fair', hair: 'blond', fade: '#c89a4a', eyes: 'blue', suit: '#d8602c', suit2: '#a03c1c', vest: '#e8ecf0', ochre: '#3f6ab0' },
    { skin: 'tan', hair: 'chestnut', fade: '#8a4526', eyes: 'green', suit: '#4a8a62', suit2: '#2c5a42', vest: '#f0e0c0', ochre: '#e8b03a' },
  ],
  pilgrim: [
    { skin: 'tan', hair: 'grey', eyes: 'blue', flame: '#4a78a8', lining: '#2c4a72', night: '#8a3f3f' },
    { skin: 'deep', hair: 'white', eyes: 'brown', flame: '#7aa04a', lining: '#4a6a2c', night: '#5a4a8a' },
    { skin: 'fair', hair: 'brown', stub: '#94643f', eyes: 'hazel', flame: '#b05a82', lining: '#7a3458', night: '#3a6a6a' },
  ],
  // Nyx Hollow, the medium of Vesperveil, is the first
  nightwarden: [
    { skin: 'brown', hair: 'black', brow: '#35303b', eyes: 'grey', dusk: '#3f8a86', lining: '#2c5a62', plum: '#5a4a9a', scarf: '#f0d8e0' },
    { skin: 'tan', hair: 'brown', brow: '#68402a', eyes: 'hazel', dusk: '#a85a5a', lining: '#6a3a4a', plum: '#3f6a8a', scarf: '#f0e0b0' },
  ],
  // the Comptroller, in the Provision's grey with a white collar, is the first
  professor: [
    { skin: 'pale', hair: 'white', silver: '#fffaf0', brow: '#918d92', eyes: 'grey', plum: '#c8b4a4', lining: '#8a3a4a', mustard: '#7a2f44', teal: '#f4f0ea', tweed: '#6a6a78', sock: '#5a5a68' },
    { skin: 'deep', hair: 'grey', silver: '#e8e4de', brow: '#575060', eyes: 'brown', plum: '#2f7a6a', mustard: '#e08a4a', teal: '#e8c04a', tweed: '#6a4a5a' },
    { skin: 'tan', hair: 'black', silver: '#a8a4a8', brow: '#35303b', eyes: 'hazel', plum: '#4a6ab0', mustard: '#e8e0c8', teal: '#d8604a', tweed: '#5a5a4a' },
    { skin: 'brown', hair: 'brown', silver: '#d8b88a', brow: '#40261a', eyes: 'green', plum: '#b0722c', mustard: '#6a9a5a', teal: '#8a6ab8', tweed: '#4a5a72' },
  ],
  archivist: [
    { skin: 'deep', hair: 'white', eyes: 'brown', green: '#8a4a72', ochre: '#c8b06a', red: '#4a8ab0' },
    { skin: 'fair', hair: 'grey', eyes: 'blue', green: '#4a62a0', ochre: '#b86a3a', red: '#e8b83a' },
    { skin: 'brown', hair: 'grey', eyes: 'hazel', green: '#b06a2c', ochre: '#6a8a5a', red: '#7a4a9a' },
  ],
  bastion: [{ skin: 'fair', hair: 'brown', grey: '#cb9a68', eyes: 'blue', plate: '#a8a090', trim: '#d8864a', gamb: '#4a7a9a', cape: '#3f5a8a' }],
  champion: [{ skin: 'tan', hair: 'black', eyes: 'green', white: '#5a7a9a', teal: '#a83c3c' }],
};
/** The ramps that replace a sculpt's own for the version `id` (`forager-v2`); `mod` its module (RAMPS exported). */
export function rampsOf(id, mod) {
  const [, base, n] = /^(.*)-v(\d+)$/.exec(id); const v = VERSIONS[base]?.[Number(n) - 1];
  if (!v) throw new Error(`${id}: no such version (sculpt/trainers/_versions.mjs)`);
  if (!mod.RAMPS) throw new Error(`${base}: its RAMPS must be exported`);
  const out = {};
  for (const [k, c] of Object.entries(v)) {
    if (k === 'skin') { if (c) { out.skin = SKIN[c]; if (mod.RAMPS.nose) out.nose = SKIN[c].map(([t, x], i) => [t, i === 0 ? x : dye(SKIN[c], '#c8694c')[i][1]]); } } else if (k === 'hair') out.hair = five(HAIR[c]); else if (k === 'eyes') out.iris = four(EYES[c]);
    else if (Array.isArray(c)) { const steps = Object.keys(mod.RAMPS).filter((r) => new RegExp(`^${k}\\d+$`).test(r)); steps.forEach((r, i) => { const [p, q] = c.map(lab); out[r] = dye(mod.RAMPS[r], unlab(p.map((x, j) => x + ((q[j] - x) * i) / Math.max(1, steps.length - 1)))); }); }
    else { if (!mod.RAMPS[k]) throw new Error(`${base}: no ramp '${k}'`); out[k] = dye(mod.RAMPS[k], c); }
  }
  return out;
}
/** Every version id. */
export const VERSION_IDS = Object.entries(VERSIONS).flatMap(([id, l]) => l.map((_, i) => `${id}-v${i + 1}`));
