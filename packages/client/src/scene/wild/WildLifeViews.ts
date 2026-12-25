/**
 * The wild Ewamon of the loaded zone, drawn (client IMPLEMENTATION-NOTES "Wild lives"): `WildSim` says where they are and what they do, this
 * gives the groups near the trainer bodies, up to what the machine can carry.
 *
 * What it costs is held down here. Whole groups get bodies, the nearest first, up to a number that depends on the preset and falls by itself
 * while frames are slow (`cap`). A body out of the picture is hidden and does not step its clips; one far off steps them every second, third or
 * fourth frame. Nothing is made while a battle, a scene, a hall or the arena is on. The map is read a few rows a frame after the zone loads.
 */
import { Frustum, Matrix4, Sphere } from 'three/webgpu';
import type { Group, PerspectiveCamera } from 'three/webgpu';
import { ambientFor, interiorFootprintAt, staticsFor, wildlifeFor, zonePlan } from '@ewa/content';
import type { SightId, ZoneDef, ZoneId } from '@ewa/content';
import { SkyShadow } from '@ewa/render';
import type { BillboardPool, CreatureBillboard } from '@ewa/render';
import { species as speciesDef } from '../../data/content';
import { sideFor } from '../creatureTextures';
import type { SpriteLease } from '../creatureTextures';
import type { StandingDeps } from '../standingCreature';
import type { Member, WildGroup, WildSound, WildWorld } from './group';
import { HabitatScan } from './habitat';
import { Herd } from './herd';
import { Serpent } from './sights';
import { WildSim } from './sim';
import { Run, Soar, UtopiaSim } from './utopia';

export const WILD_VIEW = Object.freeze({
  /** bodies at a time by preset; with slow frames (ms between them, smoothed) down to the shares after it */
  max: { low: 10, medium: 14, high: 18, ultra: 22 } as Readonly<Record<string, number>>,
  slowMs: [62, 84] as const, slowK: [0.7, 0.45] as const,
  /** a group gets bodies this near (m), and keeps them a little further */
  drawM: { low: 50, medium: 58, high: 66, ultra: 72 } as Readonly<Record<string, number>>, keepM: 8,
  /** past these a body steps its clips every 2nd, 3rd, 4th frame (m) */
  rateM: [15, 26, 38] as const,
  /** this near to the lens a body throws a shadow of its own; further off the disc at its feet does (m) */
  shadowM: 17,
  /** who has a body is looked at this often (s) */
  sortS: 0.4,
  /** the same kind of sound at most this often (s) */
  soundS: 0.7,
  /**
   * The lookout on the Ascent: it whistles for the player once a visit, when they come within `hailM` of it, and for another trainer who arrives,
   * for the same one once in `againS`, and never twice within `restS`, however many come. It carries `whistleM`.
   */
  hail: { hailM: [14, 30] as const, againS: 600, restS: 75, whistleM: 72 },
  /** Ewa Utopia (`utopia.ts`): seen from afar, so far off; fewer bodies, since the roaming ones have theirs too, and of a group
   *  no more than `of`, so that there is one in the air and one on the ground */
  utopia: { max: { low: 6, medium: 9, high: 13, ultra: 16 } as Readonly<Record<string, number>>, of: { low: 3, medium: 4, high: 5, ultra: 6 } as Readonly<Record<string, number>>, drawM: { low: 120, medium: 145, high: 170, ultra: 185 } as Readonly<Record<string, number>>,
    /** one out of the picture counts as this much further off (m) */ behindM: 50 },
});

export interface WildLifeDeps {
  readonly standing: StandingDeps;
  readonly parent: Group;
  readonly decals: Pick<BillboardPool, 'decalGeometry' | 'decalMaterial'>;
  camera(): PerspectiveCamera;
  quality(): string;
  passable(x: number, z: number): boolean;
  onWater(x: number, z: number): boolean;
  /** what one of them does that is heard, at (x, y, z) (audio/worldSound.ts gives it its sound) */
  sound(what: WildSound, speciesId: string, x: number, y: number, z: number): void;
  /** one of the sights was seen */
  onSight(id: SightId): void;
  /** a group ran from the player because they ran */
  onNoise(): void;
}

/** What World3D knows this frame; written over every frame. */
export interface WildFrame {
  x: number; z: number; pace: number; sneaking: boolean;
  /** the Ewamon behind the player (NaN none) and its species */
  fx: number; fz: number; lead: string | null;
  hour: number; weather: string;
  /** how high over the ground the player flies (m; 0 on foot) */
  alt: number;
  /** false in a hall, a battle, a scene, the arena */
  shown: boolean;
  /** photo mode: they hold still for it */
  still: boolean;
  flags: ReadonlySet<string>;
}

interface Body { readonly bb: CreatureBillboard; lease: SpriteLease | null; readonly h: number; grow: number; shown: boolean; pale: boolean }
interface Shown { readonly group: WildGroup; readonly bodies: (Body | null)[]; d: number }

const SIDE = sideFor('static');
const _f = new Frustum(); const _m = new Matrix4(); const _ball = new Sphere();

export class WildLifeViews {
  private sim: WildSim | UtopiaSim | null = null;
  private scan: HabitatScan | null = null;
  private zone: ZoneDef | null = null;
  private readonly out: Shown[] = [];
  private readonly world: WildWorld;
  private shadow: SkyShadow | null = null;
  private sortIn = 0; private slow = 16; private t = 0; private lx = Number.NaN; private lz = 0;
  private readonly heard = new Map<string, number>();
  /** the whistle: whether it has gone for the player this visit, when it last went, and who it has gone for when (s) */
  private greeted = false; private hailedAt = -1e9; private readonly hailed = new Map<string, number>();
  private readonly inPicture = (x: number, z: number, lift: number): boolean => { _ball.center.set(x, this.d.standing.height(x, z) + lift + 0.5, z); _ball.radius = 0.6; return _f.intersectsSphere(_ball); };
  /** off: nobody is made and nothing is spent (the dev handle's before and after) */
  enabled = true;

  constructor(private readonly d: WildLifeDeps) {
    this.world = { px: 0, pz: 0, pace: 0, sneaking: false, dx: 0, dz: 1, lookX: 0, lookZ: 1, fx: Number.NaN, fz: Number.NaN, hour: 12, weather: 'none', passable: (x, z) => this.free(x, z), onWater: (x, z) => d.onWater(x, z), sound: (s, x, z, sp) => this.sound(s, x, z, sp) };
  }

  /** Ground of theirs: what a trainer can walk on, outside the halls that lie in the zone's outer band. */
  private free(x: number, z: number): boolean { return this.d.passable(x, z) && (this.zone === null || interiorFootprintAt(this.zone.id as ZoneId, x, z) === null); }

  onZone(z: ZoneDef | null): void {
    this.clear();
    if (z === null || (wildlifeFor(z.id).length === 0 && z.id !== 'ewa_utopia')) return;
    this.zone = z;
  }

  /** the sights this save has seen (`seen:sight:<id>`) */
  setSeen(ids: ReadonlySet<string>): void { this.seen = ids; if (this.sim instanceof WildSim) this.sim.seen = ids; }
  private seen: ReadonlySet<string> = new Set();

  frame(dtMs: number, s: WildFrame): void {
    const z = this.zone;
    if (z === null) return;
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    this.t += dt;
    if (dtMs > 0 && dtMs < 250) this.slow += (dtMs - this.slow) * (1 - Math.exp(-dt / 1.5));
    if (!s.shown || !this.enabled) { this.hide(); return; }
    if (this.sim === null && !this.read(z)) return;
    const sim = this.sim; if (sim === null) return;
    const w = this.world;
    // the way they last went, out of their own steps
    if (Number.isFinite(this.lx)) { const dx = s.x - this.lx; const dz = s.z - this.lz; const l = Math.hypot(dx, dz); if (l > 1e-3 && l < 3) { const k = Math.min(1, dt * 7); w.dx += (dx / l - w.dx) * k; w.dz += (dz / l - w.dz) * k; const n = Math.hypot(w.dx, w.dz) || 1; w.dx /= n; w.dz /= n; } }
    this.lx = s.x; this.lz = s.z;
    w.px = s.x; w.pz = s.z; w.pace = s.pace; w.sneaking = s.sneaking; w.fx = s.fx; w.fz = s.fz; w.hour = s.hour; w.weather = s.weather; w.alt = s.alt;
    if (sim instanceof WildSim) sim.setLead(s.lead);
    const cam = this.d.camera(); _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const e = cam.matrixWorld.elements; const fl = Math.hypot(e[8]!, e[10]!); if (fl > 1e-3) { w.lookX = -e[8]! / fl; w.lookZ = -e[10]! / fl; }
    if (!s.still) sim.step(dt, w, s.flags, this.inPicture);
    if (!this.greeted && !s.still && sim instanceof WildSim) this.greet(sim, w);
    this.sortIn -= dt;
    if (this.sortIn <= 0) { this.sortIn = WILD_VIEW.sortS; this.share(sim, s); }
    const ex = cam.matrixWorld.elements[12]!; const ez = cam.matrixWorld.elements[14]!;
    for (let i = 0; i < this.out.length; i++) { const o = this.out[i]!; for (let j = 0; j < o.bodies.length; j++) { const b = o.bodies[j]; if (b != null) this.draw(b, o.group.m[j]!, dt, ex, ez, s.still); } }
    const sight = sim.sight;
    if (sight instanceof Serpent) {
      if (this.shadow === null) { this.shadow = new SkyShadow(this.d.decals); this.d.parent.add(this.shadow.object); }
      this.shadow.place(sight.shadow.x, sight.shadow.z, sight.shadow.yaw, sight.shadow.k, this.t, this.d.standing.height);
    } else if (this.shadow !== null) { this.shadow.dispose(); this.shadow = null; }
  }

  /** Another trainer has come into the zone, at (x, z): whoever keeps a lookout here hears of it (or is out of earshot, or has just whistled). */
  arrived(id: string, x: number, z: number): void {
    const H = WILD_VIEW.hail; const sim = this.sim;
    if (!(sim instanceof WildSim) || !this.enabled || this.t - this.hailedAt < H.restS || this.t - (this.hailed.get(id) ?? -1e9) < H.againS) return;
    if (!sim.hail(x, z, this.world)) return;
    this.hailedAt = this.t; this.hailed.set(id, this.t);
  }
  /** The player themselves, the first time they come near on this visit. */
  private greet(sim: WildSim, w: WildWorld): void {
    const H = WILD_VIEW.hail;
    for (const p of sim.places) {
      const g = p.group; if (!p.out || !(g instanceof Herd) || g.lead === null || g.near < H.hailM[0] || g.near > H.hailM[1]) continue;
      if (g.hail(w.px, w.pz)) { this.greeted = true; this.hailedAt = this.t; }
    }
  }

  /** How many bodies the machine gets now. */
  get cap(): number {
    const V = WILD_VIEW; const max = (this.sim instanceof UtopiaSim ? V.utopia.max : V.max)[this.d.quality()] ?? 13;
    return Math.max(3, Math.round(max * (this.slow > V.slowMs[1] ? V.slowK[1] : this.slow > V.slowMs[0] ? V.slowK[0] : 1)));
  }

  /** Begins a sight now if it can (the dev handle). */
  begin(id: SightId): boolean { const s = this.sim; if (!(s instanceof WildSim)) return false; s.sight = null; return s.begin(id, this.world, this.inPicture); }

  /** Who is about (tests, the dev handle). */
  list(): { readonly kind: string; readonly species: string; readonly mood: string; readonly out: boolean; readonly x: number; readonly z: number; readonly near: number; readonly bodies: number }[] {
    const s = this.sim; if (s === null) return [];
    const row = (g: WildGroup, kind: string, out: boolean): { kind: string; species: string; mood: string; out: boolean; x: number; z: number; near: number; bodies: number } => ({ kind, species: g.species, mood: `${g.mood}${'act' in g ? `/${String((g as { act: unknown }).act)}` : ''}`, out, x: Math.round(g.cx * 10) / 10, z: Math.round(g.cz * 10) / 10, near: Math.round(g.near * 10) / 10, bodies: this.out.find((o) => o.group === g)?.bodies.filter((b) => b !== null).length ?? 0 });
    return [...s.places.map((p) => row(p.group, p.row.kind, p.out)), ...(s.sight === null ? [] : [row(s.sight, `sight:${s.sight.id}`, true)])];
  }
  get bodies(): number { let n = 0; for (const o of this.out) for (const b of o.bodies) if (b !== null) n++; return n; }

  clear(): void {
    for (const o of this.out) this.drop(o);
    this.out.length = 0; this.shadow?.dispose(); this.shadow = null; this.sim = null; this.scan = null; this.zone = null; this.lx = Number.NaN; this.greeted = false;
  }

  // ---- the map ----

  private read(z: ZoneDef): boolean {
    if (z.id === 'ewa_utopia') { this.sim = new UtopiaSim(zonePlan(z.id).roads, z.layoutSeed + Math.floor(Date.now() / 86_400_000) * 977); this.sortIn = 0; return true; }
    this.scan ??= new HabitatScan(zonePlan(z.id as ZoneId), (x, y) => this.free(x, y), (x, y) => this.d.onWater(x, y), [...z.npcs, ...z.trainers, ...z.warps, ...z.items, ...z.lore, ...staticsFor(z.id as ZoneId), ...ambientFor(z.id)]);
    if (!this.scan.step()) return false;
    this.sim = new WildSim(z.id, this.scan.done!, (z.layoutSeed ^ 0x51f15e) + Math.floor(Date.now() / 86_400_000) * 977);
    this.sim.seen = this.seen; this.sim.onSeen = (id) => this.d.onSight(id); this.sim.onNoise = () => this.d.onNoise();
    this.scan = null; this.sortIn = 0;
    return true;
  }

  // ---- who has a body ----

  private share(sim: WildSim | UtopiaSim, s: WildFrame): void {
    const V = WILD_VIEW; const far = (sim instanceof UtopiaSim ? V.utopia.drawM : V.drawM)[this.d.quality()] ?? 58; const want: { g: WildGroup; d: number }[] = [];
    for (const p of sim.places) {
      if (!p.out) continue;
      // in Ewa Utopia who is in the picture goes first: they are there to be seen
      const g = p.group; const d = Math.hypot(g.cx - s.x, g.cz - s.z) + (sim instanceof UtopiaSim && !this.inPicture(g.cx, g.cz, g.m[0]!.lift) ? V.utopia.behindM : 0); const has = this.out.some((o) => o.group === g);
      // the ones it has count as a little nearer: two groups as far off do not take turns
      if (d < far + (has ? V.keepM : 0)) want.push({ g, d: has ? d - V.keepM : d });
    }
    want.sort((a, b) => a.d - b.d);
    if (sim.sight !== null) want.unshift({ g: sim.sight, d: 0 });
    const some = sim instanceof UtopiaSim ? V.utopia.of[this.d.quality()] ?? 4 : Infinity;
    if (sim instanceof UtopiaSim) { const run = want.findIndex((o) => o.g instanceof Run); if (run > 0) want.unshift(want.splice(run, 1)[0]!); const air = want.findIndex((o) => o.g instanceof Soar); if (air > 0) want.unshift(want.splice(air, 1)[0]!); }
    let left = this.cap; const keep = new Set<WildGroup>();
    for (const { g } of want) { const n = Math.min(some, g.m.length); if (n > left && keep.size > 0) continue; keep.add(g); left -= Math.min(n, left); }
    for (let i = this.out.length - 1; i >= 0; i--) if (!keep.has(this.out[i]!.group)) { this.drop(this.out[i]!); this.out.splice(i, 1); }
    for (const g of keep) if (!this.out.some((o) => o.group === g)) this.out.push(this.make(g, s, some));
  }

  private make(g: WildGroup, s: WildFrame, some: number): Shown {
    const st = this.d.standing; const bodies: (Body | null)[] = []; const d = Math.hypot(g.cx - s.x, g.cz - s.z);
    g.m.forEach((m, i) => {
      const id = m.species ?? g.species; const desc = i >= some ? null : bodies.length < this.cap || g.kind !== 'herd' ? st.descriptor(id, `wild:${this.zone!.id}:${g.kind}:${g.species}:${i}`) : null;
      if (desc === null) { bodies.push(null); return; }
      const bb = st.acquire(desc);
      bb.setFacing(SIDE); bb.setHeading(m.yaw); bb.setPosition(m.x, st.height(m.x, m.z) + m.lift, m.z); bb.object.visible = false; bb.setRigAwake(false);
      this.d.parent.add(bb.object);
      // one that turns up near by grows out of nothing in a moment instead of standing there at once
      bodies.push({ bb, lease: st.models() ? null : st.leaseSprites(id, SIDE), h: speciesDef(id)?.heightM ?? 1, grow: d < 34 ? 0 : 1, shown: false, pale: false });
    });
    return { group: g, bodies, d };
  }
  private drop(o: Shown): void { for (const b of o.bodies) if (b !== null) { b.bb.object.removeFromParent(); b.bb.dispose(); b.lease?.release(); } }

  private draw(b: Body, m: Member, dt: number, ex: number, ez: number, still: boolean): void {
    const V = WILD_VIEW; const bb = b.bb; const y = this.d.standing.height(m.x, m.z);
    if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 3.2);
    const h = b.h * m.size; _ball.center.set(m.x, y + m.lift + h * 0.5, m.z); _ball.radius = h * 1.1 + 0.4;   // its shadow with it
    const on = _f.intersectsSphere(_ball);
    if (on !== b.shown) { b.shown = on; bb.object.visible = on; bb.setRigAwake(on); }
    if (m.pose !== null) { if (on && !still) bb.setPose(m.pose, m.poseMs); m.pose = null; }
    // a card has no clips of its own: it hops for it
    if (m.clip !== null) { if (on && !still && bb.rigPlayer?.play(m.clip) !== true) bb.setPose('celebrate', 900); m.clip = null; }
    if (!on) return;
    const d = Math.hypot(m.x - ex, m.z - ez);
    bb.setRigRate(d < V.rateM[0] || h > 2.6 ? 1 : d < V.rateM[1] ? 2 : d < V.rateM[2] ? 3 : 4);
    bb.setCasts(d < V.shadowM);
    bb.setSizeMul(Math.max(0.02, m.size * b.grow));
    bb.setPosition(m.x, y + m.lift, m.z); bb.setAloft(m.lift); bb.setHeading(m.yaw); bb.setRest(m.nod, m.crouch); bb.setFlying(m.flying);
    if (m.lit > 0) { bb.setRimColor(1.5 * m.lit, 1.15 * m.lit, 0.62 * m.lit); bb.setGlow(0.16 * m.lit); b.pale = true; } else if (b.pale) { bb.refreshTypeColor(); bb.setGlow(0); b.pale = false; }
  }

  private hide(): void {
    this.lx = Number.NaN;
    if (this.shadow !== null) { this.shadow.dispose(); this.shadow = null; }
    if (!this.enabled && this.out.length > 0) { for (const o of this.out) this.drop(o); this.out.length = 0; return; }
    for (const o of this.out) for (const b of o.bodies) if (b !== null && b.shown) { b.shown = false; b.bb.object.visible = false; b.bb.setRigAwake(false); }
  }

  private sound(s: WildSound, x: number, z: number, species: string): void {
    if (Math.hypot(x - this.world.px, z - this.world.pz) > (s === 'whistle' ? WILD_VIEW.hail.whistleM : 34) && s !== 'wings') return;
    // a cry is rare: the same kind of creature calls now and then, not all day
    const key = `${s}:${species}`;
    if (this.t - (this.heard.get(key) ?? -99) < (s === 'warn' ? 9 : s === 'stir' ? 5 : WILD_VIEW.soundS)) return;
    this.heard.set(key, this.t);
    this.d.sound(s, species, x, this.d.standing.height(x, z) + 0.4, z);
  }
}
