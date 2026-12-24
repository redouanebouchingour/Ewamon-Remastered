/**
 * After a defeat (SPEC §3.30): nobody in the team can stand. What is offered in place of a fight nobody can fight, what
 * the button says, and who speaks when the player opens their eyes somewhere else. The server heals and moves (`rest`).
 */
import { isFallen, restHealer, restWhere } from '@ewa/content';
import type { RestWhere, ZoneId } from '@ewa/content';
import { getWorldSession } from '../net/WorldSession';
import { isDenZone } from '../data/giantDen';
import { isDreamZone } from '../data/dreamrift';
import { partyCanBattle, useSessionStore } from '../state/session';
import { toast } from '../state/notifications';
import { noteTutorialEvent } from '../state/tutorial';
import { useUiStore } from '../state/ui';
import type { DialogueUi } from '../state/ui';
import { uiSound } from '../ui/sound';

/** The place the player would come to now; null while somebody can fight, when only the fallen are left, or in a run of its own. */
export function restOffer(): RestWhere | null {
  const { inventory, progression, zoneId } = useSessionStore.getState();
  if (inventory === null || zoneId === null || partyCanBattle(inventory) || inventory.party.every(isFallen) || isDreamZone(zoneId) || isDenZone(zoneId)) return null;
  // which camp is nearest is the server's to say: the button only needs the kind of place
  return restWhere(zoneId as ZoneId, { x: 0, z: 0 }, new Set(progression?.flags ?? []), progression?.badges ?? []);
}

export function restLabel(w: RestWhere): string {
  return w.at === 'here' ? 'Heal the team' : w.at === 'camp' ? 'Rest at camp' : `Rest in ${w.name}`;
}

/** What the button does, in one line, for a card. */
export function restLine(w: RestWhere): string {
  if (w.at === 'here') return 'The healer comes to you. It costs nothing.';
  return w.at === 'camp' ? 'You wake at the nearest camp you know, with your team on its feet. It costs nothing.' : `You wake in ${w.name} with your team on its feet. It costs nothing.`;
}

/** The healer's words over the bed: a pair a visit, in turn. */
export const WAKE_LINES: readonly (readonly [string, string])[] = [
  ['A carter brought you in. He would not take money for it.', 'Your team is up again. They have been asking after you.'],
  ['You slept like a stone. Your team was up before you, and ate the soup.', 'All of them can fight again. There is no hurry.'],
  ['Somebody found you by the road and knew whose team that was.', 'They are on their feet. So are you. That will do for one day.'],
];
let visits = 0;

/** On the way somewhere: where, until the world there stands. */
let bound: { readonly where: RestWhere; readonly until: number } | null = null;
const GIVE_UP_MS = 60_000;

/** Asks the server. The team standing again is what it answers with; the rest of the world follows from that. */
export function rest(): void {
  const where = restOffer();
  if (where === null) return;
  bound = where.at === 'town' ? { where, until: Date.now() + GIVE_UP_MS } : null;
  const off = useSessionStore.subscribe((st) => {
    if (!partyCanBattle(st.inventory)) return;
    off();
    clearTimeout(late);
    uiSound('ui_heal');
    noteTutorialEvent('healed');
    if (where.at === 'here') toast('success', 'The healer came running. Your team is back on its feet.');
    if (where.at === 'camp') toast('success', 'You wake by the fire. Your team is back on its feet.');
  });
  const late = setTimeout(() => {
    off();
    bound = null;
  }, 10_000);
  getWorldSession().send('rest', { to: 'healer' });
}

/** The world of `zoneId` stands and the player in it: whoever was brought here hears so. */
export function wake(zoneId: string): void {
  const b = bound;
  bound = null;
  if (b === null || b.where.zoneId !== zoneId || Date.now() > b.until) return;
  const healer = restHealer(b.where.zoneId);
  if (healer === null) {
    toast('success', `You wake in ${b.where.name}. Your team is back on its feet.`);
    return;
  }
  const ui = useUiStore.getState();
  if (ui.battle !== null || ui.dialogue !== null) return;
  ui.setDialogue({ speaker: healer.name, lines: WAKE_LINES[visits++ % WAKE_LINES.length]!, index: 0, targetId: healer.id });
}

/** What a trainer says to somebody who has nobody left to send out: the way back up instead of the fight. Null when the fight can be had. */
export function teamOutTalk(speaker: string, targetId: string, creature = false): DialogueUi | null {
  const where = restOffer();
  if (where === null) return null;
  return {
    speaker,
    lines: creature ? ['Nobody in your team can stand. It has seen that, and leaves you be.'] : ['Look at your team. Nobody is standing.', 'See to them first. I will be here.'],
    index: 0,
    targetId,
    noTalk: true,
    finish: restLabel(where),
    onFinish: rest,
  };
}
