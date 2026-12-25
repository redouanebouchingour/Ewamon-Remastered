/**
 * Ewa Utopia's aimed throw (SPEC §30.3.10, §20.4.15): what the aim reticle and the caught card show. The world's
 * `ThrowDirector` writes it (the aim only when what it shows changes, at most ~12 times a second); `AimReticle` and
 * `CatchCard` read it.
 */
import { create } from 'zustand';
import { ofAccount } from './account';

/** The roamer the arc meets now. */
export interface AimTarget {
  readonly speciesId: string;
  readonly name: string;
  readonly level: number;
  readonly isShiny: boolean;
  readonly isAlpha: boolean;
  /** hp share 0..1 (a lead's strikes lower it) */
  readonly hp: number;
  /** the chance this orb holds it, 0..1 (core `catchOdds`) */
  readonly chance: number;
  /** what it knows: the bonus line ("From behind x2.5") */
  readonly bonus: string;
  /** above the trainer's catch cap: the orb would bounce off */
  readonly tooStrong: boolean;
}

export interface AimView {
  readonly orbId: string;
  readonly orbName: string;
  readonly orbCount: number;
  /** how many kinds of orb the bag holds (the picker's hint) */
  readonly kinds: number;
  readonly target: AimTarget | null;
  /** why nothing can be thrown now ('' = it can) */
  readonly blocked: string;
}

export interface CatchCardView {
  readonly speciesId: string;
  readonly name: string;
  readonly level: number;
  readonly isShiny: boolean;
  readonly isAlpha: boolean;
  readonly placement: 'party' | 'box' | null;
  readonly newDex: boolean;
  readonly orbName: string;
  /** when it was shown (ms, performance clock): the card leaves by itself */
  readonly at: number;
}

/** A number that floats up from a struck creature (screen px), with its hp after as a bar. */
export interface StrikePop {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly text: string;
  /** whose blow: the player's lead (`hit`), the roamer's answer (`counter`); `crit` doubles the size */
  readonly kind: 'hit' | 'counter';
  readonly crit: boolean;
  /** the struck one's hp after, 0..1 (null: no bar) */
  readonly hp: number | null;
  readonly at: number;
}

/** How long a strike's number floats (ms). */
export const POP_MS = 1400;

export interface ThrowUiState {
  readonly aim: AimView | null;
  readonly card: CatchCardView | null;
  readonly pops: readonly StrikePop[];
  setAim(a: AimView | null): void;
  setCard(c: CatchCardView | null): void;
  addPop(p: Omit<StrikePop, 'id' | 'at'>, now: number): void;
  prunePops(now: number): void;
}

let popId = 0;

export const useThrowUiStore = create<ThrowUiState>()((set) => ({
  aim: null,
  card: null,
  pops: [],
  setAim: (aim) => set({ aim }),
  setCard: (card) => set({ card }),
  addPop: (p, now) => set((st) => ({ pops: [...st.pops.filter((q) => now - q.at < POP_MS), { ...p, id: ++popId, at: now }].slice(-8) })),
  prunePops: (now) => set((st) => (st.pops.some((q) => now - q.at >= POP_MS) ? { pops: st.pops.filter((q) => now - q.at < POP_MS) } : st)),
}));

/** Whether two aim views show the same thing (the director writes only on a change). */
export function sameAim(a: AimView | null, b: AimView | null): boolean {
  if (a === null || b === null) return a === b;
  if (a.orbId !== b.orbId || a.orbCount !== b.orbCount || a.kinds !== b.kinds || a.blocked !== b.blocked || a.orbName !== b.orbName) return false;
  const x = a.target; const y = b.target;
  if (x === null || y === null) return x === y;
  return x.speciesId === y.speciesId && x.level === y.level && x.isShiny === y.isShiny && x.isAlpha === y.isAlpha && x.bonus === y.bonus
    && x.tooStrong === y.tooStrong && Math.round(x.chance * 1000) === Math.round(y.chance * 1000) && Math.round(x.hp * 100) === Math.round(y.hp * 100);
}

/** The reticle's colour band for a chance: white below a third, amber to two thirds, gold above (no green). */
export function chanceBand(chance: number): 'low' | 'mid' | 'high' {
  return chance >= 2 / 3 ? 'high' : chance >= 1 / 3 ? 'mid' : 'low';
}

/** A chance as the reticle prints it: "<1%", whole percents, "100%" only when certain. */
export function chanceText(chance: number): string {
  if (!(chance > 0)) return '0%';
  if (chance >= 1) return '100%';
  if (chance < 0.01) return '<1%';
  return `${Math.min(99, Math.round(chance * 100))}%`;
}

ofAccount(useThrowUiStore);
