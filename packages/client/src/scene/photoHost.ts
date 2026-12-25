/**
 * Photo mode in the world: what World3D lends it, gathered in one place (as `cutsceneHost.ts` does for a scene). World3D calls
 * `frame` before each render; the overlay (`photo/PhotoMode.tsx`) reaches it through the seam in `photo/state.ts`.
 *
 * While it is open the server's hour, weather and story changes wait (`SceneDirector.hold`), the player's keys are off
 * (`worldBlocked` reads `photoOpen`) and the canvas HUD is hidden; other players, creatures, wind and water go on. Nothing is
 * sent to the server. `close` gives everything back in one step, whoever asked for it: Esc, a battle, a scene, a lost
 * connection, a challenge that needs an answer. A picture that was taken and not kept yet outlives all of those but the player's own `leave`.
 */
import { Vector3 } from 'three';
import { PHOTO_CAMERA, createPhotoStudio, rendererInternals } from '@ewa/render';
import type { CastBox, EmoteId, Part3, Renderer, WeatherKind } from '@ewa/render';
import { ASPECTS, CAPTION_FONTS, OUT, composePhoto, photoName, plainCopy, pngNow } from '../photo/compose';
import { bindPhotoStage, captionOf, inPicture, isPhotoKey, PHOTO_KEYS, usePhotoStore } from '../photo/state';
import type { PhotoMember, PhotoMove, PhotoShot, PhotoStage, PhotoWish } from '../photo/state';
import { teamSetup } from './PhotoTeam';
import type { PhotoTeam } from './PhotoTeam';
import type { TeamSetup } from '../photo/lineup';
import { toast } from '../state/notifications';
import type { SceneDirector } from './SceneDirector';

/** How long a request from the menu waits for the menu to be gone. */
const WAIT_MS = 1200;
/** Radians a pixel of a drag turns the camera. */
const DRAG_RAD = 0.0052;
/** Held keys, per second: radians, share of the distance, metres per metre of distance, degrees. */
const KEY = { orbit: 1.15, dolly: 1.1, pan: 0.6, roll: 32 } as const;
/** An emote is started again when this share of it is left, so the pose never drops. */
const AGAIN = 0.05;
/** What grows on the ground a lens looks over (m). */
const GRASS_M = 0.35;
/** The head turns this far to the lens (rad); past it the whole trainer turns. */
const NECK = 0.9;

export interface PhotoHostDeps {
  readonly renderer: Renderer;
  readonly part3: Part3;
  readonly director: Pick<SceneDirector, 'hold' | 'handle' | 'pocket' | 'currentZone'>;
  selfId(): string;
  selfPose(): { readonly x: number; readonly z: number; readonly angle: number };
  /** what stands in the way of opening it, or ends it; 'menu' = a panel still closing; null = nothing */
  refusal(): string | null;
  zoneName(): string;
  trainerName(): string;
  /** the lead walks with the player here */
  hasFollower(): boolean;
  riding(): boolean;
  /** the party on its feet, the lead first */
  members(): readonly PhotoMember[];
  /** its bodies in the picture (null: test fakes, a zone without them) */
  readonly team: Pick<PhotoTeam, 'gather' | 'dismiss' | 'frame' | 'frameLead' | 'arrived' | 'cast'> | null;
  /** nothing solid stands between two points */
  clearLine(ax: number, az: number, bx: number, bz: number): boolean;
  /** the player sits at a fire with the team */
  atFire(): boolean;
  /** the camera is inside the trainer's head: a picture starts in front of them instead */
  firstPerson(): boolean;
  setHudVisible(on: boolean): void;
  hudVisible(): boolean;
  /** the shutter */
  click(): void;
  /** a picture was kept: who is in it and the occasion */
  kept(shot: PhotoShot): void;
}

export interface PhotoHost {
  readonly active: boolean;
  /** The lens' yaw (diorama convention), for the walls a hall leaves out. */
  readonly yaw: number;
  /** The picture is being written: the world draws nothing meanwhile (`toBlob` works in idle time, and a busy loop leaves none). */
  readonly developing: boolean;
  frame(dtRealMs: number): void;
  close(): void;
  dispose(): void;
}

export function createPhotoHost(d: PhotoHostDeps): PhotoHost | null {
  const { renderer: r, part3: p3 } = d;
  const ground = (x: number, z: number): number | null => {
    const c = d.director.handle?.collider as { surfaceY?(x: number, z: number): number; sample(x: number, z: number): number } | undefined;
    const y = c?.surfaceY?.(x, z) ?? c?.sample(x, z);
    return y !== undefined && Number.isFinite(y) ? y : null;
  };
  const made = createPhotoStudio(r, ground);
  if (made === null) return null;
  const studio = made;
  const feet = new Vector3();
  const head = new Vector3();
  const held = new Set<PhotoMove>();
  const canvas = r.renderer.domElement as HTMLCanvasElement;
  let wanted = 0;
  let zone: string | null = null;
  let hour = 0;
  let weather: WeatherKind = 'none';
  let shown: { time: number; weather: WeatherKind } | null = null;
  let pose = 0;
  let shots = 0;
  let developing = false;
  /** ends the wait for the PNG that is being written: at once (true), or without it */
  let finish: ((keep: boolean) => void) | null = null;
  let wish: PhotoWish | null = null;
  /** who is called out now: the team, the lead alone, or nobody */
  let out: '' | 'team' | 'lead' = '';
  let called = false;
  /** the lens is where `frameAll` put it: a new shape is framed again */
  let framed = false;
  let frameNext = false;
  let shape = '';

  const feetNow = (): Vector3 => {
    const p = d.selfPose();
    return p3.actors.feetOf(d.selfId(), feet) ?? feet.set(p.x, ground(p.x, p.z) ?? 0, p.z);
  };

  function begin(): void {
    const day = rendererInternals(r)?.day;
    zone = d.director.currentZone;
    hour = day?.timeOfDay ?? 0.5;
    weather = day?.currentWeather ?? 'none';
    shown = { time: hour, weather };
    pose = 0;
    held.clear();
    called = wish?.who === 'lead';
    const own = d.selfPose();
    d.director.hold(true);
    d.setHudVisible(false);
    studio.begin(feetNow(), d.firstPerson() ? own.angle : null);
    // a caption in the wrong face is a caption nobody designed
    for (const f of CAPTION_FONTS) void document.fonts?.load(f).catch(() => undefined);
    usePhotoStore.getState().begin(
      {
        zone: d.zoneName(), trainer: d.trainerName(), hour, team: d.members(), lead: d.hasFollower(), indoors: d.director.pocket !== null, riding: d.riding(),
        fire: d.atFire(), gather: d.team !== null && d.members().length > 0 && (d.atFire() || (d.director.pocket === null && !d.riding())), about: wish?.about ?? null,
        one: studio.size(1) ?? { width: canvas.width, height: canvas.height }, two: studio.size(2),
      },
      { fov: Math.round(studio.camera.fov), who: d.atFire() ? 'team' : (wish?.who ?? 'lead'), ...(wish !== null ? { frame: 'title' as const, trainerLooks: true } : {}) },
    );
  }

  function close(): void {
    wanted = 0;
    wish = null;
    if (!studio.active) return;
    held.clear();
    const id = d.selfId();
    studio.end();
    if (shown !== null && shown.weather !== weather) r.setWeather(weather);
    d.team?.dismiss();
    out = ''; called = framed = frameNext = false;
    p3.followers.setPosed(null);
    p3.actors.setHidden(id, false);
    p3.actors.setSceneLook(id, null);
    p3.actors.clearScene(id);
    if (pose !== 0) p3.actors.setEmote(id, 0);
    pose = 0;
    shown = null;
    // the hour, the weather and what the story changed meanwhile, as the server has them now
    if (d.director.currentZone === zone) r.setTimeOfDay(hour);
    d.director.hold(false);
    d.setHudVisible(d.hudVisible());
    usePhotoStore.getState().end();
    // the world draws again from here on, and leaves `toBlob` no time to end
    finish?.(true);
  }

  /** The player's own way out: nothing stays behind. */
  function leave(): void {
    finish?.(false);
    close();
    usePhotoStore.getState().setShot(null);
  }

  /** The held keys, as motion of this frame. */
  function move(dt: number): void {
    if (held.size === 0) return;
    const s = Math.min(100, dt) / 1000;
    const c = studio.camera;
    const on = (a: PhotoMove, b: PhotoMove): number => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
    c.orbit(on('orbitLeft', 'orbitRight') * -KEY.orbit * s, on('orbitUp', 'orbitDown') * KEY.orbit * s);
    c.dolly(Math.exp(on('farther', 'nearer') * KEY.dolly * s));
    const m = KEY.pan * Math.max(1, c.distance) * s;
    c.pan(on('panRight', 'panLeft') * m, 0, on('rise', 'sink') * m);
    const roll = on('rollRight', 'rollLeft') * KEY.roll * s;
    if (roll !== 0) {
      const st = usePhotoStore.getState();
      st.set({ roll: Math.min(PHOTO_CAMERA.rollMax, Math.max(-PHOTO_CAMERA.rollMax, st.setup.roll + roll)) });
    }
  }

  function applyCast(dtMs: number): void {
    const { setup: s, info } = usePhotoStore.getState();
    const id = d.selfId();
    p3.actors.setHidden(id, !s.trainer, true);
    // a hidden body that emotes would show its hands (the first-person view), so it does not
    const want = s.trainer ? s.pose : 0;
    if (want !== pose) {
      pose = want;
      p3.actors.setEmote(id, want);
    } else if (want !== 0) {
      const e = p3.actors.emoteOf(id);
      if (e.n !== want || e.left < AGAIN) p3.actors.setEmote(id, want as EmoteId);
    }
    const at = d.selfPose();
    const lens = studio.camera.position;
    p3.actors.setSceneLook(id, s.trainer && s.trainerLooks ? head.copy(lens) : null);
    if (s.trainerLooks && !d.riding()) {
      const to = Math.atan2(lens.x - at.x, lens.z - at.z);
      const off = Math.atan2(Math.sin(to - at.angle), Math.cos(to - at.angle));
      // an emote has the head to itself: the body does all of the turning then
      const neck = want === 0 ? NECK : 0;
      const turn = Math.abs(off) <= neck ? at.angle : to - Math.sign(off) * neck * 0.5;
      r.actors.setTransform(id, at.x, at.z, turn, false, false);
    }
    // at a fire they lie there whatever is chosen: nobody in the picture is everybody out of sight
    const all = info?.gather === true && (s.who === 'team' || info.fire);
    if (s.who !== 'lead') called = false;
    const want2 = all ? 'team' : called && info?.gather === true ? 'lead' : '';
    if (d.team !== null && want2 !== out) {
      out = want2;
      if (out === '') d.team.dismiss(); else { d.team.gather(at.x, at.z, studio.camera.yaw, out === 'lead' ? (info?.team[0]?.id ?? null) : null); frameNext = true; }
    }
    const lead = info?.team[0];
    const own = lead === undefined ? null : teamSetup(s.team, lead.id);
    p3.followers.setPosed(id, own === null || own.look === 'lens', s.who === 'lead' && out === '');
    if (d.team === null) return;
    head.set(at.x, (ground(at.x, at.z) ?? 0) + (p3.actors.heightOf?.(id) ?? 1.6) * 0.86, at.z);
    const dt = Math.min(100, dtMs) / 1000; const of = (k: string): TeamSetup => (s.who === 'team' || out === 'lead' ? teamSetup(s.team, k) : { ...teamSetup(s.team, k), on: false });
    if (out !== '') d.team.frame(dt, of, lens, head);
    else if (s.who === 'lead' && lead !== undefined && info?.lead === true) d.team.frameLead(dt, (k) => teamSetup(s.team, k), lens, head);
  }

  /** Everybody who is in it, in it: from where the lens looks now, or at a fire from over the flames, and never from inside a rock. */
  function frameCast(): void {
    const { setup: s, info } = usePhotoStore.getState();
    const at = d.selfPose(); const y = ground(at.x, at.z) ?? 0;
    const cast: CastBox[] = s.trainer ? [{ x: at.x, y, z: at.z, r: 0.35, h: p3.actors.heightOf?.(d.selfId()) ?? 1.6 }] : [];
    if (out !== '') cast.push(...(d.team?.cast((k) => (s.who === 'none' ? { ...teamSetup(s.team, k), on: false } : teamSetup(s.team, k))) ?? []));
    else if (s.who === 'lead' && p3.followers.positionOf(d.selfId(), head) !== null) cast.push({ x: head.x, y: head.y, z: head.z, r: 0.5, h: 0.9 });
    if (cast.length === 0) return;
    const screen = canvas.clientWidth > 0 && canvas.clientHeight > 0 ? canvas.clientWidth / canvas.clientHeight : canvas.width / Math.max(1, canvas.height); const c = studio.camera;
    const from = info?.fire === true && !framed ? at.angle : c.yaw;
    const put = (off: number, pitch: number): void => c.frameCast(cast, from + off, pitch, ASPECTS[s.aspect] ?? screen, screen, s.frame === 'title' || s.frame === 'broadcast' ? 0.24 : 0.08);
    // the lowest look that has everybody in sight, from this side or another; where there is none, the best there is
    let best = -1; let at0 = 0; let at1 = 0;
    search: for (const pitch of [0.16, 0.3, 0.45, 0.65]) for (const off of info?.fire === true && !framed ? [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2, -2, 3.1] : [0]) {
      put(off, pitch);
      const seen = cast.filter((b) => inSight(c.position, b) && !cast.some((o) => o !== b && hides(c.position, o, b))).length + (d.clearLine(c.position.x, c.position.z, c.target.x, c.target.z) ? 0.5 : 0);
      if (seen > best) { best = seen; at0 = off; at1 = pitch; }
      if (seen > cast.length) break search;
    }
    put(at0, at1);
    usePhotoStore.getState().set({ roll: 0 });
    framed = true; shape = `${s.aspect}:${s.frame}:${s.fov}`;
  }

  /** `o` stands before `b` for a lens at `from`, over more than half of them. */
  function hides(from: Vector3, o: CastBox, b: CastBox): boolean {
    const od = Math.hypot(o.x - from.x, o.z - from.z); const bd = Math.hypot(b.x - from.x, b.z - from.z);
    if (od >= bd || od < 0.1) return false;
    const apart = Math.abs(Math.sin(Math.atan2(o.x - from.x, o.z - from.z) - Math.atan2(b.x - from.x, b.z - from.z))) * bd;
    // how wide `o` is where `b` stands, and how high it reaches there
    const k = bd / od;
    return apart < o.r * k && from.y + (o.y + o.h - from.y) * k > b.y + b.h * 0.6;
  }

  /** No hill, and no grass on it, between the lens and somebody (their knees, or they are a head in the green). */
  function inSight(from: Vector3, b: CastBox): boolean {
    const y = b.y + Math.min(0.6, b.h * 0.5);
    // what grows right at their feet is theirs
    for (let k = 1; k < 16; k++) {
      const u = (k / 16) * 0.88;
      const g = ground(from.x + (b.x - from.x) * u, from.z + (b.z - from.z) * u);
      if (g !== null && g + GRASS_M > from.y + (y - from.y) * u) return false;
    }
    return true;
  }

  function applyLight(): void {
    const s = usePhotoStore.getState().setup;
    const time = s.time ?? hour;
    const w = s.weather === 'live' ? weather : s.weather;
    if (shown === null) return;
    if (time !== shown.time) {
      r.setTimeOfDay(time);
      shown.time = time;
    }
    if (w !== shown.weather) {
      r.setWeather(w);
      shown.weather = w;
    }
  }

  const stage: PhotoStage = {
    request(w) {
      if (studio.active) {
        leave();
        return;
      }
      const why = d.refusal();
      if (why !== null && why !== 'menu') {
        toast('info', why);
        return;
      }
      wanted = WAIT_MS;
      wish = w ?? null;
    },
    close,
    leave,
    orbit(dx, dy) {
      framed = false;
      // a long lens turns slower: the same drag moves the picture about as far
      const k = DRAG_RAD * Math.min(1, studio.camera.fov / 45);
      studio.camera.orbit(-dx * k, dy * k);
    },
    pan(dx, dy) {
      framed = false;
      const m = studio.camera.metresPerPx(canvas.clientHeight);
      studio.camera.pan(-dx * m, dy * m);
    },
    dolly: (dy) => { framed = false; studio.camera.dolly(Math.exp(Math.max(-240, Math.min(240, dy)) * 0.0011)); },
    key(code, down) {
      if (!isPhotoKey(code)) return;
      if (down) { framed = false; held.add(PHOTO_KEYS[code]); }
      else held.delete(PHOTO_KEYS[code]);
    },
    letGo: () => held.clear(),
    reset() {
      if (!studio.active) return;
      framed = false;
      studio.camera.reset(feetNow(), d.selfPose().angle);
      usePhotoStore.getState().set({ fov: studio.camera.fov, roll: 0, focus: null });
    },
    gather() {
      if (!studio.active) return;
      if (out === '') { if (usePhotoStore.getState().setup.who === 'lead') called = true; return; }
      const at = d.selfPose();
      d.team?.gather(at.x, at.z, studio.camera.yaw, out === 'lead' ? (usePhotoStore.getState().info?.team[0]?.id ?? null) : null);
      frameNext = true;
    },
    frameAll: () => { if (studio.active) frameNext = true; },
    subjectM: () => studio.focusNow({ focusM: null, blur: 0 }),
    async take() {
      const st = usePhotoStore.getState();
      const info = st.info;
      if (!studio.active || info === null) return null;
      const s = st.setup;
      d.click();
      // read in the task that drew it: a WebGPU canvas is empty after the browser has shown it
      const full = OUT[s.aspect];
      const want = full === null ? s.scale : { width: full.width * s.scale, height: full.height * s.scale };
      const now = new Date();
      const pic = studio.capture(want, (c) => {
        const out = composePhoto(c, s.aspect, s.frame, captionOf(info, s, now), s.mark);
        return out === null ? null : { out, plain: plainCopy(c, s.aspect) };
      });
      if (pic === null) return null;
      const by = wish;
      developing = true;
      const blob = await new Promise<Blob | null>((done) => {
        finish = (keep) => { finish = null; done(keep ? pngNow(pic.out) : null); };
        pic.out.toBlob(done, 'image/png');
      }).finally(() => { developing = false; finish = null; });
      if (blob === null) return null;
      const shot: PhotoShot = { id: ++shots, blob, url: URL.createObjectURL(blob), width: pic.out.width, height: pic.out.height, plain: pic.plain, name: photoName(info.zone, now), who: inPicture(info, s).map((m) => m.id), moment: by?.moment ?? null, about: by?.creatureId ?? null };
      usePhotoStore.getState().setShot(shot);
      return shot;
    },
    kept: (shot) => d.kept(shot),
  };
  const unbind = bindPhotoStage(stage);

  return {
    get active() { return studio.active; },
    get yaw() { return studio.camera.yaw; },
    get developing() { return developing && studio.active; },
    frame(dt) {
      if (wanted > 0 && !studio.active) {
        const why = d.refusal();
        if (why === null) {
          wanted = 0;
          begin();
        } else if (why !== 'menu' || (wanted -= dt) <= 0) {
          wanted = 0;
          toast('info', why === 'menu' ? 'Not right now.' : why);
        }
      }
      if (!studio.active) return;
      if (d.refusal() !== null || d.director.currentZone !== zone) {
        close();
        return;
      }
      move(dt);
      const s = usePhotoStore.getState().setup;
      studio.camera.setFov(s.fov);
      studio.camera.setRoll(s.roll);
      studio.setLook(s.look, s.strength);
      // a shape that is chosen after it was framed still has everybody in it
      if (framed && shape !== `${s.aspect}:${s.frame}:${s.fov}`) frameNext = true;
      if (frameNext && (out === '' || d.team?.arrived === true)) { frameNext = false; frameCast(); }
      studio.frame(feetNow(), { focusM: s.focus, blur: s.blur, clear: s.clear });
      applyCast(dt);
      applyLight();
    },
    close,
    dispose() {
      close();
      unbind();
    },
  };
}
