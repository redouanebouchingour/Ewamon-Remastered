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
  campsOff: 'The camps are quiet today. Nobody is claiming or raiding.',
  noCampHere: "There is no travellers' camp here. Every route has one.",
  campFar: 'Walk up to the campfire first.',
  campTaken: 'Someone already holds this camp. Beat their guard to win a cut of their money.',
  haveCamp: 'You already hold a camp. Abandon it first.',
  noCamp: 'You hold no camp.',
  inRun: 'Not during a Nuzlocke or Hardcore run.',
  noParty: 'You need a creature able to fight.',
  ownCamp: 'This is your own camp.',
  campFree: 'Nobody holds this camp. Claim it instead.',
  ownerHome: 'Its owner is in the world. Their guard only fights while they are away.',
  ownerInRun: 'Its owner is on a challenge run. Their camp rests until it ends.',
  raidedToday: 'You already raided this camp today.',
  guardTooWeak: 'Its guard is far below your level. There is nothing to win here.',
  badTrophy: 'That is not a trophy you have earned.',
});
