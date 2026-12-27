/**
 * Why a camp edit was refused, and the words for it. Apart from `camps.ts`, which knows the map: the client's error texts are part of
 * the first thing everybody downloads.
 */
export type CampRefusal =
  | 'campsOff'
  | 'noCampHere'
  | 'campFar'
  | 'campTaken'
  | 'haveCamp'
  | 'noCamp'
  | 'inRun'
  | 'noParty'
  | 'ownCamp'
  | 'campFree'
  | 'ownerHome'
  | 'ownerInRun'
  | 'raidedToday'
  | 'guardTooWeak'
  | 'badTrophy';

/** The words for each refusal (the client's error copy and the server's toasts). */
export const CAMP_REFUSAL_TEXT: Readonly<Record<CampRefusal, string>> = Object.freeze({
  campsOff: 'The camps are closed at the moment. Nobody can claim or raid one.',
  noCampHere: "There is no travellers' camp here. Every route has one.",
  campFar: 'Walk up to the campfire first.',
  campTaken: 'This camp already belongs to somebody. Beat their guard to win some of their money.',
  haveCamp: 'You already have a camp. Give it up first.',
  noCamp: "You don't have a camp.",
  inRun: "You can't do that during a Nuzlocke or Hardcore run.",
  noParty: 'You need an Ewamon that can still fight.',
  ownCamp: 'This is your own camp.',
  campFree: 'This camp is still free. You can claim it.',
  ownerHome: 'The owner is playing right now. You can only fight their guard while they are away.',
  ownerInRun: "The owner is on a Nuzlocke or Hardcore run. You can't raid their camp until it ends.",
  raidedToday: 'You already raided this camp today.',
  guardTooWeak: 'The guard is much weaker than your team, so there is nothing to win here.',
  badTrophy: "You haven't earned that trophy yet.",
});
