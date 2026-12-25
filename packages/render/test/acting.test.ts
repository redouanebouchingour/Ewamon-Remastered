/**
 * §10.7.11 people acting in a cutscene (stage/acting.ts, stage/face.ts) on the shipped bodies and the shipped acting clips (node, no GPU): the
 * smallest person, a giant in armour, one in a long coat and the one who carries a staff. Moods, mouth, blink, looks and clips; feet on the ground on every body;
 * the pose at a time does not depend on how the clock got there; and an actor let go of is exactly as before.
 */
import { readFileSync } from 'node:fs';
import { PERSON_CLIPS } from '@ewa/content';
import { beforeAll, describe, expect, it } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Quaternion, Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { splitClips } from '../src/sprites/creatureRig.js';
import { ACTING, parseActing } from '../src/stage/acting.js';
import { CharacterPool } from '../src/stage/actors.js';
import { MOODS } from '../src/stage/face.js';
import { bodiesOf, parseCharacterSet, type CharacterSource, type ShapeTemplate } from '../src/stage/looks.js';
import type { StageMood } from '../src/stage/scenePlayer.js';

const DIR = new URL('../../client/public/people/', import.meta.url);
const json = (f: string): unknown => JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
const SET = parseCharacterSet(json('people.json'))!;
const CLIPS = parseActing(json('acting.json'))!;
const CHILD = 'casual3_male'; const GIANT = 'knight_male'; const COAT = 'old_classy_female'; const STAFF = 'starcounter';
const SHARED = ['talk_a', 'talk_b', 'point', 'sit', 'kneel', 'look_up', 'hand_over', 'bow', 'shocked', 'crouch'];
/** What townsfolk do (client scene/folk/). */
const FOLK = ['bench', 'sweep'];
const LOW = ['sit', 'kneel', 'crouch'];

const shapes = new Map<string, ShapeTemplate>();
beforeAll(async () => {
  await MeshoptDecoder.ready;
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  for (const look of [CHILD, GIANT, COAT, STAFF]) {
    const id = SET.looks[look]!; const b = readFileSync(new URL(SET.models[id]!.url, DIR));
    const g = await loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, '');
    g.scene.updateMatrixWorld(true);
    shapes.set(id, { id, scene: g.scene, bodies: bodiesOf(g.scene), clips: splitClips(g.animations) });
  }
}, 30_000);

const source = (over: Partial<CharacterSource> = {}): CharacterSource => ({ set: async () => SET, shape: async (id) => shapes.get(id) ?? null, acting: async () => CLIPS, dispose: () => undefined, ...over });
async function stage(looks: readonly string[], src = source()): Promise<{ pool: CharacterPool; bone: (look: string, n: string) => Object3D; run: (frames: number, each?: (i: number) => void) => void }> {
  const pool = new CharacterPool({ harvestLevel: uniform(0), source: src });
  await pool.preloadLooks(looks);
  for (const [i, l] of looks.entries()) { pool.spawn(l, { look: l, name: '', guildTag: '', isLocal: false }); pool.setTransform(l, i * 3, 0, 0, false, false); }
  pool.update(16);
  const bone = (look: string, n: string): Object3D => { let f: Object3D | undefined; pool.meshOf(look)!.parent!.traverse((o) => { if (o.name === n) f ??= o; }); return f!; };
  const run = (frames: number, each?: (i: number) => void): void => { for (let i = 0; i < frames; i++) { each?.(i); pool.update(16); } };
  return { pool, bone, run };
}
/** Every joint of an actor, as one list of numbers. */
function pose(pool: CharacterPool, id: string): number[] {
  const out: number[] = [];
  pool.meshOf(id)!.parent!.traverse((o) => { if (!o.name.startsWith('scene_') && o.name !== 'ewa:scene-mouth') out.push(...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()); });
  return out;
}
const apart = (a: readonly number[], b: readonly number[]): number => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i]!)), 0);
const at = (o: Object3D): Vector3 => o.getWorldPosition(new Vector3());
/** The lips of the scene mouth (head units would need `k`: metres of the 1 m body here). */
const lips = (bone: (l: string, n: string) => Object3D, look: string): Vector3[] => [0, 1, 2, 3].map((i) => bone(look, `scene_lip${i}`).position.clone());
/** How high the corners stand over the upper lip. */
const smile = ([l, r, up]: Vector3[]): number => (l!.y + r!.y) / 2 - up!.y;
const gape = ([, , up, low]: Vector3[]): number => up!.y - low!.y;

describe('the shared clips', () => {
  it('cover every clip a scene can ask of a person, in one small file', () => {
    const own = new Set(shapes.get(SET.looks[CHILD]!)!.clips.map((c) => c.name));
    for (const c of PERSON_CLIPS) expect(own.has(c) || CLIPS.clips.has(c), c).toBe(true);
    expect([...CLIPS.clips.keys()].sort()).toEqual([...SHARED, ...FOLK].sort());
    expect(readFileSync(new URL('acting.json', DIR)).length).toBeLessThan(96 * 1024);
    for (const id of [...SHARED, ...FOLK]) { const c = CLIPS.clips.get(id)!; expect(c.loop[0]).toBeGreaterThanOrEqual(ACTING.fadeS); expect(c.loop[1]).toBeLessThan(c.seconds); expect(c.low).toBe(LOW.includes(id)); }
    expect(parseActing({ version: 2 })).toBeNull();
    expect(parseActing({ version: 1, rest: { up: [0, -1, 0], fore: [0, -1, 0] }, clips: { bad: { seconds: 1, frames: 3, loop: [0, 1], ch: ['q:nose'], data: '' } } })!.clips.size).toBe(0);
  });

  it('are the same at a time whether played to it or cut to it', async () => {
    for (const clip of [...SHARED, 'wave']) {
      // one stands idle as long (its own breathing goes on) and is thrown into the middle by one frame, the other plays to it
      const frames = 62; const c = await stage([COAT]); c.run(frames - 1); c.run(1, () => c.pool.setSceneClip(COAT, clip, frames * 0.016, false));
      const d = await stage([COAT]); d.run(frames, (i) => d.pool.setSceneClip(COAT, clip, (i + 1) * 0.016, false));
      for (const n of ['root', 'chest', 'upperarml', 'lowerarmr', 'upperlegl', 'lowerlegr', 'footl']) expect(apart([...c.bone(COAT, n).quaternion.toArray(), ...c.bone(COAT, n).position.toArray()], [...d.bone(COAT, n).quaternion.toArray(), ...d.bone(COAT, n).position.toArray()]), `${clip} ${n}`).toBeLessThan(1e-6);
      c.pool.dispose(); d.pool.dispose();
    }
  });

  it('close their loops, and a clip that ends leaves the person to themselves', async () => {
    const s = await stage([COAT]); const names = ['root', 'chest', 'head', 'upperarml', 'lowerarml', 'upperarmr', 'lowerarmr', 'upperlegr'];
    for (const id of SHARED) {
      const [from, to] = CLIPS.clips.get(id)!.loop; const see = (t: number): number[] => { s.run(1, () => s.pool.setSceneClip(COAT, id, t, true)); return names.flatMap((n) => s.bone(COAT, n).quaternion.toArray()); };
      see(from); expect(apart(see(to - 1e-3), see(to + 1e-3)), id).toBeLessThan(0.035);
      s.pool.setSceneClip(COAT, null, 0, false); s.run(40);
    }
    s.run(200, (i) => s.pool.setSceneClip(COAT, 'bow', i * 0.016, false));
    const free = await stage([COAT]); free.run(200 + SHARED.length * 43);
    expect(apart(names.flatMap((n) => s.bone(COAT, n).quaternion.toArray()), names.flatMap((n) => free.bone(COAT, n).quaternion.toArray()))).toBeLessThan(0.02);
    s.pool.dispose(); free.pool.dispose();
  });

  it('the townsfolk\'s close their loops too', async () => {
    const s = await stage([COAT]); const names = ['root', 'chest', 'head', 'upperarml', 'lowerarml', 'upperarmr', 'lowerarmr', 'upperlegr'];
    for (const id of FOLK) {
      const [from, to] = CLIPS.clips.get(id)!.loop; const see = (t: number): number[] => { s.run(1, () => s.pool.setSceneClip(COAT, id, t, true)); return names.flatMap((n) => s.bone(COAT, n).quaternion.toArray()); };
      see(from); expect(apart(see(to - 1e-3), see(to + 1e-3)), id).toBeLessThan(0.035);
    }
    s.pool.dispose();
  });

  it('keep the feet on the ground and the hips over it, on the smallest, the largest and the long coat', async () => {
    const looks = [CHILD, GIANT, COAT]; const s = await stage(looks);
    const stand = new Map(looks.map((l) => [l, { foot: at(s.bone(l, 'footl')).y, toe: at(s.bone(l, 'toesl')).y, hip: at(s.bone(l, 'upperlegl')).y }]));
    for (const id of [...SHARED, ...FOLK]) {
      const c = CLIPS.clips.get(id)!;
      for (let t = 0; t <= c.seconds; t += 0.1) {
        s.run(1, () => { for (const l of looks) s.pool.setSceneClip(l, id, t, false); });
        for (const l of looks) {
          const rest = stand.get(l)!; const tall = SET.models[SET.looks[l]!]!.heightM; const why = `${l} ${id} ${t.toFixed(1)}`;
          for (const side of ['l', 'r']) {
            expect(at(s.bone(l, `toes${side}`)).y, `${why} toes`).toBeGreaterThan(rest.toe - 0.03 * tall);
            expect(at(s.bone(l, `foot${side}`)).y, `${why} ankle`).toBeGreaterThan(rest.foot - 0.015 * tall);
            expect(at(s.bone(l, `lowerleg${side}`)).y, `${why} knee`).toBeGreaterThan(0.012 * tall);
          }
          // one foot at least is planted
          expect(Math.min(at(s.bone(l, 'footl')).y, at(s.bone(l, 'footr')).y), why).toBeLessThan(rest.foot + 0.03 * tall);
          expect(at(s.bone(l, 'upperlegl')).y, `${why} hips`).toBeGreaterThan(0.03 * tall);
        }
      }
    }
    // how low: by each body's own legs
    for (const [id, share] of [['sit', 0.2], ['kneel', 0.65], ['crouch', 0.55]] as const) {
      s.run(1, () => { for (const l of looks) s.pool.setSceneClip(l, id, CLIPS.clips.get(id)!.loop[0], false); });
      for (const l of looks) expect(at(s.bone(l, 'upperlegl')).y / stand.get(l)!.hip, `${l} ${id}`).toBeLessThan(share);
    }
    s.pool.dispose();
  });

  it('spare the hand that holds a staff, put it away when both are needed, and never take it to the face', async () => {
    const s = await stage([STAFF]);
    const idle = s.bone(STAFF, 'lowerarmr').quaternion.clone(); const free = s.bone(STAFF, 'lowerarml').quaternion.clone();
    s.run(1, () => s.pool.setSceneClip(STAFF, 'point', 1.2, false));
    expect(s.bone(STAFF, 'lowerarmr').quaternion.angleTo(idle)).toBeLessThan(0.05);
    expect(s.bone(STAFF, 'lowerarml').quaternion.angleTo(free)).toBeGreaterThan(0.3);    // the clip points with the free hand
    expect(s.pool.propOf(STAFF)).toBe(1);
    for (const id of ['sit', 'kneel', 'crouch', 'bow']) { s.run(1, () => s.pool.setSceneClip(STAFF, id, CLIPS.clips.get(id)!.loop[0], false)); expect(s.pool.propOf(STAFF), id).toBeLessThan(0.01); }
    s.pool.setSceneClip(STAFF, null, 0, false); s.run(60);
    expect(s.pool.propOf(STAFF)).toBe(1);
    s.pool.dispose();
  });

  it('an unknown clip, or one whose file is missing, stands attentive and never in a T', async () => {
    for (const src of [source(), source({ acting: async () => { throw new Error('404'); } })]) {
      const s = await stage([COAT], src);
      s.run(60, (i) => s.pool.setSceneClip(COAT, src.acting === undefined ? 'sit' : 'moonwalk', i * 0.016, true));
      expect(pose(s.pool, COAT).every((v) => Number.isFinite(v))).toBe(true);
      for (const side of ['l', 'r']) expect(at(s.bone(COAT, `lowerarm${side}`)).y).toBeLessThan(at(s.bone(COAT, `upperarm${side}`)).y);
      expect(at(s.bone(COAT, 'head')).y).toBeGreaterThan(at(s.bone(COAT, 'chest')).y);
      s.pool.dispose();
    }
  });
});

describe('the face', () => {
  it('has six moods that differ in brow, eye and mouth; only a glad one smiles', async () => {
    const looks = [CHILD, GIANT, COAT]; const s = await stage(looks); const seen = new Map<string, number[][]>();
    for (const mood of Object.keys(MOODS) as StageMood[]) {
      s.run(120, () => { for (const l of looks) s.pool.setSceneFace(l, mood, 0); });
      for (const l of looks) {
        const m = lips(s.bone, l); const k = m[0]!.x - m[1]!.x; const v = [smile(m) / k, gape(m) / k, s.bone(l, 'browL').position.y / k, 2 * Math.asin(s.bone(l, 'browL').quaternion.z), s.bone(l, 'eyeL').scale.y];
        const others = seen.get(l) ?? []; for (const o of others) expect(apart(v, o), `${l} ${mood}`).toBeGreaterThan(0.08);
        seen.set(l, [...others, v]);
        if (mood === 'glad') expect(smile(m)).toBeGreaterThan(0.1 * k); else expect(smile(m), `${l} ${mood}`).toBeLessThan(0.03 * k);
        expect(s.bone(l, 'mouth').scale.x).toBeLessThan(0.01);           // their painted smile is out of the way
      }
    }
    s.pool.dispose();
  });

  it('opens and shuts the mouth on top of the mood', async () => {
    const s = await stage([COAT]);
    for (const mood of ['sad', 'stern', 'glad'] as const) {
      s.run(60, () => s.pool.setSceneFace(COAT, mood, 0)); const shut = gape(lips(s.bone, COAT));
      s.run(30, () => s.pool.setSceneFace(COAT, mood, 1)); const open = gape(lips(s.bone, COAT));
      s.run(30, () => s.pool.setSceneFace(COAT, mood, 0));
      expect(open, mood).toBeGreaterThan(shut + 0.015);
      expect(gape(lips(s.bone, COAT))).toBeCloseTo(shut, 3);
    }
    s.pool.dispose();
  });

  it('blinks every few seconds, each at their own time, the same every run', async () => {
    const times = async (): Promise<number[][]> => {
      const s = await stage([COAT, CHILD]); const out: number[][] = [[], []]; const was = [false, false];
      s.run(1250, (i) => { for (const [q, l] of [COAT, CHILD].entries()) { s.pool.setSceneFace(l, 'neutral', 0); const shut = s.bone(l, 'eyeL').scale.y < 0.3; if (shut && !was[q]) out[q]!.push(i); was[q] = shut; } });
      s.pool.dispose(); return out;
    };
    const a = await times(); expect(a).toEqual(await times());
    for (const l of a) { expect(l.length).toBeGreaterThanOrEqual(3); expect(l.length).toBeLessThanOrEqual(12); }
    expect(a[0]).not.toEqual(a[1]);
  });
});

describe('the look', () => {
  /** Where the head looks: yaw and pitch (degrees, up positive). */
  const facing = (o: Object3D): [number, number] => { const v = new Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new Quaternion())); return [(Math.atan2(v.x, v.z) * 180) / Math.PI, (Math.asin(v.y) * 180) / Math.PI]; };

  it('turns the head to the point, smoothly, no farther than 65 and 30 degrees, and back', async () => {
    const s = await stage([COAT]); const head = s.bone(COAT, 'head'); s.run(5, () => s.pool.setSceneFace(COAT, 'neutral', 0)); const rest = facing(head);
    let last = rest[0]; let most = 0;
    s.run(90, () => { s.pool.setSceneLook(COAT, new Vector3(3, 1.4, 3)); const y = facing(head)[0]; most = Math.max(most, Math.abs(y - last)); last = y; });
    const eye = at(s.bone(COAT, 'eyeL')).add(at(s.bone(COAT, 'eyeR'))).multiplyScalar(0.5);
    expect(Math.abs(facing(head)[0] - (Math.atan2(3 - eye.x, 3 - eye.z) * 180) / Math.PI)).toBeLessThan(0.6); expect(most).toBeLessThan(6);
    const chest = facing(s.bone(COAT, 'chest'))[0]; expect(chest).toBeGreaterThan(2); expect(chest).toBeLessThan(25);
    for (const p of [new Vector3(-9, 1.4, -4), new Vector3(9, 1.4, -4), new Vector3(0, 30, 2), new Vector3(0, -20, 2)]) {
      s.run(120, () => s.pool.setSceneLook(COAT, p)); const [y, p2] = facing(head);
      expect(Math.abs(y)).toBeLessThan(66); expect(Math.abs(p2)).toBeLessThan(31);
      if (Math.abs(p.x) > 1) expect(Math.sign(y)).toBe(Math.sign(p.x)); else expect(Math.sign(p2)).toBe(Math.sign(p.y - 1.4));
    }
    s.run(120, () => s.pool.setSceneLook(COAT, null));
    expect(Math.abs(facing(head)[0] - rest[0])).toBeLessThan(2);
    s.pool.dispose();
  });

  it('lets the eyes go first', async () => {
    const s = await stage([COAT]); s.run(20, () => s.pool.setSceneFace(COAT, 'neutral', 0)); const x = s.bone(COAT, 'eyeL').position.x;
    s.run(5, () => s.pool.setSceneLook(COAT, new Vector3(3, 1.4, 3))); const early = s.bone(COAT, 'eyeL').position.x - x;
    s.run(120, () => s.pool.setSceneLook(COAT, new Vector3(3, 1.4, 3)));
    expect(early).toBeGreaterThan(0.001); expect(s.bone(COAT, 'eyeL').position.x - x).toBeLessThan(early);
    s.pool.dispose();
  });
});

describe('letting go', () => {
  it('eases out to exactly the body that never was in a scene', async () => {
    const [a, b] = [await stage([COAT, CHILD]), await stage([COAT, CHILD])]; const all = [COAT, CHILD];
    const scene = (i: number): void => { for (const l of all) { a.pool.setSceneClip(l, 'crouch', i * 0.016, true); a.pool.setSceneFace(l, 'sad', 0.6); a.pool.setSceneLook(l, new Vector3(2, 0.4, 2)); } };
    a.run(120, scene); b.run(120);
    expect(apart(pose(a.pool, COAT), pose(b.pool, COAT))).toBeGreaterThan(0.2);
    for (const l of all) a.pool.clearScene(l);
    a.run(1); b.run(1); expect(apart(pose(a.pool, COAT), pose(b.pool, COAT))).toBeGreaterThan(0.1);      // not at a stroke
    a.run(200); b.run(200);
    for (const l of all) { expect(apart(pose(a.pool, l), pose(b.pool, l)), l).toBeLessThan(1e-6); expect(a.pool.meshOf(l)!.parent!.getObjectByName('ewa:scene-mouth')!.visible).toBe(false); }
    a.pool.dispose(); b.pool.dispose();
  });

  it('does not drift: a thousand frames held on one pose stay on it', async () => {
    const s = await stage([GIANT]); const hold = (): void => { s.pool.setSceneClip(GIANT, 'kneel', 2, false); s.pool.setSceneFace(GIANT, 'stern', 0); s.pool.setSceneLook(GIANT, new Vector3(1, 1, 3)); };
    // 4 s is the idle's own loop: the breathing under the clip is at the same place again
    s.run(250, hold); const first = ['root', 'chest', 'head', 'upperarml', 'lowerlegr', 'footr', 'browL'].map((n) => [...s.bone(GIANT, n).quaternion.toArray(), ...s.bone(GIANT, n).position.toArray()]);
    s.run(1000, hold);
    ['root', 'chest', 'head', 'upperarml', 'lowerlegr', 'footr', 'browL'].forEach((n, i) => expect(apart([...s.bone(GIANT, n).quaternion.toArray(), ...s.bone(GIANT, n).position.toArray()], first[i]!), n).toBeLessThan(2e-3));
    s.pool.dispose();
  });

  it('a despawn in the middle of a scene hands on a clean body', async () => {
    const [a, b] = [await stage([COAT]), await stage([COAT])];
    a.run(60, (i) => { a.pool.setSceneClip(COAT, 'sit', i * 0.016, false); a.pool.setSceneFace(COAT, 'shocked', 1); });
    for (const s of [a, b]) { s.pool.despawn(COAT); s.pool.spawn('next', { look: COAT, name: '', guildTag: '', isLocal: false }); s.run(30); }
    expect(apart(pose(a.pool, 'next'), pose(b.pool, 'next'))).toBeLessThan(1e-6);
    a.pool.dispose(); b.pool.dispose();
  });

  it('costs an actor outside a scene nothing', async () => {
    let asked = 0; const s = await stage([COAT], source({ acting: async () => { asked++; return CLIPS; } })); const before = asked;
    const pool = new CharacterPool({ harvestLevel: uniform(0), source: source({ acting: async () => { asked++; return CLIPS; } }) }); await pool.ready;
    pool.spawn('a', { look: COAT, name: '', guildTag: '', isLocal: false }); for (let i = 0; i < 12; i++) await Promise.resolve();
    pool.setSceneClip('a', null, 0, false); pool.setSceneLook('a', null); pool.clearScene('a'); pool.update(16);
    const rig = (pool as unknown as { byId: Map<string, { scene: unknown; inst: { acting: unknown } }> }).byId.get('a')!;
    expect(rig.scene).toBeNull(); expect(rig.inst.acting).toBeNull(); expect(asked).toBe(before);
    s.pool.dispose(); pool.dispose();
  });
});

describe('a listener', () => {
  const NOTHING = { nod: 0, lean: 0, start: 0 };
  it('shifts their weight and starts with both feet where they stood, on every build', async () => {
    const looks = [CHILD, GIANT, COAT]; const s = await stage(looks);
    const feet = (l: string): Vector3[] => ['footl', 'footr'].map((n) => at(s.bone(l, n)));
    s.run(30, () => { for (const l of looks) s.pool.setSceneListen(l, NOTHING); });
    const before = new Map(looks.map((l) => [l, { feet: feet(l), hip: at(s.bone(l, 'root')), head: at(s.bone(l, 'head')) }]));
    for (const l of [{ ...NOTHING, lean: 1 }, { ...NOTHING, lean: -1 }, { ...NOTHING, start: 1 }]) {
      s.run(60, () => { for (const q of looks) s.pool.setSceneListen(q, l); });
      for (const q of looks) {
        const b = before.get(q)!; const tall = SET.models[SET.looks[q]!]!.heightM;
        feet(q).forEach((f, i) => expect(f.distanceTo(b.feet[i]!), `${q} ${JSON.stringify(l)}`).toBeLessThan(0.02 * tall));
        const over = (at(s.bone(q, 'root')).x - b.hip.x) / tall;
        if (l.lean !== 0) { expect(over * l.lean).toBeGreaterThan(0.015); expect(over * l.lean).toBeLessThan(0.08); }
        else expect(at(s.bone(q, 'head')).z).toBeLessThan(b.head.z - 0.01 * tall);
      }
    }
    s.pool.dispose();
  });

  it('nods over a look, which would take it out again, and is themselves afterwards', async () => {
    const s = await stage([CHILD, COAT]);
    const down = (l: string): number => -new Vector3(0, 0, 1).applyQuaternion(s.bone(l, 'head').getWorldQuaternion(new Quaternion())).y;
    const eye = new Vector3(0, 1.3, 3);
    s.run(60, () => { s.pool.setSceneLook(CHILD, eye); s.pool.setSceneListen(CHILD, NOTHING); });
    const level = down(CHILD);
    s.run(30, () => { s.pool.setSceneLook(CHILD, eye); s.pool.setSceneListen(CHILD, { ...NOTHING, nod: 0.19 }); });
    expect(Math.asin(down(CHILD)) - Math.asin(level)).toBeCloseTo(0.19, 1);
    s.run(60, () => { s.pool.setSceneLook(CHILD, eye); s.pool.setSceneListen(CHILD, NOTHING); });
    expect(down(CHILD)).toBeCloseTo(level, 1);
    s.pool.clearScene(CHILD);
    s.run(180);
    const rig = (s.pool as unknown as { byId: Map<string, { scene: unknown }> }).byId.get(CHILD)!;
    expect(rig.scene).toBeNull();
    s.pool.dispose();
  });
});

describe('sizes', () => {
  it('a person is as tall as the manifest says, a child\'s eyes stand lower', async () => {
    const s = await stage([CHILD, GIANT]);
    expect(s.pool.heightOf(CHILD)).toBe(SET.models.apprentice!.heightM);
    expect(s.pool.heightOf('nobody')).toBeNull();
    expect(s.pool.sizeOf(CHILD)!.eyeM).toBeLessThan(s.pool.sizeOf(GIANT)!.eyeM - 0.3);
    const eye = at(s.bone(GIANT, 'eyeL')).y; expect(Math.abs(eye - s.pool.sizeOf(GIANT)!.eyeM)).toBeLessThan(0.05);
    s.pool.dispose();
  });
});
