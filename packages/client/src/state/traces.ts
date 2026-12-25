/**
 * The fires and flowers of the zone the player is in, as the room last sent them (`traces`). Kept here because the room sends them the moment a player
 * joins, often before the 3D world is there to listen: `scene/TraceViews.ts` draws what it finds.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { ServerMessage } from '@ewa/protocol';

export type Traces = Extract<ServerMessage, { type: 'traces' }>;

export const useTraceStore = create<{ readonly traces: Traces | null }>()(() => ({ traces: null }));

ofAccount(useTraceStore);
