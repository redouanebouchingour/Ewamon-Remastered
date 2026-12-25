/** Whether money may go from this trainer to another (content purse.ts); open while we do not know yet: the server decides. */
import { purseOpen } from '@ewa/content';
import { useSessionStore } from './session';

export const usePurse = (): boolean => useSessionStore((st) => st.progression === null || purseOpen(st.progression.badges.length));
