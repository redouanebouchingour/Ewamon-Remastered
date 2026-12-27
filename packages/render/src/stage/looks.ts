/**
 * SPEC §10.7.7 the people of the game (amended 2026-12-23): sculpted characters built by `tools/creature-models`
 * (`sculpt/trainers/`, `src/people.mjs`) into `public/people/`: the manifest mirror, look resolution, and the loader.
 *
 * `people.json` lists the MODELS (one GLB each: a skinned, vertex-coloured body 1 m tall with its own skeleton and its own clips, and two
 * lighter bodies on the same skeleton) and the LOOKS (`casual_male`, `cowboy_male:tide` …: the ids the content, saves and
 * rivals use) with the model each one wears. A person's colours, clothes and tools are part of their model: there is no atlas and
 * no loose accessory.
 *
 * `CharacterSource` is the seam: the browser one (`createPeopleSource`) fetches the manifest once and loads each model once
 * through `GLTFLoader` + `MeshoptDecoder`; tests pass a synthetic source.
 */
import type { AnimationClip, BufferGeometry, Object3D, SkinnedMesh } from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { splitClips } from '../sprites/creatureRig.js';
import { parseActing, type ActingSet } from './acting.js';

// ---- manifest mirror (tools/creature-models/src/people.mjs) -------------------------------------------------------------

export interface PersonRef {
  readonly url: string;
  readonly bytes: number;
  readonly hash: string;
  /** The whole model's height above the feet at rest, hair and hat included (m); its GLB is 1 m tall. */
  readonly heightM: number;
  /** How high their eyes stand (m), hair and hat left out; absent in an older manifest. */
  readonly eyeM?: number;
  /** Triangles of the full body and the two lighter ones. */
  readonly triangles: readonly number[];
  /** Speed of the planted toe over the ground at time scale 1, in body heights per second (`jog` absent in an older manifest). */
  readonly gait: { readonly walk: number; readonly jog?: number; readonly run: number };
}
export interface CharacterSet {
  readonly models: Readonly<Record<string, PersonRef>>;
  /** look id → model id */
  readonly looks: Readonly<Record<string, string>>;
  /** The acting clips everybody shares (`tools/creature-models/src/acting.mjs`); absent = nobody acts in a cutscene. */
  readonly acting?: { readonly url: string; readonly hash: string };
}

const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Validates `people.json`; null when unusable. A model or a look with a missing part is left out. */
export function parseCharacterSet(json: unknown): CharacterSet | null {
  const m = json as { version?: unknown; acting?: { url?: unknown; hash?: unknown }; models?: Record<string, unknown>; looks?: Record<string, unknown> } | null;
  if (m === null || typeof m !== 'object' || m.version !== 1 || typeof m.models !== 'object' || m.models === null) return null;
  const models: Record<string, PersonRef> = {};
  for (const [id, v] of Object.entries(m.models)) {
    const p = v as Partial<PersonRef> | null;
    if (p === null || typeof p !== 'object' || typeof p.url !== 'string' || typeof p.hash !== 'string' || !positive(p.heightM)) continue;
    if (!positive(p.gait?.walk) || !positive(p.gait.run)) continue;
    models[id] = { url: p.url, bytes: p.bytes ?? 0, hash: p.hash, heightM: p.heightM, ...(positive(p.eyeM) ? { eyeM: p.eyeM } : {}), triangles: Array.isArray(p.triangles) ? p.triangles : [], gait: { walk: p.gait.walk, ...(positive(p.gait.jog) ? { jog: p.gait.jog } : {}), run: p.gait.run } };
  }
  const looks: Record<string, string> = {};
  for (const [look, id] of Object.entries(m.looks ?? {})) if (typeof id === 'string' && models[id] !== undefined) looks[look] = id;
  const a = m.acting;
  return Object.keys(looks).length === 0 ? null : { models, looks, ...(typeof a?.url === 'string' && typeof a.hash === 'string' ? { acting: { url: a.url, hash: a.hash } } : {}) };
}

/**
 * The look a descriptor id draws: itself (`casual2_male:dusk`), else its base look (`casual2_male` for an unknown
 * palette), else a deterministic pick: a face in the crowd for `spectator_<seed>_<n>`, a base look for any other id.
 */
export function resolveLook(set: CharacterSet, look: string): { readonly id: string; readonly model: string; readonly person: PersonRef } {
  const of = (id: string): { readonly id: string; readonly model: string; readonly person: PersonRef } => ({ id, model: set.looks[id]!, person: set.models[set.looks[id]!]! });
  if (set.looks[look] !== undefined) return of(look);
  const base = look.includes(':') ? look.slice(0, look.indexOf(':')) : look;
  if (set.looks[base] !== undefined) return of(base);
  const seat = /^spectator_(.*)_(\d+)$/.exec(look);
  const face = seat === null ? null : crowdFace(set, pickHash(seat[1]!), Number(seat[2]));
  if (face !== null) return of(face);
  const pool = Object.keys(set.looks).filter((k) => !k.includes(':')).sort();
  const ids = pool.length > 0 ? pool : Object.keys(set.looks).sort();
  return of(ids[pickHash(look) % ids.length]!);
}

/**
 * The n-th onlooker of a crowd: neighbours are different characters (as long as the cast lasts), always in one of their
 * coloured versions, so nobody watches in the clothes of the people the story knows. Null = the set has no versions.
 */
function crowdFace(set: CharacterSet, seed: number, n: number): string | null {
  const cast = new Map<string, string[]>();
  for (const id of Object.keys(set.looks).sort()) {
    if (!/:v\d+$/.test(id)) continue;
    const who = set.looks[id]!.replace(/-v\d+$/, '');
    const own = cast.get(who);
    if (own === undefined) cast.set(who, [id]); else own.push(id);
  }
  if (cast.size === 0) return null;
  const all = [...cast.values()];
  const versions = all[(seed + n) % all.length]!;
  return versions[pickHash(`${seed}_${n}`) % versions.length]!;
}

/**
 * FNV-1a with a murmur3 finaliser. Plain FNV-1a (`hash01`) barely moves its high bits when only the last character
 * changes, so `spectator_3_0 … spectator_3_5` all landed on the same look (measured: six ninjas around one arena).
 */
export function pickHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

// ---- templates ------------------------------------------------------------------------------------------------------

/** A loaded person: the node graph (cloned per actor with `SkeletonUtils.clone`) with its bodies, heaviest first, and its clips. */
export interface ShapeTemplate {
  readonly id: string;
  readonly scene: Object3D;
  readonly bodies: readonly SkinnedMesh[];
  readonly clips: readonly AnimationClip[];
}

/** Loads the people. Every method caches: one request per file for the source's lifetime. */
export interface CharacterSource {
  set(): Promise<CharacterSet | null>;
  shape(id: string): Promise<ShapeTemplate | null>;
  /** The shared acting clips; asked for by the first scene. */
  acting?(): Promise<ActingSet | null>;
  dispose(): void;
}

export interface PeopleSourceOptions {
  /** Where `people.json` lives (entries' urls are relative to it). */
  readonly baseUrl: string;
  readonly fetchJson?: (url: string) => Promise<unknown>;
  readonly warn?: (msg: string) => void;
}

const trianglesOf = (m: SkinnedMesh): number => m.geometry.index?.count ?? m.geometry.getAttribute('position').count;
/** The skinned bodies under `root`, the most detailed first. */
export function bodiesOf(root: Object3D): SkinnedMesh[] {
  const out: SkinnedMesh[] = [];
  root.traverse((n) => { if ((n as SkinnedMesh).isSkinnedMesh === true) out.push(n as SkinnedMesh); });
  return out.sort((a, b) => trianglesOf(b) - trianglesOf(a));
}

/** Frees what a template owns on the GPU: its geometries, its (never rendered) materials, its skeletons. */
export function disposeShape(t: ShapeTemplate): void {
  for (const b of t.bodies) {
    (b.geometry as BufferGeometry).dispose();
    const m = b.material;
    for (const x of Array.isArray(m) ? m : [m]) x.dispose();
    b.skeleton?.dispose();
  }
}

/** The browser `CharacterSource`. */
export function createPeopleSource(o: PeopleSourceOptions): CharacterSource {
  const base = o.baseUrl.endsWith('/') ? o.baseUrl : `${o.baseUrl}/`;
  const fetchJson = o.fetchJson ?? (async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<unknown>; });
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let disposed = false;
  let setP: Promise<CharacterSet | null> | null = null;
  let actingP: Promise<ActingSet | null> | null = null;
  const shapes = new Map<string, Promise<ShapeTemplate | null>>();
  const loaded: ShapeTemplate[] = [];
  const fail = (what: string) => (e: unknown): null => { o.warn?.(`${what} failed to load (${e instanceof Error ? e.message : String(e)})`); return null; };

  const set = (): Promise<CharacterSet | null> => {
    setP ??= fetchJson(`${base}people.json`).then((j) => {
      const s = parseCharacterSet(j);
      if (s === null) o.warn?.('people.json has no usable character set (version 1 expected): characters stay hidden');
      return s;
    }, fail('people.json'));
    return setP;
  };
  return {
    set,
    acting() {
      actingP ??= set().then(async (s) => {
        if (s?.acting === undefined) return null;
        const a = parseActing(await fetchJson(`${base}${s.acting.url}?v=${s.acting.hash.slice(0, 8)}`));
        if (a === null) o.warn?.('acting.json has no usable clips: nobody acts');
        return a;
      }).catch(fail('acting.json'));
      return actingP;
    },
    shape(id) {
      let p = shapes.get(id);
      if (p === undefined) {
        p = set().then(async (s) => {
          const ref = s?.models[id];
          if (!ref || disposed) return null;
          const gltf = await loader.loadAsync(`${base}${ref.url}?v=${ref.hash.slice(0, 8)}`);
          const bodies = bodiesOf(gltf.scene);
          if (bodies.length === 0) throw new Error('no skinned mesh');
          const t: ShapeTemplate = { id, scene: gltf.scene, bodies, clips: splitClips(gltf.animations) };
          if (disposed) { disposeShape(t); return null; }
          loaded.push(t);
          return t;
        }).catch(fail(`character '${id}'`));
        shapes.set(id, p);
      }
      return p;
    },
    dispose() {
      disposed = true;
      for (const t of loaded) disposeShape(t);
      loaded.length = 0;
    },
  };
}
