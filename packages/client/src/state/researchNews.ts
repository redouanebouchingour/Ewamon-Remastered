/**
 * Research levels are told at the end of a fight, not at its start: seeing a species counts at once, and a message over the first
 * turn is in the way. Held from just before a battle (the progress arrives ahead of `battleStart`) until its result shows them.
 */
import { create } from 'zustand';
import { ofAccount, onForget } from './account';
import { speciesName } from '../data/content';
import { toast } from './notifications';
import { useUiStore } from './ui';

export interface ResearchUp {
  readonly speciesId: string;
  readonly level: number;
}

/** What arrives this shortly before a battle belongs to it. */
export const RESEARCH_WAIT_MS = 1500;

export const useResearchNews = create<{ readonly held: readonly ResearchUp[] }>()(() => ({ held: [] }));

export const researchLine = (u: ResearchUp): string => `${speciesName(u.speciesId)}: research level ${u.level}${u.level >= 5 ? ', fully researched' : ''}`;

/** Outside a battle: said now, whatever is still held. */
function tell(): void {
  if (useUiStore.getState().battle !== null) return;
  const { held } = useResearchNews.getState();
  useResearchNews.setState({ held: [] });
  for (const u of held) toast('success', `${researchLine(u)}.`);
}

let timer: ReturnType<typeof setTimeout> | null = null;

export function noteResearch(ups: readonly ResearchUp[]): void {
  if (ups.length === 0) return;
  // one line a species, at the level it reached
  const next = new Map([...useResearchNews.getState().held, ...ups].map((u) => [u.speciesId, u] as const));
  useResearchNews.setState({ held: [...next.values()] });
  if (timer !== null) clearTimeout(timer);
  timer = setTimeout(tell, RESEARCH_WAIT_MS);
}

// a fight without a result card (a raid's summary, a lost connection): said when it is over
useUiStore.subscribe(
  (st) => st.battle === null,
  (over) => {
    if (over) tell();
  },
);

/** The result has them on it. */
export function researchShown(): void {
  if (useResearchNews.getState().held.length > 0) useResearchNews.setState({ held: [] });
}

onForget(() => { if (timer !== null) clearTimeout(timer); });
ofAccount(useResearchNews);
