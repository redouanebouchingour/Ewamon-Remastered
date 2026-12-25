/**
 * Photo mode's render side: the free camera's limits and that the rig is the game's own again to the last digit afterwards, the
 * looks (CPU mirror) and that none of them costs a stage, the blur pass on a preset without one, the picture's sizes.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import DepthOfFieldNode from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { FOV_V, DioramaRig } from '../src/camera/rig.js';
import { ALL_EFFECTS, type EffectsFlags } from '../src/descriptors.js';
import { PHOTO_CAMERA, PhotoCamera } from '../src/photo/camera.js';
import { PHOTO_MAX_PIXELS, photoFov, photoRatio } from '../src/photo/studio.js';
import { PHOTO_LOOKS, PHOTO_LOOK_IDS, createLookUniforms, lookColor, setLook } from '../src/post/look.js';
import { PostStack, collectOwnedNodes, planPostGraph, withLensDof } from '../src/post/pipeline.js';

beforeAll(() => {
  const g = globalThis as unknown as { Image?: unknown };
  if (g.Image === undefined) g.Image = class { src = ''; onload: (() => void) | null = null; width = 1; height = 1; };
});

const effects = { shake: true, slowmo: true } as unknown as EffectsFlags;
const flat = (): number => 0;

function rigAt(feet: Vector3) {
  const camera = new PerspectiveCamera(FOV_V, 16 / 9, 0.5, 220);
  const rig = new DioramaRig(camera, { effects: () => effects, feet: (_id, out) => out.copy(feet) });
  rig.follow('me');
  rig.setAdventure(true, 0);
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 16) rig.update(16); };
  run(2000);
  return { camera, rig, run };
}
const poseOf = (c: PerspectiveCamera): number[] => [...c.position.toArray(), ...c.quaternion.toArray(), c.fov, c.near];

describe('the free camera', () => {
  it('opens on the picture that is on screen, and moves nothing until it is moved', () => {
    const feet = new Vector3(3, 1, -2);
    const { camera, rig } = rigAt(feet);
    const before = poseOf(camera);
    const p = new PhotoCamera(() => 1);
    p.startFrom(camera, feet);
    p.write(rig.cine); rig.update(16);
    const after = poseOf(camera);
    for (let i = 0; i < 8; i++) expect(after[i]).toBeCloseTo(before[i]!, 6);
  });

  it('let go, the rig is where one that never took a picture is', () => {
    const feet = new Vector3(3, 1, -2);
    const a = rigAt(feet); const b = rigAt(feet);
    const p = new PhotoCamera(() => 1);
    p.startFrom(a.camera, feet);
    p.orbit(1.1, 0.4); p.pan(2, 1); p.setRoll(20); p.setFov(70);
    for (let i = 0; i < 50; i++) { p.write(a.rig.cine); a.rig.update(16); b.rig.update(16); }
    expect(a.camera.fov).toBe(70);
    a.rig.cine.k = 0; a.rig.cine.free = false; a.rig.cine.roll = 0;
    a.rig.update(16); b.rig.update(16);
    expect(poseOf(a.camera)).toEqual(poseOf(b.camera));
  });

  it('stays within 25 m of the trainer whatever is asked, and never closer than its near limit', () => {
    const feet = new Vector3(10, 0, 5);
    const p = new PhotoCamera(flat);
    p.reset(feet, 0);
    for (let i = 0; i < 400; i++) {
      p.orbit(Math.sin(i) * 0.7, Math.cos(i * 1.7) * 0.6);
      p.pan(Math.sin(i * 0.3) * 5, Math.cos(i * 0.9) * 5, Math.sin(i * 2) * 3);
      p.dolly(i % 3 === 0 ? 3 : 0.8);
      expect(p.position.distanceTo(feet)).toBeLessThanOrEqual(PHOTO_CAMERA.rangeM + PHOTO_CAMERA.clearM + 1e-6);
      expect(p.target.distanceTo(feet)).toBeLessThanOrEqual(PHOTO_CAMERA.aimM + PHOTO_CAMERA.aimClearM + 1e-6);
      expect(p.distance).toBeGreaterThanOrEqual(PHOTO_CAMERA.nearM - 1e-9);
      expect(p.position.y).toBeGreaterThanOrEqual(PHOTO_CAMERA.clearM - 1e-9);
    }
  });

  it('rises over a hill instead of going into it, still looking at the same point', () => {
    const hill = (x: number, z: number): number => Math.max(0, Math.hypot(x, z) - 3) * 0.8;
    const p = new PhotoCamera(hill);
    p.reset(new Vector3(0, 0, 0), 0);
    p.dolly(4); p.orbit(0, -1.2);
    const under = hill(p.position.x, p.position.z);
    expect(under).toBeGreaterThan(1);
    expect(p.position.y).toBeCloseTo(under + PHOTO_CAMERA.clearM, 6);
    // the angles say what the picture shows
    const d = new Vector3().subVectors(p.position, p.target);
    expect(Math.atan2(d.y, Math.hypot(d.x, d.z))).toBeCloseTo(p.pitch, 6);
  });

  it('takes everybody in, as near as that goes, in every shape and from every side', () => {
    const cast = [{ x: 0, y: 0, z: 0, r: 0.35, h: 1.6 }, { x: 2.2, y: 0.1, z: -1.5, r: 1, h: 2.6 }, { x: -1.7, y: 0, z: 0.4, r: 0.4, h: 0.5 }, { x: -2.6, y: 0.2, z: -1.6, r: 1.1, h: 2.9 }];
    for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080], [1280, 800]] as const) for (const yaw of [0, 1.2, -2.4]) {
      const p = new PhotoCamera(flat); p.reset(new Vector3(), 0); p.setFov(38);
      const screen = 1280 / 800; p.frameCast(cast, yaw, 0.16, w / h, screen);
      // the picture that is saved: its own aspect, the lens `photoFov` gives it
      const cam = new PerspectiveCamera(photoFov(38, { width: 1280, height: 800 }, { width: w, height: h }), w / h, 0.1, 100);
      cam.position.copy(p.position); cam.lookAt(p.target); cam.updateMatrixWorld(true);
      let most = 0;
      for (const c of cast) for (const [dx, dy] of [[-c.r, 0], [c.r, 0], [-c.r, c.h], [c.r, c.h]] as const) {
        const v = new Vector3(c.x + Math.cos(yaw) * dx, c.y + dy, c.z - Math.sin(yaw) * dx).project(cam);
        expect(Math.abs(v.x), `${w}x${h} ${yaw}`).toBeLessThan(1); expect(v.y).toBeLessThan(1); expect(v.y).toBeGreaterThan(-0.75);
        most = Math.max(most, Math.abs(v.x), Math.abs(v.y));
      }
      expect(most, 'no farther than it has to be').toBeGreaterThan(0.6);
    }
  });

  it('starts over in front of the trainer, looking at their face side', () => {
    const p = new PhotoCamera(flat);
    const angle = 0.9;                                                        // they face (sin, cos)
    p.reset(new Vector3(1, 0, 1), angle);
    const out = new Vector3().subVectors(p.position, p.anchor).setY(0).normalize();
    expect(out.x * Math.sin(angle) + out.z * Math.cos(angle)).toBeGreaterThan(0.85);
  });

  it('clamps the lens and the roll, and shrugs off nonsense', () => {
    const p = new PhotoCamera(() => null);
    p.reset(new Vector3(), 0);
    p.setFov(5); expect(p.fov).toBe(20); p.setFov(170); expect(p.fov).toBe(75);
    p.setRoll(-90); expect(p.roll).toBe(-45);
    const at = p.position.toArray();
    p.orbit(Number.NaN, Number.NaN); p.pan(Number.NaN, 0); p.dolly(0); p.dolly(Number.NaN); p.setFov(Number.NaN);
    expect(p.position.toArray()).toEqual(at);
    expect(p.fov).toBe(75);
  });
});

describe('looks', () => {
  const grey = [0.18, 0.18, 0.18] as const; const red = [0.6, 0.1, 0.05] as const;

  it('there are six, and at strength 0 each leaves the picture exactly as it was', () => {
    expect(PHOTO_LOOK_IDS).toHaveLength(6);
    for (const id of PHOTO_LOOK_IDS) { expect(lookColor(red, PHOTO_LOOKS[id], 0)).toEqual([...red]); expect(lookColor(red, PHOTO_LOOKS[id], 1)).not.toEqual([...red]); }
  });

  it('newsprint has no colour in it; every result is a colour', () => {
    const [r, g, b] = lookColor(red, PHOTO_LOOKS.newsprint, 1);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(0.02);
    for (const id of PHOTO_LOOK_IDS) {
      for (const c of [red, grey, [0, 0, 0], [1, 1, 1], [0, 1, 0]] as const) for (const v of lookColor(c, PHOTO_LOOKS[id], 1)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1 + 1e-9); }
    }
  });

  it('the exposure holds: a mid grey stays within two thirds of a stop', () => {
    for (const id of PHOTO_LOOK_IDS) {
      const c = lookColor(grey, PHOTO_LOOKS[id], 1);
      const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      expect(Math.abs(Math.log2(y / 0.18)), id).toBeLessThan(0.67);
    }
  });

  it('is uniforms only: no stage of its own in the plan, amount clamped, null = off', () => {
    expect(planPostGraph(ALL_EFFECTS, 'webgpu').map((s) => s.id)).not.toContain('look');
    const u = createLookUniforms();
    setLook(u, PHOTO_LOOKS.sepia, 7); expect(u.amount.value).toBe(1);
    expect(u.saturation.value).toBe(PHOTO_LOOKS.sepia.saturation);
    setLook(u, null, 1); expect(u.amount.value).toBe(0);
  });
});

describe('blur on a preset without it', () => {
  const stack = (quality: 'low' | 'high', f: EffectsFlags = ALL_EFFECTS): PostStack =>
    new PostStack({} as never, new Scene(), new PerspectiveCamera(40, 16 / 9, 0.5, 220), 'webgpu', f, undefined, quality);
  const ids = (p: PostStack): string[] => p.plan.map((s) => s.id);
  const dofs = (p: PostStack): number => collectOwnedNodes(p.pipeline.outputNode, new Set()).filter((n) => n instanceof DepthOfFieldNode).length;

  it('adds the pass alone: the scene keeps its targets, so no material of the zone compiles again', () => {
    const p = stack('low');
    const pass = p.nodes.scenePass; const before = ids(p);
    expect(before).not.toContain('dof'); expect(p.nodes.maskT).toBeNull();
    p.setLensDof(true);
    expect(ids(p)).toContain('dof'); expect(dofs(p)).toBe(1);
    expect(p.nodes.scenePass).toBe(pass);
    p.setLensDof(false);
    expect(ids(p)).toEqual(before); expect(dofs(p)).toBe(0);
    expect(p.nodes.scenePass).toBe(pass);
  });

  it('where the pass is there already nothing is rebuilt', () => {
    const p = stack('high'); const node = p.pipeline.outputNode;
    p.setLensDof(true); expect(p.pipeline.outputNode).toBe(node);
    p.setLensDof(false); expect(p.pipeline.outputNode).toBe(node);
    const plan = planPostGraph(ALL_EFFECTS, 'webgpu');
    expect(withLensDof(plan)).toBe(plan);
  });
});

describe('the size of the picture', () => {
  const s = { cssW: 1440, cssH: 900, now: 1, allowed: 1, maxTexture: 8192, canDouble: true };

  it('one size is the canvas at the full render scale, twice is twice', () => {
    expect(photoRatio(s, 1)).toBe(1);
    expect(photoRatio({ ...s, now: 0.6 }, 1)).toBe(1);                         // the dynamic resolution had lowered it
    expect(photoRatio(s, 2)).toBe(2);
    expect(photoRatio({ ...s, canDouble: false }, 2)).toBeNull();
  });

  it('a picture in another shape shows what the middle of the screen showed in it', () => {
    const css = { width: 1280, height: 800 };
    expect(photoFov(38, css, { width: 1080, height: 1920 })).toBeCloseTo(38, 9);      // narrower than the screen: its whole height
    expect(photoFov(38, css, { width: 1080, height: 1080 })).toBeCloseTo(38, 9);
    const wide = photoFov(38, css, { width: 1920, height: 1080 });                    // wider: 720 of the 800 rows
    expect(Math.tan((wide * Math.PI) / 360) / Math.tan((38 * Math.PI) / 360)).toBeCloseTo(0.9, 9);
    // and a wide picture off a tall phone is a slice of it
    expect(photoFov(38, { width: 390, height: 844 }, { width: 1920, height: 1080 })).toBeLessThan(11);
  });

  it('stays under the caps, and offers no second size that is hardly one', () => {
    const k = photoRatio({ ...s, cssW: 2560, cssH: 1440 }, 2)!;
    expect(2560 * k).toBeLessThanOrEqual(3840); expect(2560 * 1440 * k * k).toBeLessThanOrEqual(PHOTO_MAX_PIXELS + 1);
    expect(photoRatio({ ...s, cssW: 3840, cssH: 2160 }, 2)).toBeNull();
  });
});
