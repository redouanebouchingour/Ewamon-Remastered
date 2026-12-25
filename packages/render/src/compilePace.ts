/**
 * Shader builds that share the frames they run beside (frame rate, 2026-12-24; IMPLEMENTATION-NOTES "A frame on a laptop"). After a
 * zone's first view the rest of it compiles while the player walks. three builds a program's text in three stages and yields between
 * them with `scheduler.yield()`, whose continuations run ahead of the next frame: all three, 25 to 40 ms each on a laptop, fell
 * between the same two frames. In a background run a stage that used up its slice waits for the next frame to be drawn.
 *
 * `pacedBuildAsync` is three 0.186's `NodeBuilder.buildAsync` with that one difference; `test/three-internals.test.ts` holds the revision,
 * `test/compile-pace.test.ts` the same shader text.
 */
import type { Object3D, WebGPURenderer } from 'three/webgpu';
import { nextFrame, nextSlice } from './steps.js';

/** Build work between two frames of a background run (ms); a stage that is under way is finished. */
export const PACE_SLICE_MS = 8;
/** The same while the page is a form and the world warms behind it (`RendererOptions.beside`): nothing moves there, a key may wait a frame. */
export const BESIDE_SLICE_MS = 16;

/** The one budget all background builds and units draw on: `pause` is null while the slice since the last frame has room. */
export class CompilePace {
  private t0: number;
  constructor(private readonly now: () => number = () => performance.now(), private readonly wait: () => Promise<void> = nextFrame, private readonly slice: () => number = () => PACE_SLICE_MS) { this.t0 = now(); }

  pause(): Promise<void> | null {
    if (this.now() - this.t0 < this.slice()) return null;
    return this.wait().then(() => { this.t0 = this.now(); });
  }

  /** A run begins: its first unit right after a frame. */
  begin(): Promise<void> { return this.wait().then(() => { this.t0 = this.now(); }); }
}

const BUILD_STAGES = ['setup', 'analyze', 'generate'] as const;
const SHADER_STAGES = ['fragment', 'vertex', 'compute'] as const;

/** The parts of three's `NodeBuilder` its own `buildAsync` uses. */
interface BuilderLike {
  readonly context: { readonly position?: { readonly isNode?: boolean } };
  readonly flowNodes: Readonly<Record<string, readonly { build(b: BuilderLike): unknown }[]>>;
  prebuild(): void;
  setBuildStage(s: string | null): void;
  setShaderStage(s: string | null): void;
  flowNodeFromShaderStage(stage: string, node: unknown): unknown;
  flowNode(node: unknown): unknown;
  buildCode(): void;
  buildUpdateNodes(): void;
  buildAsync(): Promise<unknown>;
}
interface BackendLike {
  createNodeBuilder?(object: unknown, renderer: unknown): BuilderLike;
  createRenderPipeline?(object: DrawnLike, promises: Promise<void>[] | null): void;
}
interface DrawnLike { readonly object: { readonly isQuadMesh?: boolean }; readonly material: { readonly name: string }; readonly pipeline?: object }
interface PipelinesLike { getForRender(o: { readonly object: Object3D }, promises?: Promise<void>[] | null): object }

/**
 * three keeps one pipeline for everything that draws alike. Whoever asks for one that somebody else asked for just before gets it at once, without a
 * promise, though the driver is still busy with it: `compileAsync` says "done" for a tree whose leaves cannot be drawn yet. Its flat stand-in
 * went, its depth twin (a tiny program, ready long before) did draw, and where the leaves should be stood their shape in black. The returned function
 * gives what a compiled unit still waits for: it may be shown after that. The compile itself goes on: a worker that waited here asked for nothing
 * new meanwhile, and the world took a third longer to fill in.
 */
export function installSharedPipelines(gpu: WebGPURenderer): (unit: Object3D) => Promise<void>[] {
  const backend = gpu.backend as unknown as BackendLike;
  const pipelines = (gpu as unknown as { _pipelines?: PipelinesLike })._pipelines;
  const own = backend.createRenderPipeline;
  if (typeof own !== 'function' || typeof pipelines?.getForRender !== 'function') return () => [];
  const busy = new Map<object, Promise<void>>();
  const uses = new WeakMap<Object3D, Set<object>>();
  backend.createRenderPipeline = function createRenderPipeline(o, promises) {
    const before = promises?.length ?? 0;
    own.call(backend, o, promises);
    const p = promises?.[before]; const key = o.pipeline;
    if (p === undefined || key === undefined) return;
    busy.set(key, p);
    const done = (): void => { busy.delete(key); };
    void p.then(done, done);
  };
  const get = pipelines.getForRender;
  pipelines.getForRender = function getForRender(o, promises = null) {
    const key = get.call(pipelines, o, promises);
    if (promises !== null && busy.has(key)) { const u = uses.get(o.object); if (u === undefined) uses.set(o.object, new Set([key])); else u.add(key); }
    return key;
  };
  return (unit) => {
    const out = new Set<Promise<void>>();
    unit.traverse((x) => {
      const keys = uses.get(x);
      if (keys === undefined) return;
      for (const k of keys) { const p = busy.get(k); if (p === undefined) keys.delete(k); else out.add(p); }
    });
    return [...out];
  };
}

/**
 * A frame that draws something whose pipeline nobody asked for builds it on the spot, and behind a driver that is busy with a whole zone that is
 * a frozen picture of a second or more. While `later()` says so such a pipeline is asked for like `compileAsync` does it, and three leaves the
 * object out until it is there (`Pipelines.isReady`): it comes a few frames late. Not for the picture's own quads, nor for what `now` names.
 */
export function installLatePipelines(gpu: WebGPURenderer, later: () => boolean, now: (material: string) => boolean): void {
  const backend = gpu.backend as unknown as BackendLike;
  const own = backend.createRenderPipeline;
  if (typeof own !== 'function') return;
  backend.createRenderPipeline = function createRenderPipeline(o, promises) {
    own.call(backend, o, promises ?? (later() && o.object.isQuadMesh !== true && !now(o.material.name) ? [] : null));
  };
}

/** `pause`: called after every shader stage of every build stage. */
export async function pacedBuildAsync(b: BuilderLike, pause: () => Promise<void> | null): Promise<BuilderLike> {
  b.prebuild();
  for (const stage of BUILD_STAGES) {
    b.setBuildStage(stage);
    if (b.context.position?.isNode === true) b.flowNodeFromShaderStage('vertex', b.context.position);
    for (const shader of SHADER_STAGES) {
      b.setShaderStage(shader);
      for (const node of b.flowNodes[shader]!) { if (stage === 'generate') b.flowNode(node); else node.build(b); }
      const p = pause();
      if (p !== null) await p;
    }
  }
  b.setBuildStage(null);
  b.setShaderStage(null);
  b.buildCode();
  b.buildUpdateNodes();
  return b;
}

/**
 * Every async build of `gpu` goes through `pacedBuildAsync`. `background()`: whether the build may take its time now (asked at every
 * stage: a crossing that waits for the zone turns it off). Outside a background run the pause is a task, three's own `yieldToMain`.
 */
export function installCompilePace(gpu: WebGPURenderer, background: () => boolean, pace: CompilePace): void {
  const backend = gpu.backend as unknown as BackendLike;
  const make = backend.createNodeBuilder;
  if (typeof make !== 'function') return;
  backend.createNodeBuilder = function createNodeBuilder(object, renderer) {
    const b = make.call(backend, object, renderer);
    if (typeof b.buildAsync !== 'function') return b;
    const own = b.buildAsync;
    b.buildAsync = function buildAsync() {
      return background() ? pacedBuildAsync(b, () => (background() ? pace.pause() : nextSlice())) : own.call(b);
    };
    return b;
  };
}

