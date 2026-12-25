/**
 * IMPLEMENTATION-NOTES Part 5, T2 (+ audit M2-battle-5 / -6): the battle camera frames both battlers — the near one's
 * feet, the taller top plus the HP-bar allowance — inside the screen band above the DOM battle panel, in the pushed-in
 * pose and in every frame of a cue; the HUD keeps battle bars above the panel.
 */
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { ALL_EFFECTS } from '../src/descriptors.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '@ewa/content';
import { BATTLE_SWEEP_AMP_DEG, BATTLE_SWEEP_CENTER_DEG, DioramaRig, headingYaw } from '../src/camera/rig.js';
import { CREATURE_MODEL } from '../src/sprites/creatureModels.js';
import { BILLBOARD } from '../src/sprites/tables.js';
import {
  DOUBLES_DIAG_DEG, DOUBLES_MAX_LENGTH_M, DOUBLES_MAX_WIDTH_M, DOUBLES_PITCHES, doublesPlace, doublesSeparation, doublesSpacing, subjectSpan,
  ARENA_FOV_V, BATTLE_DISTANCE_MAX, BATTLE_DISTANCE_MIN, BATTLE_FOV_V, BATTLE_PITCHES, BATTLER_SEPARATION, FRAME_BOTTOM_GAP, PANEL_DEFAULT_FRACTION,
  GIANT_BOSS_ALONG_M, GIANT_BOSS_MAX_M, GIANT_BOSS_MIN_M, GIANT_FOV_V, GIANT_NEAR_ALONG_M, GIANT_SLOT_SPACING,
  CAMERA_WORK, CLOSE_CLEAR_M, CLOSE_FOV_MAX, CUE_KINDS, arenaPitch, battleHeight, battleSeparation, closeShot, forwardOfYaw, giantBossHeight, giantFraming, giantSlot, newFraming, sideShot, sidesGap, type ShotSubject,
} from '../src/camera/battle.js';
import { CanvasHudLayer, HUD, type HudSurface } from '../src/hud/layer.js';

const FRAME = 1000 / 60;
/** The rope posts stand this far out (stage/battleStage.ts `postRadius`). */
const STAGE_POST_M = 4.35;
const run = (r: DioramaRig, ms: number): void => { for (let t = 0; t < ms - 1e-9; t += FRAME) r.update(Math.min(FRAME, ms - t)); };

/** Screen y (share of the height from the top) of the near feet / the two tops for the rig's current camera. */
function battlerRows(cam: PerspectiveCamera, centre: Vector3, yaw: number, nearH: number, farH: number): { nearFeet: number; farFeet: number; topMin: number } {
  const f = forwardOfYaw(yaw, new Vector3());
  const half = BATTLER_SEPARATION / 2;
  const y = (x: number, yy: number, z: number): number => (1 - new Vector3(x, yy, z).project(cam).y) / 2;
  const nx = centre.x - f.x * half; const nz = centre.z - f.z * half; const fx = centre.x + f.x * half; const fz = centre.z + f.z * half;
  return { nearFeet: y(nx, centre.y, nz), farFeet: y(fx, centre.y, fz), topMin: Math.min(y(nx, centre.y + nearH, nz), y(fx, centre.y + farH, fz)) };
}

function battleRig(top: number, bottom: number) {
  const cam = new PerspectiveCamera(28, 1440 / 900, 0.5, 220);
  const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
  r.setShotInsets(top, bottom);
  r.setFocus(10, 0, -4);
  r.pushIn({ x: 10, z: -4 }, 0);
  r.update(FRAME);
  return { r, cam, centre: new Vector3(10, 0, -4) };
}

describe('T2 battle framing above the DOM panel', () => {
  it('sideShot: the closest orbit that fits the band; a panel and a taller foe move it back', () => {
    const lens = { fovDeg: BATTLE_FOV_V, aspect: 1.6, topFrac: 0, bottomFrac: 0, pitches: BATTLE_PITCHES };
    const two = (n: number, f: number): ShotSubject[] => [{ side: 0, along: -2, lateral: 0, h: n, w: n, l: n, card: false }, { side: 1, along: 2, lateral: 0, h: f, w: f, l: f, card: false }];
    const open = sideShot(two(1.6, 1.6), lens, newFraming());
    expect(open.fits).toBe(true);
    const panel = sideShot(two(1.6, 1.6), { ...lens, topFrac: 0.12, bottomFrac: PANEL_DEFAULT_FRACTION }, newFraming());
    expect(panel.fits).toBe(true);
    expect(panel.distance).toBeGreaterThanOrEqual(BATTLE_DISTANCE_MIN);
    expect(panel.distance).toBeLessThanOrEqual(BATTLE_DISTANCE_MAX);
    expect(panel.tilt).toBeGreaterThan(open.tilt - 1e-9);
    const tall = sideShot(two(1.6, 3.6), { ...lens, topFrac: 0.12, bottomFrac: PANEL_DEFAULT_FRACTION }, newFraming());
    expect(tall.distance + Math.abs(tall.pitch)).toBeGreaterThan(panel.distance);
  });

  for (const [w, h] of [[1440, 900], [1280, 720]] as const) {
    it(`pushed-in pose at ${w}×${h}: near feet above the panel, both tops below the bar allowance`, () => {
      const panelPx = 0.28 * h + 24;                             // the client's panel: 28 vh + its 24 px margin
      const top = (HUD.margin + HUD.barLift + HUD.barH) / h;
      const cam = new PerspectiveCamera(28, w / h, 0.5, 220);
      const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
      r.setAspect(w / h);
      r.setShotInsets(top, panelPx / h);
      r.setBattleSubjects(1.2, 2.1);
      r.pushIn({ x: 0, z: 0 }, 0);
      r.update(FRAME);
      const rows = battlerRows(cam, new Vector3(0, 0, 0), headingYaw(0), 1.2, 2.1);
      expect(rows.nearFeet).toBeLessThanOrEqual(1 - panelPx / h - FRAME_BOTTOM_GAP + 1e-3);
      expect(rows.topMin).toBeGreaterThanOrEqual(top - 1e-3);
      expect(rows.farFeet).toBeLessThan(rows.nearFeet);           // the far battler stands higher on screen
    });
  }

  it('M2-battle-5: every frame of an impact / attacker / ko cue keeps both battlers inside the band (the push is scaled back)', () => {
    const top = 0.1; const bottom = PANEL_DEFAULT_FRACTION;
    const { r, cam, centre } = battleRig(top, bottom);
    const f = forwardOfYaw(headingYaw(0), new Vector3());
    r.setCueTarget('defender', centre.clone().addScaledVector(f, BATTLER_SEPARATION / 2));
    r.setCueTarget('attacker', centre.clone().addScaledVector(f, -BATTLER_SEPARATION / 2));
    r.setCueTarget('ko', centre.clone().addScaledVector(f, BATTLER_SEPARATION / 2));
    let scaled = false;
    for (const kind of ['impact', 'attacker', 'ko'] as const) {
      r.cue(kind, 0);
      for (let t = 0; t < 2200 && (r.cueActive || t === 0); t += FRAME) {
        r.update(FRAME);
        const rows = battlerRows(cam, centre, headingYaw(0), 1.6, 1.6);
        expect(rows.nearFeet).toBeLessThanOrEqual(1 - bottom - FRAME_BOTTOM_GAP + 2e-3);
        expect(rows.topMin).toBeGreaterThanOrEqual(top - 2e-3);
        if (r.cueFit < 1) scaled = true;
      }
    }
    void scaled;                                                 // (a push that does not fit is scaled back)
  });

  it('a panel resize during the battle eases the framing (no jump) and the diorama pose has no tilt', () => {
    const { r } = battleRig(0.05, 0.1);
    const d0 = r.battleFramingNow.distance;
    r.setShotInsets(0.05, 0.55);
    const d1 = r.battleFramingNow.distance;
    expect(d1).toBeGreaterThan(d0);
    r.update(FRAME);
    expect(r.orbit.distance).toBeGreaterThan(d0 - 1e-6);
    expect(r.orbit.distance).toBeLessThan(d1);
    run(r, 400);
    expect(r.orbit.distance).toBeCloseTo(d1, 6);
    r.release(0);
    r.update(FRAME);
    expect(r.tiltNow).toBe(0);
  });
});

describe('T2 / M2-battle-6: HUD battle bars stay above the panel', () => {
  it('a bar anchored under the panel is lifted above it', () => {
    const surface = (w: number, h: number): HudSurface => {
      const ctx = new Proxy({}, { get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined), set: () => true }) as never;
      return { canvas: { width: w, height: h }, ctx };
    };
    const hud = new CanvasHudLayer({
      surface,
      anchors: { nameplate: () => false, battler: (ref, out, o) => { out[o] = 400; out[o + 1] = ref.side === 0 ? 880 : 300; return true; } },
    });
    hud.resize(1440, 900, 1);
    hud.setBottomInset(276);
    hud.set({ battle: { bars: [
      { who: { side: 0, slot: 0 }, name: 'Bramblecub', level: 5, hp: 30, maxHp: 31, status: null, stages: '', showNumbers: true },
      { who: { side: 1, slot: 0 }, name: 'Mossling', level: 2, hp: 9, maxHp: 12, status: null, stages: '', showNumbers: false },
    ], turnLabel: '', shakes: 0 } });
    hud.tick(16);
    hud.drawIfDirty();
    const pos = (hud as unknown as { barPos: Float32Array }).barPos;
    expect(pos[1]! + HUD.barH).toBeLessThanOrEqual(900 - 276);    // the near bar's bottom edge above the panel top
    expect(pos[3]! + HUD.barH).toBeLessThanOrEqual(900 - 276);
  });
});

describe('Arena battle framing (IMPLEMENTATION-NOTES "Arena battle framing")', () => {
  it('setArenaFraming: the battle shot blends to the wide lens and stands over the seats; inspect and the diorama keep 28°', () => {
    const cam = new PerspectiveCamera(28, 1440 / 900, 0.5, 220);
    const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
    r.setShotInsets(0.06, PANEL_DEFAULT_FRACTION);
    r.setArenaFraming(true);
    r.setFocus(0, 0, 0);
    expect(cam.fov).toBe(28);                                    // the diorama stays as it is
    r.pushIn({ x: 0, z: 0 }, 600);
    run(r, 300);
    expect(cam.fov).toBeGreaterThan(28);
    expect(cam.fov).toBeLessThan(ARENA_FOV_V);
    run(r, 400);
    expect(cam.fov).toBeCloseTo(ARENA_FOV_V, 6);
    const centre = new Vector3(0, 0, 0);
    const yaw = headingYaw(0);
    const rows = battlerRows(cam, centre, yaw, 1.6, 1.6);
    expect(rows.nearFeet).toBeLessThanOrEqual(1 - PANEL_DEFAULT_FRACTION - FRAME_BOTTOM_GAP + 1e-3);
    expect(rows.topMin).toBeGreaterThanOrEqual(0.06 - 1e-3);
    // over the stands behind it, with the horizon (the bowl behind the foe) in the frame
    expect(r.orbit.pitch).toBeCloseTo(arenaPitch(r.orbit.distance, r.orbit.pitch), 6);
    const f = forwardOfYaw(yaw, new Vector3());
    const far = new Vector3(cam.position.x + f.x * 200, cam.position.y, cam.position.z + f.z * 200).project(cam);
    expect(far.y).toBeLessThan(1);
    r.release(600);
    run(r, 700);
    expect(cam.fov).toBeCloseTo(28, 6);
    r.inspect(new Vector3(0, 0.5, 0), 0);
    r.update(FRAME);
    expect(cam.fov).toBe(28);
    // off again: the next battle uses the plain framing
    r.release(0); r.update(FRAME);
    r.setArenaFraming(false);
    r.pushIn({ x: 0, z: 0 }, 0);
    r.update(FRAME);
    expect(cam.fov).toBe(BATTLE_FOV_V);
  });
});

describe('Giant raid framing (IMPLEMENTATION-NOTES "Giant raid stage")', () => {
  const rows = (cam: PerspectiveCamera, centre: Vector3, yaw: number, nearH: number, bossH: number) => {
    const f = forwardOfYaw(yaw, new Vector3());
    const y = (x: number, yy: number, z: number): number => (1 - new Vector3(x, yy, z).project(cam).y) / 2;
    const nx = centre.x - f.x * GIANT_NEAR_ALONG_M; const nz = centre.z - f.z * GIANT_NEAR_ALONG_M;
    const bx = centre.x + f.x * GIANT_BOSS_ALONG_M; const bz = centre.z + f.z * GIANT_BOSS_ALONG_M;
    return { nearFeet: y(nx, centre.y, nz), bossFeet: y(bx, centre.y, bz), bossTop: y(bx, centre.y + bossH, bz), nearTop: y(nx, centre.y + nearH, nz) };
  };

  it('giantBossHeight: five times the creature, 9..12 m', () => {
    expect(giantBossHeight(0.4)).toBe(GIANT_BOSS_MIN_M);
    expect(giantBossHeight(2.4)).toBe(12);
    expect(giantBossHeight(8)).toBe(GIANT_BOSS_MAX_M);
  });

  it('giantSlot: the near row in front of the centre, slot 0 centre-left, the giant alone far beyond', () => {
    const c = new Vector3(0, 0, 0); const yaw = 0;   // forward = −z, right = +x
    const at = (side: 0 | 1, slot: number, n: number): Vector3 => giantSlot(c, yaw, side, slot, n, new Vector3());
    expect(at(1, 0, 1).z).toBeCloseTo(-GIANT_BOSS_ALONG_M, 9);
    expect(at(1, 0, 1).x).toBeCloseTo(0, 9);
    for (let s = 0; s < 4; s++) expect(at(0, s, 4).z).toBeCloseTo(GIANT_NEAR_ALONG_M, 9);
    const xs = [0, 1, 2, 3].map((s) => at(0, s, 4).x);
    expect(new Set(xs.map((x) => x.toFixed(3))).size).toBe(4);
    expect(xs[0]).toBeCloseTo(-GIANT_SLOT_SPACING / 2, 9);      // centre-left
    expect(xs[1]).toBeCloseTo(-GIANT_SLOT_SPACING * 1.5, 9);
    expect(at(0, 0, 1).x).toBeCloseTo(0, 9);                    // alone: on the axis
  });

  it('a giant that fits is framed whole above the panel; one that does not keeps the near feet and cuts the giant', () => {
    const top = 0.06; const bottom = PANEL_DEFAULT_FRACTION;
    const cam = new PerspectiveCamera(28, 1440 / 900, 0.5, 400);
    const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
    r.setShotInsets(top, bottom);
    r.setGiantFraming(true);
    r.setBattleSubjects(1.4, 9);
    r.setFocus(0, 0, 0);
    r.pushIn({ x: 0, z: 0 }, 0);
    run(r, 400);
    expect(cam.fov).toBeCloseTo(GIANT_FOV_V, 6);
    const a = rows(cam, new Vector3(0, 0, 0), r.dioramaYaw, 1.4, 9);
    expect(a.nearFeet).toBeLessThan(1 - bottom);
    expect(a.bossTop).toBeGreaterThan(top - 0.01);
    expect(a.bossFeet).toBeLessThan(a.nearFeet);
    // the camera sits low: the giant's crown is above the camera
    expect(cam.position.y).toBeLessThan(9);
    const fit = giantFraming(GIANT_FOV_V, top, bottom, 1.4, 9, newFraming());
    expect(fit.fits).toBe(true);
    const huge = giantFraming(GIANT_FOV_V, top, bottom, 1.4, 60, newFraming());
    expect(huge.fits).toBe(false);
    r.setBattleSubjects(1.4, 60);
    run(r, 400);
    const b = rows(cam, new Vector3(0, 0, 0), r.dioramaYaw, 1.4, 60);
    expect(b.nearFeet).toBeLessThan(1 - bottom + 0.005);   // the feet win
    expect(b.bossTop).toBeLessThan(0);                      // the giant runs out of the frame
    // off again: the normal battle lens and pitch at the next push-in
    r.setGiantFraming(false);
    r.pushIn({ x: 0, z: 0 }, 0);
    run(r, 400);
    expect(cam.fov).toBeCloseTo(BATTLE_FOV_V, 6);
  });
});

/** Every body of the catalogue as the battle draws it: its height, and its model's width and length (tools/creature-models frames.json). */
function catalogue(): { id: string; h: number; w: number; l: number }[] {
  const frames = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tools/creature-models/frames.json', import.meta.url)), 'utf8')) as Record<string, { size: [number, number, number] }>;
  const out: { id: string; h: number; w: number; l: number }[] = [];
  const add = (id: string, heightM: number): void => {
    const f = frames[id];
    if (f === undefined) return;
    const [w, l, h] = f.size;
    const m = heightM * Math.min(1, (CREATURE_MODEL.maxLength * h) / l);
    const k = battleHeight(m);
    out.push({ id, h: k, w: (k * w) / h, l: (k * l) / h });
  };
  for (const s of SPECIES) {
    add(s.id, s.heightM);
    for (const f of [...(s.battleForms ?? []), ...(s.battleForm !== undefined ? [s.battleForm] : [])]) add(`${s.id}_${f.id}`, f.heightM ?? s.heightM);
  }
  return out;
}

type Body = { id: string; h: number; w: number; l: number };
const pairOf = (n0: Body, f0: Body, card = false): ShotSubject[] => {
  // a card counts for `BILLBOARD.cardArtLength` of its width along the axis (`CreatureBillboard.extent`)
  const [n, f] = card ? [{ ...n0, l: n0.w * BILLBOARD.cardArtLength }, { ...f0, l: f0.w * BILLBOARD.cardArtLength }] : [n0, f0];
  const half = battleSeparation(n.l, f.l) / 2;
  return [{ side: 0, along: -half, lateral: 0, h: n.h, w: n.w, l: n.l, card }, { side: 1, along: half, lateral: 0, h: f.h, w: f.w, l: f.l, card }];
};

describe('the over-the-shoulder battle: the foe is never hidden', () => {
  const all = catalogue();
  const by = (k: 'h' | 'w' | 'l'): Body[] => [...all].sort((a, b) => a[k] - b[k]);
  const extremes = [...new Set([...by('h').slice(0, 2), ...by('h').slice(-3), ...by('w').slice(-3), ...by('l').slice(-3), by('h')[Math.floor(all.length / 2)]!])];
  const lens = (w: number, h: number) => ({ fovDeg: BATTLE_FOV_V, aspect: w / h, topFrac: (HUD.margin + HUD.barLift + HUD.barH) / h, bottomFrac: (0.28 * h + 24) / h, pitches: BATTLE_PITCHES });

  it('every body of the catalogue against the smallest, the tallest, the widest and the longest, on either side', () => {
    expect(all.length).toBeGreaterThan(200);
    const o = lens(1440, 900); const f = newFraming();
    let checked = 0;
    for (const a of all) {
      for (const b of extremes) {
        for (const [n, foe] of [[a, b], [b, a]] as const) {
          const s = pairOf(n, foe);
          sideShot(s, o, f);
          expect(f.fits, `${n.id} against ${foe.id}`).toBe(true);
          // no vertical plane through the camera touches both boxes: nothing of the near one can cover the foe, here and
          // over the whole idle swing (which only opens the shot)
          for (const deg of [0, BATTLE_SWEEP_CENTER_DEG + BATTLE_SWEEP_AMP_DEG]) {
            expect(sidesGap(s, f.distance * Math.cos(f.pitch), f.yaw + (deg * Math.PI) / 180), `${n.id} against ${foe.id} at +${deg}`).toBeGreaterThan(0);
          }
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(3000);
  }, 60_000);

  it('two small ones fill the picture too: the camera comes in to them, and the foe is never a speck', () => {
    const o = lens(1440, 900); const f = newFraming(); const t = Math.tan((BATTLE_FOV_V * Math.PI) / 360);
    for (const [n, foe] of [[0.5, 0.4], [0.5, 0.8], [0.8, 0.5], [0.3, 0.3]] as const) {
      const of = (m: number): Body => { const h = battleHeight(m); return { id: `${m}`, h, w: h * 1.05, l: h }; };
      for (const card of [false, true]) {
        const s = pairOf(of(n), of(foe), card);
        sideShot(s, o, f);
        const share = (e: ShotSubject): number => e.h / (f.distance * Math.cos(f.pitch) + e.along * Math.cos(f.yaw)) / (2 * t);
        const why = `${n} against ${foe}${card ? ' (cards)' : ''}`;
        expect(f.fits, why).toBe(true);
        expect(share(s[0]!), why).toBeGreaterThan(n < 0.5 ? 0.3 : 0.35);
        expect(share(s[1]!), why).toBeGreaterThan(0.14);
        expect(sidesGap(s, f.distance * Math.cos(f.pitch), f.yaw), why).toBeGreaterThan(0);
      }
    }
  });

  it('a small pair on uneven ground: a camera the ground lifts still rests them just above the panel, not up in the frame', () => {
    const o = lens(1440, 900); const body = (id: string, h: number): Body => ({ id, h, w: h, l: h * 0.5 });
    const feet = (ground: number): number => {
      const cam = new PerspectiveCamera(28, 1.6, 0.5, 220);
      const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS, ground: () => ground });
      r.setAspect(1.6); r.setShotInsets(o.topFrac, o.bottomFrac); r.setFocus(0, 0, 0);
      const s = pairOf(body('a', 0.63), body('b', 0.57), true);
      r.setShotSubjects(s); r.pushIn({ x: 0, z: 0 }, 0);
      run(r, 1500);
      const f = forwardOfYaw(r.dioramaYaw, new Vector3());
      return (1 - new Vector3(f.x * s[0]!.along, 0, f.z * s[0]!.along).project(cam).y) / 2;
    };
    const flat = feet(0); const panel = 1 - o.bottomFrac;
    for (const g of [0, 0.3, 0.6]) {
      expect(feet(g), `ground ${g} m`).toBeLessThan(panel);
      expect(feet(g), `ground ${g} m`).toBeGreaterThan(panel - 0.1);
      expect(Math.abs(feet(g) - flat), `ground ${g} m`).toBeLessThan(0.04);
    }
  });

  it('the ring stands where the stage laid it: higher or lower than the player\'s feet, a step aside in a hall, the picture is the same', () => {
    const picture = (ring: Vector3 | null, before: boolean): number[] => {
      const cam = new PerspectiveCamera(28, 1.6, 0.5, 220);
      const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
      r.setFocus(0, 0, 0);
      if (before) r.setRing(ring);
      r.pushIn({ x: 0, z: 0 }, 600);
      if (!before) r.setRing(ring);
      run(r, 1500);
      const c = ring ?? new Vector3(); const f = forwardOfYaw(r.dioramaYaw, new Vector3());
      return [-2, 2].flatMap((k) => { const p = new Vector3(c.x + f.x * k, c.y, c.z + f.z * k).project(cam); return [p.x, p.y]; });
    };
    const plain = picture(null, false);
    for (const at of [new Vector3(0, 0.5, 0), new Vector3(1.2, -0.4, 0.8)]) for (const before of [false, true]) picture(at, before).forEach((v, i) => expect(v).toBeCloseTo(plain[i]!, 5));
  });

  it('any box: heights 0.4 to 4 m, a third to 1.5 times as wide, a third to 1.65 times as long; bodies and cards; 16:10, 16:9, 4:3', () => {
    const f = newFraming();
    const boxes: Body[] = [];
    for (const h of [0.4, 1.3, 2.4, 4]) for (const w of [0.33, 1, 1.5]) for (const l of [0.33, 1, 1.65]) boxes.push({ id: `${h} x ${w} x ${l}`, h, w: Math.min(4.1, h * w), l: Math.min(4.6, h * l) });
    for (const [w, h] of [[1440, 900], [1280, 720], [1024, 768]] as const) {
      const o = lens(w, h);
      for (const n of boxes) {
        for (const foe of boxes) {
          for (const card of [false, true]) {
            const s = pairOf(n, foe, card);
            sideShot(s, o, f);
            expect(sidesGap(s, f.distance * Math.cos(f.pitch), f.yaw), `${n.id} against ${foe.id} at ${w}x${h}${card ? ' (cards)' : ''}`).toBeGreaterThan(0);
          }
        }
      }
    }
  }, 60_000);

  it('through the real camera: the two boxes on screen never touch, both feet clear the panel, both heads are in the frame', () => {
    const top = lens(1440, 900).topFrac; const bottom = lens(1440, 900).bottomFrac;
    for (const n of extremes) {
      for (const foe of extremes) {
        const cam = new PerspectiveCamera(28, 1440 / 900, 0.5, 220);
        const r = new DioramaRig(cam, { effects: () => ALL_EFFECTS });
        r.setAspect(1440 / 900);
        r.setShotInsets(top, bottom);
        r.setFocus(0, 0, 0);
        const s = pairOf(n, foe);
        r.setShotSubjects(s);
        r.pushIn({ x: 0, z: 0 }, 0);
        r.update(FRAME);
        const fw = forwardOfYaw(r.dioramaYaw, new Vector3());
        const box = s.map((e) => {
          const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
          for (const i of [-1, 1]) for (const j of [-1, 1]) for (const y of [0, e.h]) {
            const al = e.along + (i * e.l) / 2; const la = (j * e.w) / 2;
            const p = new Vector3(fw.x * al - fw.z * la, y, fw.z * al + fw.x * la).project(cam);
            b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y);
          }
          return b;
        });
        const why = `${n.id} against ${foe.id}`;
        expect(box[0]!.x1, why).toBeLessThan(box[1]!.x0 + 0.02);
        expect(box[0]!.x0, why).toBeGreaterThan(-1.02);
        expect(box[1]!.x1, why).toBeLessThan(1.02);
        const rows = r as unknown as { bandSlack(): number };
        expect(rows.bandSlack(), why).toBeGreaterThan(-0.01);
      }
    }
  });
});

describe('doubles: nobody stands behind their partner', () => {
  /** Four of the catalogue as the stage places them, and for each the largest share of its box on screen that one nearer body covers. */
  const covered = (four: readonly Body[], card: boolean): { most: number; fits: boolean } => {
    const b = four.map((e) => { const l = card ? e.w * BILLBOARD.cardArtLength : e.l; const k = Math.min(1, DOUBLES_MAX_WIDTH_M / e.w, DOUBLES_MAX_LENGTH_M / l); return { h: e.h * k, w: e.w * k, l: l * k }; });
    const mean = (i: number, f: (e: { w: number; l: number }) => number): number => (f(b[i]!) + f(b[i + 1]!)) / 2; const big = (e: { w: number; l: number }): number => Math.max(e.w, e.l);
    const sep = doublesSeparation(Math.max(mean(0, big), mean(2, big)));
    const s = b.map((e, i): ShotSubject => { const side = (i >> 1) as 0 | 1; const w = mean(side * 2, (x) => x.w); const [along, lateral] = doublesPlace(side, i & 1, sep, doublesSpacing(w, w), [0, 0]); return { side, along, lateral, ...e, card }; });
    const f = sideShot(s, { fovDeg: BATTLE_FOV_V, aspect: 1.6, topFrac: 0.1, bottomFrac: PANEL_DEFAULT_FRACTION, pitches: DOUBLES_PITCHES, yawMin: DOUBLES_DIAG_DEG }, newFraming());
    const r = f.distance * Math.cos(f.pitch); const y = -f.distance * Math.sin(f.pitch);
    const q = s.map((e) => { const o = subjectSpan(e, r, f.yaw, [0, 0]); const z = r + e.along * Math.cos(f.yaw) - e.lateral * Math.sin(f.yaw); return { x0: Math.tan(o[0]), x1: Math.tan(o[1]), y0: -y / z, y1: (e.h - y) / z, z }; });
    let most = 0;
    for (const p of q) for (const c of q) {
      if (c === p || c.z >= p.z) continue;
      const over = Math.max(0, Math.min(p.x1, c.x1) - Math.max(p.x0, c.x0)) * Math.max(0, Math.min(p.y1, c.y1) - Math.max(p.y0, c.y0));
      most = Math.max(most, over / ((p.x1 - p.x0) * (p.y1 - p.y0)));
    }
    return { most, fits: f.fits };
  };

  it('over the catalogue: a flat creature is never covered, a 3D body hardly ever, and all four are in the frame', () => {
    const all = catalogue(); let seed = 7; const pick = (): Body => { seed = (seed * 16807) % 2147483647; return all[seed % all.length]!; };
    for (const card of [true, false]) {
      const list: number[] = []; let out = 0;
      for (let i = 0; i < 500; i++) { const c = covered([pick(), pick(), pick(), pick()], card); list.push(c.most); if (!c.fits) out++; }
      list.sort((a, b) => a - b);
      expect(list[Math.floor(list.length * 0.9)]!, card ? 'cards' : 'bodies').toBeLessThan(card ? 0.02 : 0.2);
      if (card) expect(list.at(-1)!).toBeLessThan(0.12);
      expect(out, card ? 'cards' : 'bodies').toBeLessThanOrEqual(card ? 0 : 5);
    }
  });

  it('a creature on higher ground is framed where it stands', () => {
    const at = (y: number): ShotSubject[] => { const s = pairOf({ id: 'a', h: 0.8, w: 0.8, l: 0.4 }, { id: 'b', h: 0.8, w: 0.8, l: 0.4 }, true); return [s[0]!, { ...s[1]!, y }]; };
    const lens = { fovDeg: BATTLE_FOV_V, aspect: 1.6, topFrac: 0.1, bottomFrac: PANEL_DEFAULT_FRACTION, pitches: BATTLE_PITCHES };
    const flat = sideShot(at(0), lens, newFraming()); expect(sideShot(at(0.0), lens, newFraming())).toEqual(flat);
    const up = sideShot(at(0.7), lens, newFraming());
    expect(up.fits).toBe(true);
    expect(up.distance + Math.abs(up.tilt - flat.tilt)).toBeGreaterThan(flat.distance);
  });
});

describe('the close shots of a battle', () => {
  const zero = new Vector3();
  it('stand inside the ropes, on the battle camera\'s side of the axis, outside the body, for every size', () => {
    const pos = new Vector3(); const look = new Vector3();
    for (const kind of ['close', 'target', 'ko'] as const) {
      const c = CAMERA_WORK[kind].cut!;
      for (const e of catalogue()) {
        for (const side of [0, 1] as const) {
          // axis -z (camera → scene), right = +x; each side at half of the pair's distance
          const half = battleSeparation(e.l, e.l) / 2; const sgn = side === 0 ? 1 : -1;
          for (const u of [0, 1]) {
            const fov = closeShot({ feet: zero.clone().setZ(half * sgn), h: e.h, w: e.w, l: e.l, fx: 0, fz: -sgn, card: false }, c, u, 1, 0, 0.6, 0.8, 0.2, 0, 0, pos, look);
            const why = `${kind} of ${e.id} on side ${side}`;
            expect(Math.hypot(pos.x, pos.z), why).toBeLessThan(STAGE_POST_M);
            expect(pos.x, why).toBeGreaterThan(0);
            expect(Math.hypot(pos.x, pos.z - half * sgn), why).toBeGreaterThan((Math.max(e.w, e.l) / 2 + CLOSE_CLEAR_M) * (1 - c.creep) - 1e-6);
            expect(pos.y, why).toBeGreaterThan(0.2);
            expect(fov, why).toBeLessThanOrEqual(CLOSE_FOV_MAX);
          }
        }
      }
    }
  });

  it('with the shake setting off (reduced motion) no cue moves the camera', () => {
    const still = (kind: (typeof CUE_KINDS)[number], shake: boolean): number => {
      const cam = new PerspectiveCamera(28, 1.6, 0.5, 220);
      const r = new DioramaRig(cam, { effects: () => ({ ...ALL_EFFECTS, shake, slowmo: false }) });
      r.setFocus(0, 0, 0); r.pushIn({ x: 0, z: 0 }, 0); r.update(FRAME);
      const f = forwardOfYaw(r.dioramaYaw, new Vector3());
      const body = { h: 1.4, w: 1.2, l: 1.2, card: false };
      r.setCueTarget('attacker', f.clone().multiplyScalar(-2), { ...body, fx: f.x, fz: f.z });
      for (const k of ['defender', 'ko', 'throw'] as const) r.setCueTarget(k, f.clone().multiplyScalar(2), { ...body, fx: -f.x, fz: -f.z });
      const from = cam.position.clone(); let moved = 0;
      r.cue(kind, 500);
      for (let i = 0; i < 90; i++) { r.update(FRAME); moved = Math.max(moved, cam.position.distanceTo(from)); }
      return moved;
    };
    for (const kind of CUE_KINDS) {
      expect(still(kind, false), kind).toBe(0);
      expect(still(kind, true), kind).toBeGreaterThan(0.05);
    }
  });
});
