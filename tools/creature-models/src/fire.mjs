// Fire that burns. A sculpt's flames are solid shapes; this marks them, so the game draws them as moving fire (render
// `sprites/creatureFire.ts`, IMPLEMENTATION-NOTES "Fire that burns"), and adds loose licks: small quads the shader turns to the
// camera, that rise off the flame, taper and go out. The sculpts stay as they are; build.mjs calls `withFire` between the sculpt and the GLB.
//
// `FIRE` says what burns: per creature the ramps whose vertices are flames, and `parts` to narrow it to parts by name (a phoenix'
// feathers share the fire's ramp and do not burn). Lava, glowing cracks, lightning and smoke are not in it: they are no flames.
//   tint   the flame's hue ('#rrggbb') where the ramp's own middle is too dark or too pale for a fire that makes its own light
//   still  parts that burn without loose licks (nostril flames, whose licks would cross the eyes)
//   licks  multiplies how many loose licks it gets (0: none, a flame behind a lantern's panes); size  multiplies how big they are
//
// The attribute, `_FIRE`, four bytes per vertex:
//   0 0 0 0                      not fire
//   255 reach length heat        a flame's own surface: how far up its flame it lies (0 root .. 1 tip), that flame's length (m on the
//                                1 m creature), where the sculpt painted it between its dark (0) and its hottest (1)
//   1..240 phase x y             a loose lick's corner: its size (240 = LICK_MAX metres), its place in the cycle, the corner (0 or 255)
export const LICK_MAX = 0.5;
const LICK_STEPS = 240;
/** Loose licks on one creature at most: each is two triangles, but they overlap and every layer is drawn. */
const MOST = 110;

export const FIRE = {
  aonred: { ramps: ['fire'], parts: /^(wing fire|orb fire|torch|pool flames|plumes)/ },
  astaroth: { ramps: ['rune'], parts: /^sword fire/ },
  badlander_majin: { ramps: ['ember'], parts: /^(fire|rope fire)/, tint: '#f8641a' },
  bankaiser: { ramps: ['fire'], parts: /^flame/, tint: '#ff4212' },
  beaconch: { ramps: ['flame'], parts: /^fire/, licks: 0 },
  caldermole: { ramps: ['fire'] },
  castlemaw: { ramps: ['flame'] },
  castlemaw_rage: { ramps: ['flame'] },
  cindercap: { ramps: ['flame'] },
  coalette: { ramps: ['fire'] },
  darkone: { ramps: ['fire'] },
  darkyon: { ramps: ['fire'] },
  embrock: { ramps: ['lava'], parts: /^(tail tip|tail lick|flame|spark|ember)/, still: /^(flame|spark)/ },
  flampling: { ramps: ['flame', 'tip'] },
  glowhelk: { ramps: ['flame'], parts: /^lamp flame/, licks: 0 },
  hollowmane_rage: { ramps: ['fire'], parts: /^fire/, tint: '#c81838' },
  ignispectre: { ramps: ['fire', 'ember'], parts: /^(halo|shoulder fire|robe|hem fire|wisp)/ },
  infernomorel: { ramps: ['flame', 'lava'], parts: /^(crown|mouth fire|spark)/ },
  infernomorel_majin: { ramps: ['flame', 'lava'], parts: /^(mouth fire|fire heart|outer|second|third|inner|crown)/, tint: '#d8260c' },
  kelvyre: { ramps: ['flame'] },
  kelvyre_majin: { ramps: ['flame'] },
  kelvyre_tenjin: { ramps: ['flame'] },
  kindlegrub: { ramps: ['fire'] },
  moblaze: { ramps: ['blaze', 'fire'], parts: /^(crown|fan|ember|mane fire)/, tint: '#f0600c' },
  moflame: { ramps: ['fire'], tint: '#f0600c' },
  murmink: { ramps: ['flame'] },
  necrion: { ramps: ['flame'], parts: /^(hair|horn|lick|back lick|plume|burst|curl|split|tongue|wisp)/ },
  periwick: { ramps: ['flame'], parts: /^lamp flame/, licks: 0 },
  pyrecap: { ramps: ['flame'] },
  ravatar_avatar: { ramps: ['flame'] },
  ravatar_fire: { ramps: ['flame', 'russet', 'ember'], parts: /^(flame|ground fire|tail|spark)/, tint: '#ee560c' },
  solpyre: { ramps: ['flame', 'fire'], parts: /^(crown|tip fire)/ },
  solpyre_tenjin: { ramps: ['crown'], parts: /^crown/, tint: '#ffa030' },
  ultraze: { ramps: ['hot', 'smoke'], parts: /^(flame|smoke)/, tint: '#f0461a' },
  veilpup: { ramps: ['red', 'blue'], parts: /^(wisp|spark)/ },
  voidraith: { ramps: ['magic'], parts: /^wisp/ },
  wickling: { ramps: ['flame'], parts: /^flame/ },
  wraithtide: { ramps: ['glow'], parts: /^(flame|spark)/ },
};

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** 0..1, the same for the same creature and place in the list: a rebuild gives the same bytes. */
const rand = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** The mesh with its fire marked (`fire`, four bytes per vertex) and its loose licks added; the mesh itself for a creature without. `height`: scad units. */
export function withFire(id, mesh, height) {
  const def = FIRE[id];
  if (def === undefined) return mesh;
  const n = mesh.pos.length / 3;
  const at = (i) => [mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]];
  const burns = new Uint8Array(n);
  const partOf = new Int32Array(n);
  mesh.parts.forEach((p, k) => { for (let i = p.from; i < p.from + p.vertices; i++) { partOf[i] = k; burns[i] = def.ramps.includes(mesh.ramp[i]) && (def.parts === undefined || def.parts.test(p.name)) ? 1 : 0; } });
  if (!burns.includes(1)) throw new Error(`${id}: nothing burns (src/fire.mjs)`);

  // the colour of each kind of fire: what its ramp shows a little below halfway. The shader makes the heat; the paint gives the hue
  const tint = {};
  for (const m of def.ramps) {
    if (def.tint !== undefined) { tint[m] = [1, 3, 5].map((k) => parseInt(def.tint.slice(k, k + 2), 16) / 255); continue; }
    const sum = [0, 0, 0]; let w = 0;
    for (let i = 0; i < n; i++) if (burns[i] && mesh.ramp[i] === m) { const k = Math.exp(-(((mesh.at[i] - 0.42) / 0.1) ** 2)) + 1e-9; w += k; for (let a = 0; a < 3; a++) sum[a] += k * mesh.rgb[i * 3 + a]; }
    if (w > 0) tint[m] = sum.map((x) => x / w);
  }

  // flames: what hangs together among the burning vertices (only triangles still in the mesh count: buried ones are gone)
  const near = new Map();
  const link = (a, b) => { const d = dist(at(a), at(b)); near.get(a).push([b, d]); near.get(b).push([a, d]); };
  const tris = [];
  const body = new Set();
  for (let t = 0; t < mesh.idx.length; t += 3) {
    const tri = [mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]];
    if (tri.every((i) => burns[i])) tris.push(tri);
    for (const i of tri) if (burns[i]) { if (!near.has(i)) near.set(i, []); } else body.add(i);
  }
  for (const [a, b, c] of tris) { link(a, b); link(b, c); link(c, a); }
  const flame = new Int32Array(n).fill(-1);
  const flames = [];
  for (const s of near.keys()) if (flame[s] < 0) {
    const list = [s]; flame[s] = flames.length;
    for (let k = 0; k < list.length; k++) for (const [j] of near.get(list[k])) if (flame[j] < 0) { flame[j] = flames.length; list.push(j); }
    flames.push({ v: list, tris: [] });
  }
  for (const t of tris) flames[flame[t[0]]].tris.push(t);

  // how far up its flame a point lies: the way over the surface from where the flame meets the body (its lowest end when it hangs free)
  const solid = [...body].map(at);
  const reach = new Float32Array(n);
  const length = new Float32Array(n);
  for (const f of flames) {
    const P = f.v.map(at);
    const lo = Math.min(...P.map((p) => p[2])); const hi = Math.max(...P.map((p) => p[2]));
    const span = Math.max(...[0, 1, 2].map((a) => Math.max(...P.map((p) => p[a])) - Math.min(...P.map((p) => p[a]))));
    const gap = P.map((p) => { let d = Infinity; for (const q of solid) { const e = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < d) d = e; } return Math.sqrt(d); });
    const g0 = Math.min(...gap);
    const roots = f.v.filter((_, k) => (g0 < 0.03 * height ? gap[k] < g0 + Math.max(0.07 * span, 0.008 * height) : P[k][2] < lo + 0.15 * (hi - lo)));
    const d = new Map(f.v.map((i) => [i, Infinity]));
    let front = roots; for (const i of roots) d.set(i, 0);
    while (front.length > 0) { const next = new Set(); for (const i of front) for (const [j, e] of near.get(i)) if (d.get(i) + e < d.get(j) - 1e-6) { d.set(j, d.get(i) + e); next.add(j); } front = [...next]; }
    f.long = Math.max(...[...d.values()].filter(Number.isFinite), 1e-3);
    for (const i of f.v) { reach[i] = Number.isFinite(d.get(i)) ? d.get(i) / f.long : 1; length[i] = f.long / height; }
  }

  const byte = (x) => Math.round(clamp(x) * 255);
  const fire = new Uint8Array(n * 4);
  const rgb = Float32Array.from(mesh.rgb);
  for (let i = 0; i < n; i++) if (burns[i]) { fire.set([255, byte(reach[i]), byte(length[i]), byte(mesh.at[i])], i * 4); rgb.set(tint[mesh.ramp[i]], i * 3); }

  // the loose licks: spread over each flame by its surface, more of them low down
  const out = { ...mesh, pos: Array.from(mesh.pos), nrm: Array.from(mesh.nrm), idx: Array.from(mesh.idx), rgb: Array.from(rgb), glow: Array.from(mesh.glow), skin: mesh.skin.slice(), fire: Array.from(fire) };
  const wish = flames.map((f) => {
    f.size = clamp(0.36 * Math.sqrt(f.long / height) ** 1.25 * (def.size ?? 1), 0.04, 0.17);
    f.area = f.tris.map(([a, b, c]) => { const [p, q, r] = [at(a), at(b), at(c)]; const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; return (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2) * (1.15 - 0.85 * (reach[a] + reach[b] + reach[c]) / 3); });
    f.all = f.area.reduce((a, b) => a + b, 0);
    return f.tris.length < 8 || def.still?.test(mesh.parts[partOf[f.v[0]]].name) ? 0 : clamp((1.3 * f.all) / (height * f.size) ** 2, 1.2, 40) * (def.licks ?? 1);
  });
  const trim = Math.min(1, MOST / Math.max(1, wish.reduce((a, b) => a + b, 0)));
  let licks = 0; let seed = 1;
  flames.forEach((f, k) => {
    const want = wish[k] * trim; const count = Math.floor(want) + (rand(seed++) < want % 1 ? 1 : 0);
    for (let c = 0; c < count; c++) {
      let x = ((c + rand(seed++)) / count) * f.all; let t = 0;
      while (t < f.area.length - 1 && (x -= f.area[t]) > 0) t++;
      const w = [rand(seed++), rand(seed++), rand(seed++)]; const tri = f.tris[t];
      const m = tri[w.indexOf(Math.max(...w))]; const sum = w[0] + w[1] + w[2] || 1;
      const size = f.size * (0.72 + 0.56 * rand(seed++));
      const nn = [0, 1, 2].map((a) => mesh.nrm[m * 3 + a]);
      const p = [0, 1, 2].map((a) => tri.reduce((s, i, j) => s + (w[j] / sum) * mesh.pos[i * 3 + a], 0) - 0.12 * size * height * nn[a]);
      const phase = Math.round(((licks * 0.618034) % 1) * 255);
      const from = out.pos.length / 3;
      for (const [cx, cy] of [[0, 0], [255, 0], [255, 255], [0, 255]]) {
        out.pos.push(...p); out.nrm.push(...nn); out.rgb.push(...tint[mesh.ramp[m]]); out.glow.push(0); out.skin.push(mesh.skin[m]);
        out.fire.push(Math.max(1, Math.round((size / LICK_MAX) * LICK_STEPS)), phase, cx, cy);
      }
      out.idx.push(from, from + 1, from + 2, from, from + 2, from + 3);
      licks++;
    }
  });
  out.triangles = out.idx.length / 3;
  out.burning = { flames: flames.length, vertices: near.size, licks, long: Math.max(...flames.map((f) => f.long / height)) };
  return out;
}
