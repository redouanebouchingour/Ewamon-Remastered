/**
 * Photo mode on a renderer: the free camera on the rig's staged shot, the lens (field of view, focus, blur), the looks and the
 * taking of the picture. The client owns who is in it, the hour and the weather (`scene/photoHost.ts`).
 *
 * Everything borrowed is remembered in `begin` and written back in `end`: the staged shot, the vignette, the look, the wetness
 * and frost an hour of rain would have left, the scene mode and, on a preset without one, the depth of field pass.
 */
import { Vector3 } from 'three/webgpu';
import type { Renderer } from '../renderer.js';
import { MAX_DRAWING_WIDTH, clampPixelRatio, rendererInternals } from '../renderer.js';
import { QUALITY_PROFILES } from '../quality.js';
import { PHOTO_LOOKS, setLook } from '../post/look.js';
import type { PhotoLookId } from '../post/look.js';
import type { CineShot } from '../camera/rig.js';
import { part3Of } from '../stage/wiring.js';
import { PhotoCamera } from './camera.js';
import type { PhotoGround } from './camera.js';

/** Frames drawn, with the world standing still, before a picture at another size is read: the anti-aliasing starts over there. */
export const PHOTO_SETTLE_FRAMES = 16;
/** The most pixels a picture may have (a 3840 × 2400 one): every render target of the frame exists at this size once. */
export const PHOTO_MAX_PIXELS = 3840 * 2400;
/** Blur strength 1 on the slider, in the game's own blur radius (`SceneLens.strength`, at most 3). */
export const PHOTO_BLUR_MAX = 2.4;

export interface PhotoSize { readonly width: number; readonly height: number }

/** What the picture's sizes are made from. */
export interface PhotoSizing {
  readonly cssW: number; readonly cssH: number;
  /** the canvas' pixel ratio now (lowered by the render scale or the dynamic resolution) and what the preset allows here */
  readonly now: number; readonly allowed: number;
  readonly maxTexture: number;
  /** the preset and the backend can draw a double-size frame */
  readonly canDouble: boolean;
}

/** The pixel ratio of a picture at `scale`; null = this machine should not. Pure. */
export function photoRatio(s: PhotoSizing, scale: 1 | 2): number | null {
  const own = Math.max(s.now, s.allowed);
  if (scale === 1) return own;
  if (!s.canDouble) return null;
  // twice the canvas, or as near to it as the caps allow; a picture barely larger than the first is none at all
  const cap = Math.min(MAX_DRAWING_WIDTH / s.cssW, s.maxTexture / Math.max(s.cssW, s.cssH), Math.sqrt(PHOTO_MAX_PIXELS / Math.max(1, s.cssW * s.cssH)));
  const k = Math.min(own * 2, cap);
  return k >= own * 1.25 ? k : null;
}

/**
 * The vertical field of view (degrees) that shows, in a picture of `out`, what the middle of the canvas showed in that shape at `fov`. Pure.
 */
export function photoFov(fov: number, css: PhotoSize, out: PhotoSize): number {
  const high = Math.min(css.height, (css.width * out.height) / out.width);
  return (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (high / css.height)) * 180) / Math.PI;
}

export interface PhotoLens {
  /** m in front of the lens; null = on the trainer */
  readonly focusM: number | null;
  /** 0..1 */
  readonly blur: number;
  /** trees between the lens and the trainer step aside */
  readonly clear?: boolean;
}

export interface PhotoStudio {
  readonly camera: PhotoCamera;
  readonly active: boolean;
  /** From the picture on screen, or (`angle`: the way the trainer faces) from in front of them. */
  begin(feet: Vector3, angle: number | null): void;
  /** Before each render. */
  frame(feet: Vector3, lens: PhotoLens): void;
  setLook(id: PhotoLookId | null, amount: number): void;
  /** Where the focus is now (m). */
  focusNow(lens: PhotoLens): number;
  size(scale: 1 | 2): PhotoSize | null;
  /**
   * Draws the picture and hands the canvas to `read` in the same task: a WebGPU canvas is empty once the browser has shown it.
   * The canvas is back at its own size, with a frame on it, when this returns. `want`: the canvas' own shape at a scale, or a picture of
   * exactly this many pixels in any shape (a story on a wide screen is drawn, not cut out of it).
   */
  capture<T>(want: 1 | 2 | PhotoSize, read: (canvas: HTMLCanvasElement) => T): T;
  end(): void;
}

interface Borrowed {
  readonly shot: { readonly pos: Vector3; readonly look: Vector3; readonly focus: Vector3; readonly fov: number; readonly roll: number; readonly k: number; readonly free: boolean };
  readonly vignette: number;
  readonly wetness: number;
  readonly frost: number;
}

const _aim = new Vector3();
/** What the focus rests on when it follows the trainer: the face more than the feet. */
const FOCUS_UP_M = 1.2;

function copyShot(c: CineShot): Borrowed['shot'] {
  return { pos: c.pos.clone(), look: c.look.clone(), focus: c.focus.clone(), fov: c.fov, roll: c.roll, k: c.k, free: c.free };
}

/** Null on a renderer without the part 3 bundle (test fakes). */
export function createPhotoStudio(r: Renderer, ground: PhotoGround): PhotoStudio | null {
  const host = rendererInternals(r); const p3 = part3Of(r);
  if (host === undefined || p3 === undefined) return null;
  const { post, gpu } = host;
  const cine = p3.rig.cine;
  const shared = host.materials.uniforms;
  const camera = new PhotoCamera(ground);
  let kept: Borrowed | null = null;

  const focusNow = (l: PhotoLens): number => {
    if (l.focusM !== null) return l.focusM;
    _aim.copy(camera.anchor); _aim.y += FOCUS_UP_M;
    return Math.max(PHOTO_FOCUS_MIN_M, camera.position.distanceTo(_aim));
  };
  const css = (): PhotoSize => p3.viewport().w > 1 ? { width: p3.viewport().w, height: p3.viewport().h } : { width: gpu.domElement.clientWidth, height: gpu.domElement.clientHeight };
  const ratio = (scale: 1 | 2): number | null => {
    const { width, height } = css();
    const quality = r.quality ?? 'high';
    const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : 1;
    return photoRatio({
      cssW: width, cssH: height, now: gpu.getPixelRatio(), allowed: clampPixelRatio(dpr, width, QUALITY_PROFILES[quality].pixelRatioCap),
      maxTexture: host.caps.maxTextureSize, canDouble: host.backend === 'webgpu' && quality !== 'low',
    }, scale);
  };

  return {
    camera,
    get active() { return kept !== null; },
    begin(feet, angle) {
      if (kept !== null) return;
      kept = { shot: copyShot(cine), vignette: post.uniforms.vignette.value, wetness: shared.wetness.value, frost: shared.frost?.value ?? 0 };
      if (angle === null) camera.startFrom(host.camera3, feet); else camera.reset(feet, angle);
      r.setSceneMode?.(true);
      camera.write(cine);
    },
    frame(feet, lens) {
      if (kept === null) return;
      camera.follow(feet);
      camera.write(cine);
      cine.clear = lens.clear === true;
      const blur = Math.min(1, Math.max(0, lens.blur));
      // the pass itself only once somebody asks for blur: on `low` it is not in the graph (a short stall, once)
      if (blur > 0) post.setLensDof(true);
      const focusM = focusNow(lens);
      r.setSceneLens?.({ focusM, rangeM: 0.5 + focusM * 0.55, strength: blur * PHOTO_BLUR_MAX });
    },
    setLook(id, amount) {
      if (kept === null) return;
      const l = id === null ? null : PHOTO_LOOKS[id];
      setLook(post.uniforms.look, l, amount);
      post.uniforms.vignette.value = kept.vignette + (l === null ? 0 : l.vignette * post.uniforms.look.amount.value);
    },
    focusNow,
    size(scale) {
      const k = ratio(scale); const { width, height } = css();
      return k === null ? null : { width: Math.floor(width * k), height: Math.floor(height * k) };
    },
    capture(want, read) {
      const { width, height } = css();
      if (typeof want === 'object') {
        try {
          r.resize(want.width, want.height);
          gpu.setPixelRatio(1);
          gpu.setSize(want.width, want.height, false);
          post.setPixelRatio(1);
          cine.fov = photoFov(cine.fov, { width, height }, want);
          for (let i = 0; i < PHOTO_SETTLE_FRAMES; i++) r.frame(0);
          return read(gpu.domElement as HTMLCanvasElement);
        } finally {
          r.resize(width, height);
          camera.write(cine);
          r.frame(0);
        }
      }
      const scale = want;
      const k = ratio(scale) ?? ratio(1)!;
      const own = gpu.getPixelRatio();
      if (Math.abs(k - own) < 1e-6) {
        r.frame(0);
        return read(gpu.domElement as HTMLCanvasElement);
      }
      try {
        gpu.setPixelRatio(k);
        gpu.setSize(width, height, false);
        post.setPixelRatio(k);
        for (let i = 0; i < PHOTO_SETTLE_FRAMES; i++) r.frame(0);
        return read(gpu.domElement as HTMLCanvasElement);
      } finally {
        // the canvas is cleared by its new size: a frame at once, or the screen blinks
        gpu.setPixelRatio(own);
        gpu.setSize(width, height, false);
        post.setPixelRatio(own);
        r.frame(0);
      }
    },
    end() {
      const b = kept;
      if (b === null) return;
      kept = null;
      cine.pos.copy(b.shot.pos); cine.look.copy(b.shot.look); cine.focus.copy(b.shot.focus);
      cine.fov = b.shot.fov; cine.roll = b.shot.roll; cine.k = b.shot.k; cine.free = b.shot.free;
      cine.clear = false;
      setLook(post.uniforms.look, null, 0);
      post.uniforms.vignette.value = b.vignette;
      shared.wetness.value = b.wetness;
      if (shared.frost !== undefined) shared.frost.value = b.frost;
      r.setSceneMode?.(false);
      post.setLensDof(false);
    },
  };
}

/** The nearest the focus goes (m). */
export const PHOTO_FOCUS_MIN_M = 0.3;
