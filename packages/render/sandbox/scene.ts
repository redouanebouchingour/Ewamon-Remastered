/**
 * `?zone=<zone>&demo=scene&id=<scene id>` (2026-12-23): a cutscene of content `SCENES` in its own zone, without server or client
 * (`&interior=<hall id>&at=arena` for one in a hall). `&part=<n>` picks the part, `&t=<ms>` where it stands, `&play=1` starts it, `&partner=<id>` the
 * opening's second half. A bar along the bottom scrubs it (arrow keys: a frame, with shift a second; space plays).
 *
 * `__ewaSandbox.scene`: `load(id, part)`, `seek(ms)`, `play(on)`, `info()` (length, shots, lines), `ready()`, `cam()` (where the lens
 * stands now, in the part's own axes: paste it into a shot).
 */
import { LEAGUE, beatDoneFlag, harvestStateFor, OPENING_EXIT, SCENES, SPECIES, STORY, compilePart, interiorsFor, leaderSpot, leadersOf, openingEnd, partTime, personLook, seatCrowd, staticSpot, staticsFor, zone, ZONES } from '@ewa/content';
import type { CastMember, OpeningStarter, PartTimeline, SceneDef, ScenePart, ZoneId } from '@ewa/content';
import { Vector3 } from 'three/webgpu';
import { SCENE, part3Of } from '../src/index.js';
import type { CastBody, HarvestLevel, Renderer, StageCast, WeatherKind } from '../src/index.js';
import { TITLE_FILM } from './titleFilm.js';
import { atlasSet, descriptor, loadManifest } from './part3.js';

function sceneOf(q: URLSearchParams): SceneDef | null {
  const id = q.get('id') ?? '';
  const partner = q.get('partner');
  return id === 'opening' && partner !== null ? openingEnd(partner as OpeningStarter) : ([...SCENES, ...TITLE_FILM].find((s) => s.id === id) ?? null);
}

function frameOf(p: ScenePart): { x: number; z: number; yaw: number } {
  const a = p.anchor;
  const toward = (x: number, z: number): number => Math.atan2(-x, -z);
  if (a.kind === 'point') return { x: a.x, z: a.z, yaw: a.yaw };
  if (a.kind === 'player') return { x: OPENING_EXIT.x, z: OPENING_EXIT.z, yaw: 0 };
  if (a.kind === 'npc') { const n = zone(p.zoneId!).npcs.find((x) => x.id === a.id)!; return { x: n.x, z: n.z, yaw: toward(n.x, n.z) }; }
  if (a.kind === 'static') { const s = staticSpot(staticsFor(p.zoneId!).find((q) => q.species === a.species)!); return { x: s.x, z: s.z, yaw: toward(s.x, s.z) }; }
  for (const hall of interiorsFor(p.zoneId!)) {
    const l = leadersOf(hall).find((x) => x.leagueId === a.leagueId);
    if (l !== undefined) { const at = leaderSpot(l, new Set(STORY.flatMap((b) => b.set))); return { x: at.x, z: at.z, yaw: l.yaw }; }
  }
  return { x: 0, z: 0, yaw: 0 };
}

/** How grey the zone is when the story comes to this scene (the game's own state), so what is lit here is what a player sees. */
function ownHarvest(d: SceneDef, zoneId: ZoneId | null): HarvestLevel {
  if (zoneId === null) return 0;
  const at = STORY.findIndex((b) => b.id === d.beatId);
  const done = at < 0 ? (d.size === 'entrance' ? [] : STORY) : STORY.slice(0, d.phase === 'after' ? at + 1 : at);
  return { intact: 0, thinning: 1, harvested: 2 }[harvestStateFor(zoneId, new Set(done.map((b) => beatDoneFlag(b.id))))] as HarvestLevel;
}

const lookOf = (zoneId: ZoneId, npc: string): string =>
  zone(zoneId).npcs.find((n) => n.id === npc)?.look ?? ZONES.flatMap((z) => z.npcs).find((n) => n.id === npc)?.look ?? LEAGUE.find((l) => l.id === npc)?.look ?? 'casual_male';

export async function startSceneDemo(r: Renderer, api: Record<string, unknown>): Promise<void> {
  const q = new URLSearchParams(location.search);
  const p3 = part3Of(r)!;
  const man = await loadManifest();
  p3.sprites.setModels(true);
  // a creature shows once the atlas of its card is bound, though its body is what is drawn
  const bind = (id: string): void => { const a = man.atlases.find((x) => x.species.includes(id)); if (a !== undefined) void p3.sprites.bindAtlas(atlasSet(a)); };
  await p3.actors.preloadLooks([]);
  let def = sceneOf(q);
  let tl: PartTimeline | null = null;
  let frame = { x: 0, z: 0, yaw: 0 };
  let t = Number(q.get('t') ?? 0);
  let playing = q.get('play') === '1';

  const load = (id: string, n = 0): PartTimeline | null => {
    if (def?.id !== id) def = [...SCENES, ...TITLE_FILM].find((s) => s.id === id) ?? def;   // `&partner=` already picked the opening's end
    if (def === null) return null;
    const written = def.parts[n]!;
    const part: ScenePart = { ...written, cast: written.cast.flatMap((c) => (c.kind === 'crowd' ? seatCrowd(c) : [c])) };
    const beat = STORY.find((b) => b.id === def!.beatId) ?? null;
    tl = compilePart(part, { beat });
    frame = frameOf(part);
    for (const c of part.cast) if (c.kind === 'creature') bind(c.species);
    const bodies: Record<string, CastBody> = {};
    const cast: StageCast[] = [];
    for (const c of part.cast) {
      if (c.kind === 'crowd') continue;
      const { body, heightM } = bodyOf(c, part.zoneId!);
      bodies[c.id] = body;
      cast.push({ id: c.id, kind: c.kind === 'player' ? 'person' : c.kind, heightM, at: c.at, yaw: c.yaw, hidden: c.hidden === true, listens: c.kind === 'player' });
    }
    let look: number | null = null;
    r.setSceneMode?.(true);
    p3.scenes.begin({
      part: { timeline: tl, cast, frame, time: partTime(part), weather: part.weather ?? null, harvest: part.harvest ?? ownHarvest(def, part.zoneId) },
      bodies,
      env: {
        time: (x) => r.setTimeOfDay(x),
        weather: (w) => r.setWeather(w as WeatherKind),
        grey: (level, under, x, z, radius) => {
          const base: HarvestLevel = Number.isFinite(radius) ? under : level;
          if (base !== look) { look = base; r.setHarvestLevel(base); }
          if (Number.isFinite(radius)) r.setHarvestWave?.(level, x, z, radius);
        },
      },
      clock: () => t,
      voice: () => null,
      onCue: () => undefined,
    });
    return tl;
  };
  function bodyOf(c: Exclude<CastMember, { kind: 'crowd' }>, zoneId: ZoneId): { body: CastBody; heightM: number } {
    switch (c.kind) {
      case 'person': {
        const look = personLook(c.look ?? lookOf(zoneId, c.npc!), c.name);
        return { body: { kind: 'person', look, name: c.name }, heightM: (p3.actors.sizeOf(look)?.eyeM ?? 1.35) / SCENE.head };
      }
      case 'player': return { body: { kind: 'person', look: 'casual_male', name: '' }, heightM: 1.75 };
      case 'creature': return { body: { kind: 'creature', sprite: descriptor(man, c.species, `scene:${c.id}`), scale: c.scale ?? 1 }, heightM: (SPECIES.find((s) => s.id === c.species)?.heightM ?? 1) * (c.scale ?? 1) };
      case 'prop': return {
        body: {
          kind: 'prop', model: c.model, scale: c.scale ?? 1,
          ...(c.held !== undefined ? { held: { by: c.held.by, left: c.held.hand === 'left', at: c.at, yaw: c.yaw, tilt: c.held.tilt ?? 0 } } : {}),
          ...(c.on !== undefined ? { on: c.on } : {}),
        },
        heightM: 1,
      };
    }
  }

  const bar = document.createElement('input');
  bar.type = 'range'; bar.min = '0'; bar.step = '1';
  bar.style.cssText = 'position:fixed;left:2%;right:2%;bottom:8px;width:96%;z-index:9';
  const text = document.createElement('div');
  text.style.cssText = 'position:fixed;left:0;right:0;bottom:44px;text-align:center;font:600 20px/1.35 sans-serif;color:#fff;text-shadow:0 1px 4px #000;z-index:9;pointer-events:none';
  document.body.append(text, bar);
  bar.oninput = () => { playing = false; t = Number(bar.value); };
  window.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 1000 : 40;
    if (e.code === 'ArrowRight') { playing = false; t += step; }
    else if (e.code === 'ArrowLeft') { playing = false; t = Math.max(0, t - step); }
    else if (e.code === 'Space') playing = !playing;
    else return;
    e.preventDefault();
  });
  let last = performance.now();
  const tick = (now: number): void => {
    if (tl !== null) {
      if (playing) t += Math.min(100, now - last);
      if (t >= tl.totalMs) { t = tl.totalMs - 1; playing = false; }
      bar.max = String(tl.totalMs); bar.value = String(t);
      const l = tl.lines.find((x) => t >= x.start && t < x.end);
      const shot = tl.shots.findIndex((x) => t < x.end);
      const said = l === undefined ? '' : `${l.speaker}: ${l.text}`;
      const line = `${said}${said === '' ? '' : '  '}[${def?.id} shot ${shot + 1}/${tl.shots.length} ${(t / 1000).toFixed(1)} s]`;
      if (text.textContent !== line) text.textContent = line;
    }
    last = now;
    requestAnimationFrame(tick);
  };
  load(def?.id ?? '', Number(q.get('part') ?? 0));
  requestAnimationFrame(tick);

  const v = new Vector3();
  api['scene'] = {
    load: (id: string, n = 0) => { t = 0; return load(id, n)?.totalMs ?? null; },
    seek: (ms: number) => { playing = false; t = ms; },
    play: (on: boolean) => { playing = on; },
    ready: () => p3.scenes.ready,
    info: () => (tl === null ? null : { id: def?.id, zone: def?.parts[0]?.zoneId, ms: tl.totalMs, shots: tl.shots.map((s) => [s.start, s.end]), lines: tl.lines.map((l) => [l.start, l.end, l.speaker, l.text]) }),
    cam: () => {
      const c = p3.rig.camera;
      c.getWorldDirection(v);
      const local = (x: number, z: number): [number, number] => [-(x * Math.cos(frame.yaw) - z * Math.sin(frame.yaw)), x * Math.sin(frame.yaw) + z * Math.cos(frame.yaw)];
      const [px, pz] = local(c.position.x - frame.x, c.position.z - frame.z);
      const [dx, dz] = local(v.x, v.z);
      return { pos: [px, c.position.y, pz].map((n) => Number(n.toFixed(2))), dir: [dx, v.y, dz].map((n) => Number(n.toFixed(3))), fov: Number(c.fov.toFixed(1)) };
    },
  };
}
