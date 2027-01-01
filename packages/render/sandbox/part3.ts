/**
 * Sandbox demos for render part 3 (`?demo=lineup` | `?demo=battle` | `?demo=raid` | `?demo=wild` | `?demo=people`), on top of whatever scene main.ts built
 * (the part-1 diorama, or a real zone with `?zone=`). Uses the REAL creature output
 * (`/creatures/creatures.manifest.json`, SpriteManifestV2) adapted exactly as the client's adapter will:
 * `uv → rect`, `px`, `footV`, `aspect`, atlas maps with their mip files. Species types come from content's
 * species table (sandbox only; the render package never imports content).
 *
 * `window.__ewaSandbox.part3` exposes the bundle and demo controls (`setTime`, `shot` come from main.ts).
 *
 * `?demo=people`: every look of `people.json` in two rows facing the camera, a few creature billboards
 * beside them for scale, and walkers / runners circling in front at 1.0, 4.2 and 7.0 m/s (the protocol's walk and run
 * speeds). Controls on `part3.people`: `emote(n)` (all, 0..14), `close(i)` (inspector close-up on look i), `wide()`,
 * `march(on)` (the lineup walks 3 m along its row and back, `&marchSpeed=` m/s), `gait(i)`, `stats()`. `&cast=<look>,<look>` shows only those.
 * Acting (§10.7.11): `part3.act(look, { clip, t, loop, play, mood, mouth, look })` holds any clip at any time with any mood on one of them (`look`: a
 * world point, 'camera' or null; `play` runs the clip from `t`), `act(look, null)` lets go; `part3.frame(look, { yaw, dist, aim, fov })` puts the lens
 * before them (`yaw` rad round them from their front, `aim` m over their feet), `frame(null)` gives it back.
 *
 * `?demo=legends`: ten legendaries / mythicals (`&species=a,b` to pick) in two rows facing the camera, `&side=back`
 * (`&models=0` for their 2D cards). Controls on `part3.legends`: `facing(side)`, `pose(i, pose, ms)`, `faint(i)`,
 * `inspect(i | null)`, `show(on)`, `stats()`. `?demo=battle&mine=&foe=` puts any two species in the arena (`&wild=1`: a wild battle, no ring); `?demo=arena`
 * (same controls, `&terrain=`, `&h=0..3`) fights it in the PvP stadium with no zone (their atlases are bound first).
 * `?demo=orbs` (2026-12-21): the ten thrown orbs (render `ThrownOrbs`, each after its item icon) in a row at the focus,
 * `&scale=` times their size (default 3), turning slowly. Controls on `part3.orbs`: `open(v)` (the gem lifted 0..1),
 * `turn(on)`, `face(yaw)`, `roll(rad)`.
 * `?demo=rig&species=flowbot` (2026-10-28): a rigged 3D body big at the focus with a button per clip, and a second one
 * gliding round it (controls on `part3.rig`, see the block).
 */
import { Group, Vector3 } from 'three/webgpu';
import { SPECIES } from '@ewa/content';   // sandbox only (vite alias); the render package never imports content
import { ARENA_BACKDROP, ORB_KINDS, TRANSFORMATION, part3Of, rendererInternals, type Terrain, type AtlasSet, type AuraKind, type CreatureBillboard, type EmoteId, type FrameHook, type Renderer, type SpriteDescriptor, type StageMood, type TypeName, type VfxId } from '../src/index.js';

interface ManifestMap { readonly url: string; readonly mips: readonly string[] }
interface ManifestAtlas { readonly id: string; readonly species: readonly string[]; readonly size: 2048; readonly albedo: ManifestMap; readonly normal: ManifestMap; readonly emissive: ManifestMap; readonly normalScale: 0.5 | 1 }
interface ManifestRect { readonly atlas: string; readonly px: readonly [number, number, number, number]; readonly uv: readonly [number, number, number, number]; readonly footV: number; readonly aspect: number; readonly bodyV?: number }
interface ManifestSprite { readonly front: ManifestRect; readonly back: ManifestRect; readonly sizeScale: number; readonly home: string }
interface Manifest {
  readonly version: 2; readonly atlases: readonly ManifestAtlas[]; readonly zones: Readonly<Record<string, readonly string[]>>; readonly sprites: Readonly<Record<string, ManifestSprite>>;
}

const BASE = '/creatures/';

export async function loadManifest(): Promise<Manifest> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`${BASE}creatures.manifest.json`);
      if (r.ok && (r.headers.get('content-type') ?? '').includes('json')) return await r.json() as Manifest;
    } catch { /* retry */ }
    if (i === 0) console.info('[part3] waiting for /creatures/creatures.manifest.json …');
    await new Promise((res) => setTimeout(res, 2000));
  }
}

export function atlasSet(a: ManifestAtlas): AtlasSet {
  const m = (x: ManifestMap) => ({ url: BASE + x.url, mips: x.mips.map((u) => BASE + u) });
  return { id: a.id, albedo: m(a.albedo), normal: m(a.normal), emissive: m(a.emissive), size: a.size, normalScale: a.normalScale };
}

function typesOf(id: string): readonly [TypeName] | readonly [TypeName, TypeName] {
  const s = SPECIES.find((x) => x.id === id);
  const t = (s?.types ?? ['Normal']) as readonly TypeName[];
  return t.length > 1 ? [t[0]!, t[1]!] : [t[0]!];
}

/** A sprite key's height (m): the species', or a battle form's (`<species>_<form>`) when it names its own. */
function heightOf(key: string): number {
  for (const s of SPECIES) {
    if (s.id === key) return s.heightM;
    const form = [...(s.battleForms ?? []), ...(s.battleForm ? [s.battleForm] : [])].find((f) => `${s.id}_${f.id}` === key);
    if (form !== undefined) return form.heightM ?? s.heightM;
  }
  return 1.2;
}

export function descriptor(man: Manifest, species: string, key: string, isAlpha = false, aura?: AuraKind): SpriteDescriptor {
  const sp = man.sprites[species]!;
  // the client adapter's mapping (spriteCatalog.ts)
  const f = (r: ManifestRect) => ({ atlas: r.atlas, rect: r.uv, px: r.px, footV: r.footV, aspect: r.aspect, ...(r.bodyV !== undefined ? { bodyV: r.bodyV } : {}) });
  return { id: key, front: f(sp.front), back: f(sp.back), heightM: heightOf(species), types: typesOf(species), isAlpha, ...(aura ? { aura } : {}), ...(species === 'astaroth' ? { backFullHeight: true } : {}), model: species };   // backFullHeight: the client's BACK_FULL_HEIGHT
}

export async function startPart3Demo(r: Renderer, mode: string, api: Record<string, unknown>): Promise<void> {
  const p = part3Of(r)!;
  const host = rendererInternals(r)!;
  // 3D creature bodies unless `&models=0` (the client's "Ewamons overworld" / "Ewamons in battle" settings)
  p.sprites.setModels(new URLSearchParams(location.search).get('models') !== '0');
  const man = await loadManifest();
  const zoneAtlases = man.zones.mire_route ?? [];
  const sets = zoneAtlases.map((id) => atlasSet(man.atlases.find((a) => a.id === id)!));
  const t0 = performance.now();
  await Promise.all(sets.map((s) => p.sprites.bindAtlas(s)));
  console.info(`[part3] bound ${sets.length} atlases in ${(performance.now() - t0).toFixed(0)} ms`, p.sprites.stats());
  const species = sets.flatMap((s) => man.atlases.find((a) => a.id === s.id)!.species);
  // hide part 1's creature stand-in
  const standIn = r.scene.getObjectByName('sandbox:creature-standin');
  if (standIn) standIn.visible = false;
  const focus = p.rig.focus.clone();
  const out: Record<string, unknown> = { bundle: p, species, manifest: man, tsl: await import('three/tsl'), three: await import('three/webgpu') };
  api.part3 = out;
  // the atlases both sides of a species are drawn from
  const bound = new Set(zoneAtlases);
  const bindSpecies = async (list: readonly string[]): Promise<void> => {
    const jobs: Promise<void>[] = [];
    for (const s of list) {
      const sp = man.sprites[s];
      if (!sp) continue;
      for (const id of [sp.front.atlas, sp.back.atlas]) {
        if (bound.has(id)) continue;
        bound.add(id);
        jobs.push(p.sprites.bindAtlas(atlasSet(man.atlases.find((a) => a.id === id)!)));
      }
    }
    await Promise.all(jobs);
  };
  out.bindSpecies = bindSpecies;

  // a few walking characters in every mode (§10.7.7): a walker at 1.0 m/s, the protocol's walk (4.2 m/s,
  // the run clip at × 1.8) and run (7 m/s); an id the manifest does not list resolves to a deterministic base look
  const walkers = ['casual_male', 'cowboy_female:tide', 'ranger_m'];
  const walkerSpeed = [1.0, 4.2, 7.0];
  const walkerRadius = [2.6, 3.6, 4.6];
  walkers.forEach((look, i) => p.actors.spawn(`walker${i}`, { look, name: ['Rowan', 'Isla', 'Tamsin'][i]!, guildTag: i === 1 ? '[MIRE]' : '', isLocal: i === 0 }));
  const walkerAngle = [0, 2.1, 4.2];
  let walkersOn = true;
  const extraTicks: ((dt: number) => void)[] = [];
  const walk = (dt: number): void => {
    if (walkersOn) {
      walkers.forEach((_, i) => {
        walkerAngle[i]! += (walkerSpeed[i]! / walkerRadius[i]!) * (dt / 1000);
        const a = walkerAngle[i]!;
        const x = focus.x - 5 + Math.cos(a) * walkerRadius[i]!; const z = focus.z - 5 + Math.sin(a) * walkerRadius[i]!;
        p.actors.setTransform(`walker${i}`, x, z, Math.atan2(-Math.sin(a), Math.cos(a)), true, i === 2);
      });
    }
    for (const t of extraTicks) t(dt);
  };
  p.hud.set({
    zoneName: mode === 'battle' || mode === 'arena' ? null : 'Mire Route', timeOfDay: 0.42, questHint: 'Find the Fenkeeper by the old lantern',
    party: species.slice(0, 6).map((s, i) => ({ speciesId: s, hpFrac: 1 - i * 0.15, status: i === 3 ? 'psn' : null, fainted: i === 5 })),
    chat: [{ name: 'Isla', text: 'anyone seen a shiny mossling?', at: 1 }, { name: 'Rowan', text: 'by the pond, just now', at: 2 }],
    nameplates: walkers.map((_, i) => ({ id: `walker${i}`, name: ['Rowan', 'Isla', 'Tamsin'][i]!, guildTag: i === 1 ? '[MIRE]' : '', inBattle: false })),
    prompt: mode === 'lineup' ? { key: 'E', verb: 'Talk to', target: 'Fenkeeper' } : null,
  });
  p.actors.setEmote('walker1', 1);

  if (mode === 'orbs') {
    const q = new URLSearchParams(location.search);
    const scale = Number(q.get('scale') ?? '3');
    const orbs = p.worldFx.orbs;
    const st = { open: 0, turn: true, yaw: 0, roll: 0 };
    walkersOn = false;
    for (let i = 0; i < walkers.length; i++) p.actors.setHidden(`walker${i}`, true);
    const pose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale };
    extraTicks.push((dt) => {
      if (st.turn) st.yaw += dt / 2600;
      orbs.begin();
      ORB_KINDS.forEach((k, i) => {
        pose.x = focus.x + (i % 5 - 2) * 0.66 * scale; pose.z = focus.z + (i < 5 ? -0.3 : 0.3) * scale;
        pose.y = focus.y + 0.35 * scale + (i < 5 ? 0.66 * scale : 0);
        pose.yaw = st.yaw; pose.roll = st.roll; pose.open = st.open;
        orbs.pose(pose, k);
      });
      orbs.commit();
    });
    out.orbs = {
      kinds: ORB_KINDS,
      open: (v: number) => { st.open = v; },
      turn: (on: boolean) => { st.turn = on; },
      face: (yaw: number) => { st.turn = false; st.yaw = yaw; },
      roll: (rad: number) => { st.roll = rad; },
      counts: () => orbs.counts(),
    };
  }

  if (mode === 'lineup') {
    const group = new Group();
    group.name = 'sandbox:lineup';
    r.scene.add(group);
    const cards: CreatureBillboard[] = [];
    species.slice(0, 10).forEach((s, i) => {
      const bb = p.sprites.acquire(descriptor(man, s, `lineup:${s}`, i === 5));
      const x = focus.x - 6.75 + i * 1.5; const z = focus.z + (i % 2) * 0.6;
      bb.setPosition(x, 0, z);
      bb.setSharp(i === 4);
      group.add(bb.object);
      cards.push(bb);
    });
    Object.assign(out, {
      cards,
      facing: (side: 'front' | 'back') => cards.forEach((c) => c.setFacing(side)),
      pose: (i: number, pose: Parameters<CreatureBillboard['setPose']>[0]) => cards[i]?.setPose(pose, 0),
      inspect: (i: number | null) => p.stage.inspect(i === null ? null : descriptor(man, species[i]!, `inspect:${species[i]}`)),
    });
  }

  if (mode === 'legends') {
    const q = new URLSearchParams(location.search);
    const list = (q.get('species') ?? 'bankaiser,lumyth,necrion,noxmyth,raikitsune,sunjaw,titanox,vespera,voidraxis,zenryu').split(',').filter((s) => man.sprites[s]);
    const t1 = performance.now();
    await bindSpecies(list);
    console.info(`[part3] legends: bound ${list.length} species in ${(performance.now() - t1).toFixed(0)} ms`, p.sprites.stats());
    walkers.forEach((_, i) => p.actors.despawn(`walker${i}`));
    walkersOn = false;
    const group = new Group();
    group.name = 'sandbox:legends';
    r.scene.add(group);
    const fwd = p.rig.dioramaForward(new Vector3());
    const right = new Vector3(-fwd.z, 0, fwd.x);
    const ground = (x: number, z: number): number => ((api.zone as (() => { collider: { sampleClamped(x: number, z: number): number } } | null) | undefined)?.()?.collider.sampleClamped(x, z) ?? 0);
    const perRow = Math.ceil(list.length / (list.length > 5 ? 2 : 1));
    const spacing = Number(q.get('spacing') ?? 2.6);
    const at = focus.clone().addScaledVector(fwd, Number(q.get('back') ?? 1)).addScaledVector(right, Number(q.get('shift') ?? 0));
    p.rig.setFocus(at.x, ground(at.x, at.z), at.z);
    const side = q.get('side') === 'back' ? 'back' : 'front';
    const cards = list.map((s, i) => {
      const row = Math.floor(i / perRow); const col = i % perRow;
      const pos = at.clone().addScaledVector(right, (col - (perRow - 1) / 2) * spacing).addScaledVector(fwd, row * 3.2 - (list.length > perRow ? 1.6 : 0));
      const bb = p.sprites.acquire(descriptor(man, s, `legend:${s}`));
      bb.setFacing(side);
      bb.setPosition(pos.x, ground(pos.x, pos.z), pos.z);
      bb.setSharp(true);
      group.add(bb.object);
      return bb;
    });
    p.hud.set({ nameplates: [], chat: [], prompt: null, zoneName: null, questHint: null, party: [] });
    const legends = {
      list, cards,
      facing: (sd: 'front' | 'back') => cards.forEach((c) => c.setFacing(sd)),
      pose: (i: number, pose: Parameters<CreatureBillboard['setPose']>[0], ms = 0) => cards[i]?.setPose(pose, ms),
      faint: (i: number) => cards[i]?.setPose('faint', 900),
      inspect: (i: number | null) => p.stage.inspect(i === null ? null : descriptor(man, list[i]!, `inspect:${list[i]}`)),
      /** Shows / hides the lineup cards (an inspector close-up without the lineup card behind it). */
      show: (on: boolean) => cards.forEach((c) => c.setShown(on)),
      stats: () => ({ sprites: p.sprites.stats(), programs: r.renderer.info.memory.programs, textures: r.renderer.info.memory.textures }),
    };
    Object.assign(out, { legends });
  }

  if (mode === 'rig') {
    // rigged 3D bodies (sprites/creatureRig.ts): `&species=flowbot` (default) big at the focus, facing the camera, and
    // a second one gliding round it (the walk loop); a button per clip. Controls on `part3.rig`: `play(name)`,
    // `pose(pose, ms)`, `clips()`, `playing()`, `glide(on)`, `tour(ms)` (every clip in turn).
    const q = new URLSearchParams(location.search);
    const id = q.get('species') ?? 'flowbot';
    await bindSpecies([id]);
    walkers.forEach((_, i) => p.actors.despawn(`walker${i}`));
    walkersOn = false;
    const group = new Group();
    group.name = 'sandbox:rig';
    r.scene.add(group);
    const ground = (x: number, z: number): number => ((api.zone as (() => { collider: { sampleClamped(x: number, z: number): number } } | null) | undefined)?.()?.collider.sampleClamped(x, z) ?? 0);
    const at = focus.clone();
    p.rig.setFocus(at.x, ground(at.x, at.z) + 0.6, at.z);
    p.rig.setZoomStop(Number(q.get('zoom') ?? 0) as 0 | 1 | 2);
    const hero = p.sprites.acquire({ ...descriptor(man, id, `rig:${id}`), heightM: Number(q.get('h') ?? 1.6) });
    hero.setFacing('front');
    hero.setPosition(at.x, ground(at.x, at.z), at.z);
    hero.setSharp(true);
    group.add(hero.object);
    // the inspector camera on the hero (`&dist=` m, `&close=0` keeps the diorama view)
    if (q.get('close') !== '0') p.rig.inspect(new Vector3(at.x, ground(at.x, at.z) + hero.heightM * 0.62, at.z), 0, Number(q.get('dist') ?? 5));
    const glider = p.sprites.acquire(descriptor(man, id, `rig:${id}:glide`));
    glider.setSharp(true);
    group.add(glider.object);
    let glideOn = q.get('glide') !== '0';
    let ang = 0;
    glider.setShown(glideOn);
    extraTicks.push((dt) => {
      if (!glideOn) return;
      ang += (2.4 / 3.2) * (dt / 1000);
      const x = at.x + Math.cos(ang) * 3.2; const z = at.z + Math.sin(ang) * 3.2;
      glider.setPosition(x, ground(x, z), z);
      glider.setHeading(Math.atan2(-Math.sin(ang), Math.cos(ang)));
    });
    p.hud.set({ nameplates: [], chat: [], prompt: null, zoneName: null, questHint: null, party: [] });
    const poses = new Set(['windup', 'lunge', 'hurt', 'recoil', 'faint', 'celebrate', 'enter', 'exit']);
    const play = (name: string): boolean => {
      if (poses.has(name)) { hero.setPose(name as Parameters<CreatureBillboard['setPose']>[0], 0); return true; }
      return hero.rigPlayer?.play(name) ?? false;
    };
    const clips = (): readonly string[] => hero.rigPlayer?.clipNames ?? [];
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;left:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px;z-index:50;max-width:70vw';
    document.body.append(bar);
    const fillBar = (): void => {
      bar.replaceChildren(...clips().map((c) => {
        const b = document.createElement('button');
        b.textContent = c;
        b.style.cssText = 'font:600 13px system-ui;padding:6px 10px;border-radius:6px;border:0;background:#1d2433e6;color:#fff;cursor:pointer';
        b.onclick = () => { play(c); };
        return b;
      }));
    };
    const until = (ok: () => boolean): Promise<void> => new Promise((res) => { const t = setInterval(() => { if (ok()) { clearInterval(t); res(); } }, 100); });
    void until(() => clips().length > 0).then(fillBar);
    const rigApi = {
      hero, glider, play, clips,
      pose: (pose: Parameters<CreatureBillboard['setPose']>[0], ms = 0) => hero.setPose(pose, ms),
      playing: () => hero.rigPlayer?.playing ?? null,
      /** Holds a clip at `t01` of its length (screenshots). */
      scrub: (name: string, t01: number) => hero.rigPlayer?.scrub(name, t01) ?? false,
      ready: () => clips().length > 0,
      glide: (on: boolean) => { glideOn = on; glider.setShown(on); },
      /** Every clip in turn, `ms` apart (one-shots are short; the loops and fidgets get their own length). */
      tour: async (ms = 1400) => {
        for (const c of clips()) { play(c); await new Promise((res) => setTimeout(res, c.startsWith('idle') || c === 'walk' ? Math.max(ms, 2600) : ms)); }
        hero.setPose('idle', 0);
      },
    };
    Object.assign(out, { rig: rigApi });
  }

  if (mode === 'wild') {
    // T3: wild creatures standing in tall grass as the client's SpawnViews places them (`&wild=x,z;x,z`, default a
    // ring round the focus at 2–14 m), with the reveal on (`&reveal=0` turns it off for the A/B shot)
    const q = new URLSearchParams(location.search);
    const group = new Group();
    group.name = 'sandbox:wild';
    r.scene.add(group);
    const spots = (q.get('wild') ?? '').split(';').filter((t) => t.includes(',')).map((t) => t.split(',').map(Number) as [number, number]);
    if (spots.length === 0) for (let i = 0; i < 6; i++) { const a = i * 1.05; const d = 2 + i * 2.4; spots.push([focus.x + Math.cos(a) * d, focus.z + Math.sin(a) * d]); }
    const ground = (x: number, z: number): number => ((api.zone as () => { collider: { sampleClamped(x: number, z: number): number } } | null)()?.collider.sampleClamped(x, z) ?? 0);
    const wild = spots.map(([x, z], i) => {
      const s = species[i % species.length]!;
      const bb = p.sprites.acquire(descriptor(man, s, `wild:${i}`));
      bb.setFacing('front');
      bb.setPosition(x, ground(x, z), z);
      group.add(bb.object);
      return bb;
    });
    if (q.get('reveal') === '0') p.reveal.setMask(null);
    walkers.forEach((_, i) => p.actors.despawn(`walker${i}`));
    // `&me=1`: the local player standing at the focus (the occluder fade check, M2-spawn-noon-9); `&fade=0` turns it off
    if (q.get('me') === '1') {
      p.actors.spawn('me', { look: 'casual_male', name: '', guildTag: '', isLocal: true });
      p.actors.setTransform('me', focus.x, focus.z, Number(q.get('face') ?? 0), false, false);
    }
    if (q.get('fade') === '0') { const occ = (host.materials.uniforms as { occlusion?: { camera: unknown } }).occlusion; if (occ) occ.camera = null; }
    p.hud.set({ nameplates: [], chat: [], prompt: null });
    Object.assign(out, { wild, revealed: () => p.reveal.revealed });
  }

  if (mode === 'people') {
    // every look, in two rows facing the camera; creature billboards for scale; walkers / runners in front
    const q = new URLSearchParams(location.search);
    const models = await (await fetch('/people/people.json')).json() as { looks: Record<string, unknown> };
    // the plain looks and the player palettes; the coloured versions (`:v1` …) would not fit the pool (`&versions=<look>` shows that look's)
    const only = q.get('versions');
    const cast = q.get('cast')?.split(',') ?? null;
    const looks = cast ?? Object.keys(models.looks).filter((l) => (only !== null ? l === only || l.startsWith(`${only}:`) : !/:v\d+$/.test(l))).sort();
    const fwd = p.rig.dioramaForward(new Vector3());                    // camera → scene, horizontal
    const right = new Vector3(-fwd.z, 0, fwd.x);                        // screen right on the ground
    const faceCam = Math.atan2(-fwd.x, -fwd.z);
    // `&back=` m behind the focus, `&shift=` m to screen-right (the part-1 diorama's house stands left of the focus)
    const at = focus.clone().addScaledVector(fwd, Number(q.get('back') ?? 1.5)).addScaledVector(right, Number(q.get('shift') ?? 2.5));
    p.rig.setFocus(at.x, 0, at.z);                                      // frame the lineup, not the diorama's centre
    const perRow = Math.ceil(looks.length / 2);
    const spacing = Number(q.get('spacing') ?? 1.25);
    const ids: string[] = [];
    looks.forEach((look, i) => {
      const row = Math.floor(i / perRow), col = i % perRow;
      const pos = at.clone().addScaledVector(right, (col - (perRow - 1) / 2) * spacing).addScaledVector(fwd, row * 2.4 - 1.2);
      const id = `look:${look}`;
      ids.push(id);
      p.actors.spawn(id, { look, name: look, guildTag: '', isLocal: false });
      p.actors.setTransform(id, pos.x, pos.z, faceCam, false, false);
    });
    // creature billboards beside the rows, at their true heights
    const group = new Group();
    group.name = 'sandbox:people-creatures';
    r.scene.add(group);
    const sized = species.map((s) => ({ s, k: heightOf(s) })).sort((a, b) => a.k - b.k);
    const pick = [sized[0], sized[Math.floor(sized.length / 2)], sized[sized.length - 1]].filter((x): x is { s: string; k: number } => x !== undefined);
    const creatures = pick.map(({ s }, i) => {
      const bb = p.sprites.acquire(descriptor(man, s, `people:${s}`));
      // in front of the first row, between characters: shortest, median and tallest
      const pos = at.clone().addScaledVector(right, (i - 1) * 3.5 * spacing + spacing / 2).addScaledVector(fwd, -2.4);
      bb.setPosition(pos.x, 0, pos.z);
      bb.setFacing('front');
      group.add(bb.object);
      return { species: s, heightM: heightOf(s), x: pos.x, z: pos.z };
    });
    p.hud.set({ nameplates: q.get('plates') === '1' ? ids.map((id) => ({ id, name: id.slice(5), guildTag: '', inBattle: false })) : [], chat: [], prompt: null, questHint: null, party: [] });
    if (q.get('walkers') === '0') { walkersOn = false; walkers.forEach((_, i) => p.actors.despawn(`walker${i}`)); }
    // march: the lineup walks along its row line and back (feet vs ground check)
    let marchOn = q.get('march') === '1';
    let marchT = 0;
    const marchSpeed = Number(q.get('marchSpeed') ?? 1.0);
    const base = ids.map((id) => p.actors.feetOf(id, new Vector3())!.clone());
    extraTicks.push((dt) => {
      if (!marchOn) return;
      marchT += dt / 1000;
      const span = 3;                                                    // m each way
      const period = (2 * span) / marchSpeed;
      const u = (marchT % period) / period;
      const off = u < 0.5 ? u * 2 * span : (1 - u) * 2 * span;
      const dir = u < 0.5 ? 1 : -1;
      ids.forEach((id, i) => {
        const b = base[i]!;
        p.actors.setTransform(id, b.x + right.x * off, b.z + right.z * off, Math.atan2(right.x * dir, right.z * dir), true, false);
      });
    });
    const people = {
      ids, looks, creatures,
      emote: (n: EmoteId) => ids.forEach((id) => p.actors.setEmote(id, n)),
      march: (on: boolean) => { marchOn = on; if (!on) ids.forEach((id, i) => p.actors.setTransform(id, base[i]!.x, base[i]!.z, faceCam, false, false)); },
      // close-up on look i: the other row steps far away so no head stands between the camera and the subject
      close: (i: number, ms = 400) => {
        const row = Math.floor(i / perRow);
        ids.forEach((id, k) => { if (Math.floor(k / perRow) !== row) p.actors.setTransform(id, base[k]!.x + 200, base[k]!.z, faceCam, false, false); else p.actors.setTransform(id, base[k]!.x, base[k]!.z, faceCam, false, false); });
        const f = p.actors.feetOf(ids[i]!, new Vector3());
        if (f) p.rig.inspect(f.add(new Vector3(0, 0.8, 0)), ms);
      },
      wide: (ms = 400) => { ids.forEach((id, k) => p.actors.setTransform(id, base[k]!.x, base[k]!.z, faceCam, false, false)); p.rig.release(ms); },
      gait: (i: number) => p.actors.gaitOf(ids[i]!),
      stats: () => p.actors.stats(),
    };
    interface Act { clip?: string | null; t?: number; loop?: boolean; play?: boolean; mood?: StageMood; mouth?: number; look?: readonly [number, number, number] | 'camera' | null }
    const acts = new Map<string, Act & { t: number }>();
    const aim = new Vector3();
    extraTicks.push((dt) => {
      for (const [id, a] of acts) {
        if (a.play === true) a.t += dt / 1000;
        p.actors.setSceneClip(id, a.clip ?? null, a.t, a.loop === true);
        p.actors.setSceneLook(id, a.look === undefined || a.look === null ? null : a.look === 'camera' ? host.camera3.position : aim.set(...a.look));
        p.actors.setSceneFace(id, a.mood ?? 'neutral', a.mouth ?? 0);
      }
    });
    const act = (look: string, a: Act | null): void => {
      const id = `look:${look}`;
      if (!ids.includes(id)) throw new Error(`no '${look}' in the lineup: ${looks.join(' ')}`);
      if (a === null) { acts.delete(id); p.actors.clearScene(id); } else acts.set(id, { ...a, t: a.t ?? 0 });
    };
    const frame = (look: string | null, o: { yaw?: number; dist?: number; aim?: number; fov?: number; up?: number } = {}): void => {
      const c = p.rig.cine;
      if (look === null) { c.k = 0; c.free = false; return; }
      const feet = p.actors.feetOf(`look:${look}`, new Vector3())!; const a = faceCam + (o.yaw ?? 0); const h = o.aim ?? 1; const d = o.dist ?? 4;
      c.look.set(feet.x, feet.y + h, feet.z); c.pos.set(feet.x + Math.sin(a) * d, feet.y + h + (o.up ?? 0.1), feet.z + Math.cos(a) * d); c.focus.copy(c.look); c.fov = o.fov ?? 26; c.roll = 0; c.k = 1; c.free = true;
    };
    Object.assign(out, { people, act, frame });
  }

  if (mode === 'battle' || mode === 'arena') {
    const q = new URLSearchParams(location.search);
    // `?demo=arena`: the PvP stadium (main.ts registered the backdrop as the zone root); the ring at the origin, no walkers
    const arena = mode === 'arena';
    if (arena) { walkersOn = false; walkers.forEach((_, i) => p.actors.despawn(`walker${i}`)); }
    // Phase A: with `&interior=<id>` the battle forms at that hall's arena and stays on its floor
    const hallInfo = (window as unknown as { __ewaInterior?: { arena: { x: number; z: number }; hall: { x: number; z: number; yaw: number; hw: number; hd: number } } }).__ewaInterior;
    const at = arena ? { x: 0, z: 0 } : hallInfo ? hallInfo.arena : { x: Number(q.get('ax') ?? focus.x - 0.4), z: Number(q.get('az') ?? focus.z + 9) };   // a clear patch of the part-1 diorama
    // T2: a stand-in for the client's DOM battle panel (§20.5.6: the bottom 28 % + a 24 px margin); `&panel=0` hides it
    if (q.get('panel') !== '0') {
      const panel = document.createElement('div');
      panel.id = 'sandbox-battle-panel';
      panel.textContent = 'battle panel (DOM stand-in)';
      Object.assign(panel.style, { position: 'fixed', left: '24px', right: '24px', bottom: '24px', height: '28vh', background: 'rgba(20, 24, 22, 0.86)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '12px', color: '#9aa39c', font: '12px system-ui', padding: '16px', boxSizing: 'border-box', pointerEvents: 'none' });
      document.body.appendChild(panel);
      const measure = (): void => { const rc = panel.getBoundingClientRect(); p.setBattleInsets(0, Math.max(0, window.innerHeight - rc.top)); };
      measure();
      new ResizeObserver(measure).observe(panel);
    }
    if (arena) p.rig.setHeading((Number(q.get('h') ?? 0) & 3) as 0 | 1 | 2 | 3);
    p.stage.dress(at, arena ? (q.get('terrain') ?? ARENA_BACKDROP.terrain) as Terrain : 'grove', [arena ? 'rival' : 'walker0'], arena ? undefined : hallInfo?.hall, q.get('wild') === '1');
    p.rig.pushIn(at, 600);
    const mine = q.get('mine') ?? (species.includes('mossling') ? 'mossling' : species[0]!);
    const foe = q.get('foe') ?? (species.includes('snapling') ? 'snapling' : species[1]!);
    await bindSpecies([mine, foe]);
    const me = { side: 0 as const, slot: 0 }; const them = { side: 1 as const, slot: 0 };
    // battle-form auras: `&mineAura=majin|tenjin&foeAura=…`; `aura(0 | 1, kind | null)` switches one live
    const auraOf = (k: string | null): AuraKind | undefined => (k === 'majin' || k === 'tenjin' || k === 'majin_gold' ? k : undefined);
    p.stage.setBattler(me, descriptor(man, mine, 'battler:mine', false, auraOf(q.get('mineAura'))));
    p.stage.setBattler(them, descriptor(man, foe, 'battler:foe', false, auraOf(q.get('foeAura'))));
    out.aura = (side: 0 | 1, kind: AuraKind | null): void => {
      p.stage.setBattler(side === 0 ? me : them, descriptor(man, side === 0 ? mine : foe, side === 0 ? 'battler:mine' : 'battler:foe', false, kind ?? undefined));
    };
    p.stage.setPose(me, 'enter', 450); p.stage.setPose(them, 'enter', 450);
    // `redress(wild, mine?, foe?)`: the same battle again, with the ring or without it
    out.redress = async (wild: boolean, m = mine, f = foe): Promise<void> => {
      await bindSpecies([m, f]);
      p.stage.undress(1); await new Promise((res) => setTimeout(res, 300));
      p.stage.dress(at, 'grove', ['walker0'], hallInfo?.hall, wild); p.rig.pushIn(at, 1);
      p.stage.setBattler(me, descriptor(man, m, `battler:mine:${m}`)); p.stage.setBattler(them, descriptor(man, f, `battler:foe:${f}`));
    };
    let hpMe = 58; let hpThem = 64; const maxMe = 58; const maxThem = 64;
    const bars = () => ({
      bars: [
        { who: me, name: mine[0]!.toUpperCase() + mine.slice(1), level: 14, hp: hpMe, maxHp: maxMe, status: null, stages: '', showNumbers: true },
        { who: them, name: foe[0]!.toUpperCase() + foe.slice(1), level: 12, hp: hpThem, maxHp: maxThem, status: hpThem < 30 ? 'par' : null, stages: hpThem < 40 ? 'Spe▼1' : '', showNumbers: false },
      ],
      turnLabel: 'Turn 1', shakes: 0,
    });
    p.hud.set({ battle: bars(), nameplates: [], prompt: null });
    const typeVfx = (s: string): VfxId => `type_${typesOf(s)[0].toLowerCase()}` as VfxId;
    // a scripted loop of turns (setTimeout in the sandbox only)
    const turn = async (n: number): Promise<void> => {
      const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
      await wait(900);
      // my attack
      p.stage.setPose(me, 'lunge', 300); p.rig.cue('attacker', 0);
      await wait(180);
      p.stage.vfx(typeVfx(mine), me, them, 700);
      await wait(380);
      p.stage.vfx(n % 2 === 0 ? 'impact_super' : 'impact_normal', me, them, 300);
      p.stage.setPose(them, 'hurt', 240); p.rig.cue('impact', 0); p.rig.shake(0.3, 180);
      hpThem = Math.max(0, hpThem - 17); p.hud.set({ battle: { ...bars(), turnLabel: `Turn ${n}` } });
      await wait(900);
      if (hpThem <= 0) {
        p.stage.faint(them, 900); p.stage.vfx('faint', null, them, 900); p.rig.cue('ko', 0);
        await wait(1600);
        hpThem = maxThem; p.stage.setPose(them, 'enter', 450); p.stage.vfx('switch_in', null, them, 450);
        p.hud.set({ battle: { ...bars(), turnLabel: `Turn ${n}` } });
        return;
      }
      // foe's attack
      p.stage.setPose(them, 'windup', 250); p.rig.cue('defender', 0);
      await wait(260);
      p.stage.vfx(typeVfx(foe), them, me, 700);
      await wait(380);
      p.stage.vfx(n % 3 === 0 ? 'impact_crit' : 'impact_normal', them, me, 300);
      p.stage.setPose(me, 'hurt', 240); p.rig.shake(0.2, 180);
      hpMe = Math.max(8, hpMe - 9); p.hud.set({ battle: { ...bars(), turnLabel: `Turn ${n}` } });
      await wait(800);
      const extra: VfxId[] = ['stat_up', 'status_paralyze', 'heal', 'status_confuse', 'drain', 'weather_rain'];
      const e = extra[n % extra.length]!;
      p.stage.vfx(e, me, e === 'status_paralyze' || e === 'status_confuse' ? them : me, 800);
      if (e === 'heal') { hpMe = Math.min(maxMe, hpMe + 12); p.hud.set({ battle: { ...bars(), turnLabel: `Turn ${n}` } }); }
    };
    let n = 1;
    let paused = false;
    const loop = async (): Promise<void> => { for (;;) { if (paused) { await new Promise((res) => setTimeout(res, 100)); continue; } await turn(n++); } };
    out.pause = (on: boolean) => { paused = on; };
    // a switch, as the client plays one: the slot takes another species (its atlases bound first, its 3D body loading
    // or cached) and plays `enter`; `swap(side, species, bind = true)`
    const swap = async (side: 0 | 1, sp: string, bind = true): Promise<void> => {
      if (bind) await bindSpecies([sp]);
      const ref = side === 0 ? me : them;
      p.stage.setBattler(ref, descriptor(man, sp, `battler:${side}:${sp}`));
      p.stage.setPose(ref, 'enter', 450);
    };
    // 3D signature moves (stage/signature.ts): `signature(fx, side = 0, at?)` plays one from `side` at the other; with
    // `at` (ms on the full clock) it holds there (screenshots); `sigSeek(ms)` moves a held one. `&sig=halo` pauses the
    // turn loop and plays it every 4 s.
    let sigHeld = -1;
    const stageImpl = p.stage as unknown as { signature(fx: string, from: typeof me, to: typeof me, o: { skipMs: number; clock?: (() => number) | null }): boolean };
    const signature = (fx: string, side: 0 | 1 = 0, atMs?: number, cue: 'wide' | 'attacker' | 'defender' | 'impact' = 'wide'): boolean => {
      sigHeld = atMs ?? -1;
      p.rig.cue(cue, 0);
      p.stage.setPose(side === 0 ? me : them, 'windup', 600);
      return stageImpl.signature(fx, side === 0 ? me : them, side === 0 ? them : me, { skipMs: 0, clock: atMs === undefined ? null : () => sigHeld });
    };
    const sigSeek = (ms: number): void => { sigHeld = ms; };
    // a signature's film (stage/films): `film(fx, side = 0, at?)` builds and compiles it, then plays it, or holds it at `at` for `sigSeek`
    const film = async (fx: string, side: 0 | 1 = 0, atMs?: number): Promise<boolean> => {
      paused = true;
      await p.stage.prepareFilms([fx]);
      p.stage.battler(side === 0 ? me : them)?.setModelScope('cinema');
      for (let i = 0; i < 100 && p.stage.battler(side === 0 ? me : them)?.hasBody !== true; i++) await new Promise((res) => setTimeout(res, 100));
      sigHeld = atMs ?? -1; const t0 = performance.now();
      return p.stage.film(fx, side === 0 ? me : them, side === 0 ? them : me, () => (sigHeld >= 0 ? sigHeld : performance.now() - t0));
    };
    Object.assign(out, { at, turn, loop, swap, signature, film, sigSeek, battlers: () => [p.stage.battler(me), p.stage.battler(them)] });
    // the staged sequences (stage/cinema.ts): two trainers at their slots (`&own=`, `&rival=` looks); `transform(side, kind,
    // form, at?)` plays the Majin / Tenjin transformation into sprite `form` (default `<species>_<kind>`), `faceoff(at?)` the
    // opening of a trainer battle, `send(side)` a creature sent out. With `at` (ms) the sequence holds there and
    // `cineSeek(ms)` moves it on (forward only: a beat fires when it is passed)
    if (q.get('trainers') !== '0') {
      const spot = new Vector3();
      for (const s of [0, 1] as const) {
        const id = s === 0 ? 'cine:own' : 'cine:foe';
        p.actors.spawn(id, { look: q.get(s === 0 ? 'own' : 'rival') ?? (s === 0 ? 'casual_female' : 'suit_male'), name: '', guildTag: '', isLocal: s === 0 });
        p.stage.trainerSpot(s, spot);
        const other = p.stage.trainerSpot(s === 0 ? 1 : 0, new Vector3());
        p.actors.setTransform(id, spot.x, spot.z, Math.atan2(other.x - spot.x, other.z - spot.z), false, false);
      }
      p.stage.setTrainers('cine:own', 'cine:foe');
    }
    let cineAt = -1; let cineSwap: (() => void) | null = null;
    const cineClock = (at: number | undefined): (() => number) => {
      cineAt = at ?? -1;
      const t0 = performance.now();
      return () => (cineAt >= 0 ? cineAt : performance.now() - t0);
    };
    const transform = async (side: 0 | 1, kind: 'majin' | 'tenjin', form?: string, atMs?: number, aura: AuraKind = kind): Promise<boolean> => {
      paused = true;
      const ref = side === 0 ? me : them; const sp = side === 0 ? mine : foe; const to = form ?? `${sp}_${kind}`;
      await bindSpecies([to]);
      await p.sprites.preloadModels([sp, to], 'cinema');
      p.stage.setBattler(ref, descriptor(man, sp, `battler:${side}:${sp}`));
      const clock = cineClock(atMs);
      cineSwap = () => { if (clock() >= TRANSFORMATION.swapMs) { cineSwap = null; p.stage.setBattler(ref, descriptor(man, to, `battler:${side}:${to}`, false, aura)); } };
      return p.stage.transform(ref, kind, { aura, clock });
    };
    const faceoff = (atMs?: number): boolean => { paused = true; return p.stage.faceoff(typesOf(mine)[0], typesOf(foe)[0], cineClock(atMs)); };
    const send = (side: 0 | 1): void => p.stage.sendOut(side, null, 900);
    extraTicks.push(() => cineSwap?.());
    Object.assign(out, { transform, faceoff, send, cineSeek: (ms: number) => { cineAt = ms; } });
    const sigQ = q.get('sig');
    if (sigQ !== null) {
      paused = true;
      const side = (q.get('sigSide') === '1' ? 1 : 0) as 0 | 1;
      const again = (): void => { signature(sigQ, side); setTimeout(again, 4000); };
      if (q.get('sigAuto') !== '0') setTimeout(again, 1500);
    } else if (new URLSearchParams(location.search).get('auto') !== '0') void loop();
  }

  // `?demo=raid` (2026-12-14, giant raids): four creatures in the near row against a giant boss far beyond the ring
  // (`&boss=`, `&near=a,b,c,d`); `giant(slot, on)` Gigantifies one, `hit(slot)` plays a near creature's move at the boss,
  // `roar()` the boss's move at the row; `&auto=0` holds still (screenshots).
  if (mode === 'raid') {
    const q = new URLSearchParams(location.search);
    const at = { x: Number(q.get('ax') ?? focus.x - 0.4), z: Number(q.get('az') ?? focus.z + 9) };
    if (q.get('panel') !== '0') {
      const panel = document.createElement('div');
      panel.id = 'sandbox-battle-panel';
      panel.textContent = 'battle panel (DOM stand-in)';
      Object.assign(panel.style, { position: 'fixed', left: '24px', right: '24px', bottom: '24px', height: '28vh', background: 'rgba(20, 24, 22, 0.86)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: '12px', color: '#9aa39c', font: '12px system-ui', padding: '16px', boxSizing: 'border-box', pointerEvents: 'none' });
      document.body.appendChild(panel);
      const measure = (): void => { const rc = panel.getBoundingClientRect(); p.setBattleInsets(0, Math.max(0, window.innerHeight - rc.top)); };
      measure();
      new ResizeObserver(measure).observe(panel);
    }
    p.stage.dress(at, 'grove', ['walker0']);
    const stageG = p.stage as unknown as { setGiantLayout(on: boolean): void; setGiant(ref: { side: 0 | 1; slot: number }, on: boolean, ms: number): void };
    stageG.setGiantLayout(true);
    p.rig.pushIn(at, 600);
    const pick = (i: number): string => species[i % species.length]!;
    const nearIds = (q.get('near') ?? '').split(',').filter((x) => x !== '');
    const row = [0, 1, 2, 3].map((i) => nearIds[i] ?? pick(i + 2));
    const bossId = q.get('boss') ?? (species.includes('snapling') ? 'snapling' : pick(1));
    await bindSpecies([...row, bossId]);
    const refs = row.map((_, slot) => ({ side: 0 as const, slot }));
    const boss = { side: 1 as const, slot: 0 };
    row.forEach((sp, slot) => { p.stage.setBattler(refs[slot]!, descriptor(man, sp, `raid:${slot}:${sp}`)); p.stage.setPose(refs[slot]!, 'enter', 450); });
    p.stage.setBattler(boss, descriptor(man, bossId, `raid:boss:${bossId}`));
    p.stage.setPose(boss, 'enter', 450);
    const typeVfx = (sp: string): VfxId => `type_${typesOf(sp)[0].toLowerCase()}` as VfxId;
    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    const hit = async (slot: number): Promise<void> => {
      const r = refs[slot]!;
      p.stage.setPose(r, 'lunge', 300);
      await wait(160);
      p.stage.vfx(typeVfx(row[slot]!), r, boss, 700);
      await wait(400);
      p.stage.vfx('impact_normal', r, boss, 300);
      p.stage.setPose(boss, 'hurt', 240);
    };
    const roar = async (): Promise<void> => {
      p.stage.setPose(boss, 'windup', 300); p.rig.cue('wide', 0);
      await wait(300);
      for (const r of refs) p.stage.vfx(typeVfx(bossId), boss, r, 700);
      await wait(420);
      for (const r of refs) p.stage.setPose(r, 'hurt', 240);
      p.rig.shake(0.4, 260);
    };
    const giant = (slot: number, on: boolean): void => { stageG.setGiant(refs[slot]!, on, 900); if (on) p.rig.shake(0.3, 400); };
    Object.assign(out, { at, hit, roar, giant, battlers: () => [...refs.map((r) => p.stage.battler(r)), p.stage.battler(boss)] });
    if (q.get('auto') !== '0') {
      void (async () => {
        for (let n = 0; ; n++) {
          await wait(900);
          await hit(n % 4);
          if (n % 4 === 3) { await wait(600); await roar(); }
          if (n === 2) giant(0, true);
          if (n === 14) giant(0, false);
        }
      })();
    }
  }

  if (mode === 'evolve') {
    // §10.7.5 evolution sequence: `&from=bramblecub&to=briarbear` (default), `&reduced=1`, `&look=`; the local player
    // stands at the focus facing the camera; `part3.evo.play(reduced?)`, `skip()`, `step(ms)` (with `pause(true)`),
    // `state()`. `&auto=1` plays once on load.
    const q = new URLSearchParams(location.search);
    const from = q.get('from') ?? 'bramblecub'; const to = q.get('to') ?? 'briarbear';
    const need = new Set([man.sprites[from]?.front.atlas, man.sprites[from]?.back.atlas, man.sprites[to]?.front.atlas, man.sprites[to]?.back.atlas]);
    const extra = man.atlases.filter((a) => need.has(a.id) && !zoneAtlases.includes(a.id)).map(atlasSet);
    walkers.forEach((_, i) => p.actors.despawn(`walker${i}`));
    walkersOn = false;
    const fwd = p.rig.dioramaForward(new Vector3());
    const faceCam = Math.atan2(-fwd.x, -fwd.z);
    const ground = (x: number, z: number): number => ((api.zone as (() => { collider: { sampleClamped(x: number, z: number): number } } | null) | undefined)?.()?.collider.sampleClamped(x, z) ?? 0);
    const me = { x: focus.x + Number(q.get('dx') ?? 0), z: focus.z + Number(q.get('dz') ?? 0) };
    p.actors.spawn('me', { look: q.get('look') ?? 'casual_male', name: 'Rowan', guildTag: '', isLocal: true });
    p.actors.setTransform('me', me.x, me.z, faceCam + Number(q.get('face') ?? 0), false, false);
    p.rig.setFocus(me.x, ground(me.x, me.z), me.z);
    p.hud.set({ nameplates: [], chat: [], prompt: null, zoneName: null, questHint: null, party: [] });
    // a wild creature of the zone a few metres off, as the client's SpawnViews would show one (`&wild=0` hides it):
    // the atlas billboard programs (beauty + sun shadow) exist before the sequence, as they do in play
    if (q.get('wild') !== '0') {
      const wildBb = p.sprites.acquire(descriptor(man, species[1] ?? species[0]!, 'evo:wild'));
      wildBb.setFacing('front');
      const wx = me.x - fwd.x * 2 - fwd.z * 5; const wz = me.z - fwd.z * 2 + fwd.x * 5;
      wildBb.setPosition(wx, ground(wx, wz), wz);
      r.scene.add(wildBb.object);
    }
    const host2 =host as unknown as { post: { uniforms: { exposure: { value: number }; vignette: { value: number } } } };
    const phases: { phase: string; at: number }[] = [];
    let handle: ReturnType<typeof p.stage.evolve> | null = null;
    let clock = 0;
    // programs three holds (WGSL keys → names): what the sequence compiles, if anything
    const progs = (): Map<string, string> => {
      const pr = (r.renderer as unknown as { _pipelines?: { programs?: { vertex: Map<string, { name: string }>; fragment: Map<string, { name: string }> } } })._pipelines?.programs;
      const m = new Map<string, string>();
      if (pr) { for (const [k, v] of pr.vertex) m.set(`v:${k}`, `v:${v.name}`); for (const [k, v] of pr.fragment) m.set(`f:${k}`, `f:${v.name}`); }
      return m;
    };
    let progsAtPlay = new Map<string, string>();
    const newPrograms = (): string[] => { const now = progs(); const outN: string[] = []; for (const [k, n] of now) if (!progsAtPlay.has(k)) outN.push(n); return outN; };
    const play = (reduced = q.get('reduced') === '1'): void => {
      void Promise.all(extra.map((s) => p.sprites.bindAtlas(s)));            // the sequence waits for the binds
      progsAtPlay = progs();
      phases.length = 0; clock = 0;
      handle = p.stage.evolve({
        from: descriptor(man, from, `evo:${from}`), to: descriptor(man, to, `evo:${to}`), at: me, reduced, cheer: 'me',
        onPhase: (ph) => phases.push({ phase: ph, at: Math.round(clock) }),
      });
    };
    extraTicks.push((dt) => { clock += dt; });
    const evo = {
      play,
      /** Resolves when the zone's background compile is done (measure programs only after it). */
      idle: async () => { await (r.compileIdle?.() ?? Promise.resolve()); return r.renderer.info.memory.programs; },
      skip: () => handle?.skip(),
      /** Advances `ms` of frames at 60 Hz with the loop paused (`__ewaSandbox.pause(true)` first). */
      step: (ms: number) => { const n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) r.frame(1000 / 60); },
      state: () => {
        const s = p.stage.evolution;
        return {
          phase: handle?.phase ?? null, clock: s?.clock ?? null, bound: s?.bound ?? null, phases: [...phases],
          sample: s ? { ...s.lastSample } : null, exposure: host2.post.uniforms.exposure.value, vignette: host2.post.uniforms.vignette.value,
          light: p.stage.beaconLights[0]!.intensity, programs: r.renderer.info.memory.programs, live: p.sprites.stats().live,
          rig: p.rig.currentMode, blend: p.rig.shotBlend, newPrograms: newPrograms(),
        };
      },
    };
    Object.assign(out, { evo });
    if (q.get('auto') === '1') setTimeout(() => play(), 300);
  }

  if (mode === 'hatch') {
    // §10.7.19 an egg hatches: `&species=dustcub&tier=rare&shiny=1&bandborn=1&reduced=1`; `part3.hatch.play(over?)`, `.tap()`, `.skip()`, `.leave()`,
    // `.at(phase, ms, cracks?)` = a new egg run to that moment frame by frame with the loop paused, `.state()`. `&auto=1` plays once on load.
    const q = new URLSearchParams(location.search);
    const id = q.get('species') ?? 'dustcub';
    walkers.forEach((_, i) => p.actors.despawn(`walker${i}`));
    walkersOn = false;
    const fwd = p.rig.dioramaForward(new Vector3());
    const ground = (x: number, z: number): number => ((api.zone as (() => { collider: { sampleClamped(x: number, z: number): number } } | null) | undefined)?.()?.collider.sampleClamped(x, z) ?? 0);
    const me = { x: focus.x + Number(q.get('dx') ?? 0), z: focus.z + Number(q.get('dz') ?? 0) };
    p.actors.spawn('me', { look: q.get('look') ?? 'casual_male', name: 'Rowan', guildTag: '', isLocal: true });
    p.actors.setTransform('me', me.x, me.z, Math.atan2(-fwd.x, -fwd.z), false, false);
    p.rig.setFocus(me.x, ground(me.x, me.z), me.z);
    p.hud.set({ nameplates: [], chat: [], prompt: null, zoneName: null, questHint: null, party: [] });
    await bindSpecies([id]);
    const t1 = performance.now();
    await p.stage.prepareHatch();
    console.info(`[part3] the hatch's stage compiled in ${(performance.now() - t1).toFixed(0)} ms`);
    const beats: { phase: string; n: number; tier: string }[] = [];
    type Over = { species?: string; tier?: 'common' | 'uncommon' | 'rare'; shiny?: boolean; bandborn?: boolean; reduced?: boolean };
    let handle: ReturnType<typeof p.stage.hatch> | null = null;
    const play = (o: Over = {}): void => {
      beats.length = 0;
      const sp = o.species ?? id; const own = SPECIES.find((x) => x.id === sp)?.rarity ?? 'common';
      const tier = o.tier ?? (q.get('tier') as Over['tier'] | null) ?? (own === 'common' || own === 'uncommon' ? own : 'rare');
      const shiny = o.shiny ?? q.get('shiny') === '1';
      const d = descriptor(man, sp, `hatch:${sp}`);
      handle = p.stage.hatch({
        creature: shiny ? { ...d, isShiny: true, shinyPalette: { hue: 150, saturation: 1.1, lightness: 1.05 } } : d, tier, shiny, bandborn: o.bandborn ?? q.get('bandborn') === '1', at: me,
        reduced: o.reduced ?? q.get('reduced') === '1', onBeat: (b) => beats.push({ ...b }),
      });
    };
    const step = (ms: number): void => { const n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) r.frame(1000 / 60); };
    const hatch = {
      play, step, tap: () => handle?.tap(), skip: () => handle?.skip(), leave: () => handle?.leave(),
      /** Runs a new egg to `ms` into `phase` (the `cracks`th time round for `rock` / `crack`); the caller pauses the loop first. */
      at: async (phase: string, ms: number, cracks = 0, o: Over = {}) => {
        await bindSpecies([o.species ?? id]);
        play(o);
        for (let i = 0; i < 2400; i++) {
          const s = p.stage.hatching.current?.state;
          if (s === undefined) break;
          if (s.phase === phase && s.cracks >= cracks && s.tau >= ms) break;
          if (s.waiting) await new Promise((res) => setTimeout(res, 16));
          r.frame(1000 / 60);
        }
        return hatch.state();
      },
      state: () => ({ ...(p.stage.hatching.current?.state ?? { phase: 'done' }), beats: [...beats], rig: p.rig.cine.k, body: p.stage.hatching.current?.creature.hasBody ?? null }),
    };
    Object.assign(out, { hatch });
    if (q.get('auto') === '1') setTimeout(() => play(), 300);
  }

  // the sandbox walkers move inside the renderer's frame (before the actor pool's hook), so `shot()` frames animate too
  (host as unknown as { hooks: FrameHook[] }).hooks.unshift({ update: (dt: number) => walk(Math.min(100, dt)) });
  out.focus = focus;
  out.probeFocus = () => new Vector3().copy(p.rig.focus);
  void host;
}
