/**
 * SPEC §10.7.11: the effects a cutscene calls by name (content `SCENE_FX`), as recipes for the pooled particle emitters
 * (stage/vfx.ts): no new material, no new light. `lightning` also asks for a flash of the exposure (`FLASH`).
 */
import type { SequenceVfxRecipe, VfxPhase } from './vfx.js';

const P = (o: Partial<VfxPhase> & Pick<VfxPhase, 'motion' | 'count' | 'color'>): VfxPhase => ({
  anchor: 'to', intensity: 1.8, lifeMs: 900, spreadMs: 200, size: 0.14, sizeEnd: 0.4, speed: 2, gravity: 0, drag: 1.5, swirl: 0, radius: 0.4,
  height: 0.4, shape: 'disc', delay: 0, color2: undefined, ...o,
});
interface Fx { readonly ms: number; readonly phases: (c: string) => readonly VfxPhase[] }

export const SCENE_FX_TABLE: Readonly<Record<string, Fx>> = Object.freeze({
  motes: { ms: 4000, phases: (c) => [P({ motion: 'rise', count: 120, color: c, color2: '#ffffff', shape: 'star', size: 0.07, sizeEnd: 0.3, lifeMs: 2600, spreadMs: 3600, radius: 1.6, height: 0.05, gravity: -0.25, speed: 0.25, swirl: 0.5, intensity: 1.4 })] },
  burst: { ms: 900, phases: (c) => [
    P({ motion: 'burst', count: 110, color: '#ffffff', color2: c, shape: 'star', size: 0.18, sizeEnd: 0.08, lifeMs: 900, spreadMs: 60, speed: 5, height: 0.5, intensity: 2.6 }),
    P({ motion: 'ring', count: 2, color: c, shape: 'ring', size: 1.1, sizeEnd: 2, lifeMs: 520, spreadMs: 120, speed: 0, height: 0.5, intensity: 1 }),
  ] },
  orb_open: { ms: 700, phases: (c) => [
    P({ motion: 'burst', count: 1, color: '#fffaf0', size: 1.5, sizeEnd: 0.3, lifeMs: 280, spreadMs: 0, speed: 0, height: 0.4, intensity: 0.9 }),
    P({ motion: 'burst', count: 60, color: '#ffffff', color2: c, shape: 'star', size: 0.13, sizeEnd: 0.1, lifeMs: 700, spreadMs: 50, speed: 3.4, height: 0.4, intensity: 2.2 }),
  ] },
  orb_close: { ms: 600, phases: (c) => [P({ motion: 'drain', count: 90, color: '#ffffff', color2: c, shape: 'star', size: 0.1, sizeEnd: 0.4, lifeMs: 420, spreadMs: 220, radius: 1.1, speed: 0.2, drag: 0.001, height: 0.4, intensity: 2 })] },
  dust: { ms: 700, phases: (c) => [P({ motion: 'burst', count: 40, color: c, size: 0.35, sizeEnd: 1.8, lifeMs: 800, spreadMs: 80, speed: 1.6, height: 0.04, intensity: 0.35 })] },
  lightning: { ms: 600, phases: (c) => [
    P({ motion: 'burst', count: 1, color: '#ffffff', size: 3, sizeEnd: 0.4, lifeMs: 180, spreadMs: 0, speed: 0, height: 0.5, intensity: 1.6 }),
    P({ motion: 'burst', count: 160, color: '#ffffff', color2: c, shape: 'pixel', size: 0.1, sizeEnd: 0.1, lifeMs: 620, spreadMs: 90, speed: 8, height: 0.3, intensity: 3 }),
  ] },
  embers: { ms: 4000, phases: (c) => [P({ motion: 'rise', count: 110, color: c, color2: '#ffd98a', shape: 'pixel', size: 0.06, sizeEnd: 0.4, lifeMs: 2200, spreadMs: 3600, radius: 2, height: 0.05, gravity: -0.7, speed: 0.5, swirl: 0.8, intensity: 2.2 })] },
  snowfall: { ms: 5000, phases: (c) => [P({ motion: 'rise', count: 140, color: c, size: 0.06, sizeEnd: 0.8, lifeMs: 3000, spreadMs: 4600, radius: 4, height: 2.6, gravity: 0.5, speed: 0.1, swirl: 0.3, intensity: 1 })] },
  ripple: { ms: 1400, phases: (c) => [P({ motion: 'ring', count: 3, color: c, shape: 'ring', size: 1.6, sizeEnd: 3, lifeMs: 1200, spreadMs: 800, speed: 0, height: 0.04, intensity: 0.8 })] },
  beam: { ms: 1600, phases: (c) => [P({ motion: 'rise', count: 200, color: c, color2: '#ffffff', size: 0.1, sizeEnd: 0.3, lifeMs: 900, spreadMs: 1300, radius: 0.35, height: 0.02, gravity: -6, speed: 3, intensity: 2.6 })] },
  shards: { ms: 1200, phases: (c) => [P({ motion: 'burst', count: 90, color: c, color2: '#ffffff', shape: 'pixel', size: 0.14, sizeEnd: 0.2, lifeMs: 1100, spreadMs: 60, speed: 2.4, gravity: -0.4, height: 0.5, intensity: 1.6 })] },
});

/** An exposure flash that goes with an effect: its peak factor and how fast it dies (ms). */
export const FLASH: Readonly<Record<string, { readonly gain: number; readonly tauMs: number }>> = Object.freeze({ lightning: { gain: 1.9, tauMs: 130 } });

/** The recipe of `kind` in colour `color`, its sizes times `scale`; null = no such effect. */
export function sceneRecipe(kind: string, color: string | null, scale: number): SequenceVfxRecipe | null {
  const f = SCENE_FX_TABLE[kind];
  if (f === undefined) return null;
  const k = Number.isFinite(scale) && scale > 0 ? scale : 1;
  const phases = f.phases(color ?? '#fff2cf').map((p) => (k === 1 ? p : { ...p, size: p.size * Math.sqrt(k), radius: p.radius * k, speed: p.speed * k, height: p.height * k }));
  return { id: `scene_${kind}`, type: null, phases, chroma: null, flash: 0, beaconPulse: 0, defaultMs: f.ms };
}
