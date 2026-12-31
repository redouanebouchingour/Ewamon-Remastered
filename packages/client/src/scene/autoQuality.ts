/**
 * Settings › Graphics › Quality "Auto", second half (2026-12-24). The first guess is the adapter's name (render `recommendedQuality`),
 * and WebGPU names a family, not a card: "AMD RDNA 2" is a handheld or a 6900. So the game measures itself while it is played: the
 * frame governor's windows (`frameGovernor.ts`), a minute of them, say what a frame costs on this machine, and what that would be on
 * another preset is known (`PRESET_COST`). The answer is kept for this adapter and is the choice from the next start on.
 *
 * Between `high` and `medium` the change is made at once: they share every shader. Across the line to `low` the scene pass has other
 * targets, every material would compile again in the middle of play, so that waits for the next start; until then the governor
 * holds the frame rate with the resolution.
 */
import type { GraphicsQuality } from '@ewa/render';
import { costAt, type FrameWindow } from './frameGovernor';

// v2 (2026-12-31): what v1 holds was judged by a GPU clock that read an Apple chip some eight times too slow, and `low` seldom gets out again
const KEY = 'ewa.autoquality.v2';
const ORDER: readonly GraphicsQuality[] = ['low', 'medium', 'high'];
/** What a frame costs the GPU on each preset at one pixel ratio, `low` = 1 (measured, render IMPLEMENTATION-NOTES "A frame on a laptop"). */
export const PRESET_COST: Readonly<Record<GraphicsQuality, number>> = Object.freeze({ low: 1, medium: 1.45, high: 1.6 });
/** The presets' pixel ratio caps (render `QUALITY_PROFILES`). */
const RATIO_CAP: Readonly<Record<GraphicsQuality, number>> = Object.freeze({ low: 1, medium: 1.25, high: 1.5 });

/** Windows of 1.5 s that make a judgement: a minute of play. */
export const JUDGE_WINDOWS = 40;
/** A better preset must fit in this part of a 60th of a second, a kept one in this (the governor holds 60 with it at a scale of 0.85). */
const ROOM_UP = 0.6;
const ROOM_KEEP = 1.03;
const FRAME_MS = 1000 / 60;
/** Main thread (ms a tick) past which more to draw is out of the question. */
const CPU_ROOM_MS = 9;

/** The GPU's share of `ms` on preset `from`, drawn on `to` on a display of `dpr`. */
export function costOn(ms: number, from: GraphicsQuality, to: GraphicsQuality, dpr: number): number {
  const area = (q: GraphicsQuality): number => Math.min(Math.max(dpr, 0.5), RATIO_CAP[q]) ** 2;
  return (ms * PRESET_COST[to] * area(to)) / (PRESET_COST[from] * area(from));
}

/** The preset for a machine that draws `now` in `gpuMs` (full scale) with a tick of `cpuMs`. Pure. */
export function judge(now: GraphicsQuality, gpuMs: number, cpuMs: number, dpr: number): GraphicsQuality {
  for (let i = ORDER.length - 1; i > 0; i--) {
    const q = ORDER[i]!;
    const up = i > ORDER.indexOf(now);
    if (up && cpuMs > CPU_ROOM_MS) continue;
    if (costOn(gpuMs, now, q, dpr) <= FRAME_MS * (up ? ROOM_UP : ROOM_KEEP)) return q;
  }
  return 'low';
}

/** Collects windows; a verdict every `JUDGE_WINDOWS`. Windows without a GPU reading say nothing. */
export class QualityJudge {
  private readonly gpu: number[] = [];
  private readonly cpu: number[] = [];

  reset(): void { this.gpu.length = this.cpu.length = 0; }

  add(w: FrameWindow, now: GraphicsQuality, dpr: number): GraphicsQuality | null {
    if (w.gpuMs === null) return null;
    this.gpu.push(costAt(w.gpuMs, w.scale, 1));
    this.cpu.push(w.cpuMs);
    if (this.gpu.length < JUDGE_WINDOWS) return null;
    const at = (xs: number[], q: number): number => xs.sort((a, b) => a - b)[Math.floor(xs.length * q)]!;
    const v = judge(now, at(this.gpu, 0.75), at(this.cpu, 0.5), dpr);   // the dear quarter of the minute decides, not its best view
    this.reset();
    return v;
  }
}

interface Kept { readonly adapter: string; readonly quality: GraphicsQuality }

/** What was measured on this adapter before; else `guess`. */
export function chosenQuality(adapter: string | null, guess: GraphicsQuality, store: Pick<Storage, 'getItem'> | null = storage()): GraphicsQuality {
  try {
    const k = JSON.parse(store?.getItem(KEY) ?? 'null') as Kept | null;
    if (k !== null && k.adapter === (adapter ?? '') && ORDER.includes(k.quality)) return k.quality;
  } catch { /* not ours */ }
  return guess;
}

export function keepQuality(adapter: string | null, quality: GraphicsQuality, store: Pick<Storage, 'setItem'> | null = storage()): void {
  try { store?.setItem(KEY, JSON.stringify({ adapter: adapter ?? '', quality } satisfies Kept)); } catch { /* storage full or closed: measured again next time */ }
}

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}
