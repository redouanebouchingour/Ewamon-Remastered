/**
 * Playing together (SPEC §20.9.16, .design/together.md): the guild's week as the room last sent it, somebody who waves at the player, a guild mate who
 * calls, and the one way out of the interface into the world for a wave.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import { GUILD_WORK, guildStageText } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { ServerMessage } from '@ewa/protocol';
import { getWorldSession } from '../net/WorldSession';
import { itemInfo } from '../data/content';
import { toast } from './notifications';

export type GuildWorkState = Extract<ServerMessage, { type: 'guildWork' }>;
export interface Waver { readonly id: string; readonly name: string; readonly until: number }
export interface GuildCall { readonly fromId: string; readonly from: string; readonly zoneId: ZoneId; readonly raid: string | null; readonly until: number }

/** An answer reaches them this long (the server counts `WAVE.answerMs`, 30 s). */
export const ANSWER_MS = 28_000;

export const useTogether = create<{ readonly work: GuildWorkState | null; readonly waver: Waver | null; readonly call: GuildCall | null }>()(() => ({ work: null, waver: null, call: null }));

type TogetherMessage = Extract<ServerMessage, { type: 'guildWork' | 'guildLeft' | 'waved' | 'guildCall' }>;

export function heardTogether(m: TogetherMessage, now = Date.now()): void {
  if (m.type === 'guildWork') {
    useTogether.setState({ work: m });
    if (m.up) toast('success', guildStageText(m.stage, GUILD_WORK[m.work]));
    return;
  }
  if (m.type === 'guildLeft') {
    useTogether.setState({ work: null, call: null });
    return;
  }
  if (m.type === 'guildCall') {
    useTogether.setState({ call: { fromId: m.fromId, from: m.from, zoneId: m.zoneId, raid: m.raid, until: m.until } });
    return;
  }
  if (!m.back) {
    useTogether.setState({ waver: { id: m.fromId, name: m.from, until: now + ANSWER_MS } });
    return;
  }
  if (useTogether.getState().waver?.id === m.fromId) useTogether.setState({ waver: null });
  if (m.gift !== null) toast('success', `You and ${m.from} have met. There is a ${itemInfo(m.gift).name} in your bag, and one in theirs.`);
}

let waveAt: ((playerId: string) => void) | null = null;
/** The world registers how the player's own trainer waves; without one (no renderer) the message goes out alone. */
export function setWaveAction(a: ((playerId: string) => void) | null): void {
  waveAt = a;
}
export function wave(playerId: string): void {
  if (useTogether.getState().waver?.id === playerId) useTogether.setState({ waver: null });
  if (waveAt !== null) waveAt(playerId);
  else getWorldSession().send('interact', { targetId: playerId, kind: 'wave' });
}

/** One press to a friend, or to the guild mate who calls (the server decides and says why not). */
export function goTo(playerId: string, zoneId: ZoneId): void {
  if (useTogether.getState().call?.fromId === playerId) useTogether.setState({ call: null });
  getWorldSession().send('fastTravel', { zoneId, beside: playerId });
}

export const callGuild = (): void => getWorldSession().send('interact', { targetId: 'guild', kind: 'call' });

ofAccount(useTogether);
