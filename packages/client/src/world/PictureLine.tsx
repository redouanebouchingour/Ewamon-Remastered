/**
 * "Worth a picture" (state/pictures.ts): one line low in the middle, with the photo key. It waits for a quiet world and for every card, stays eight
 * seconds, and what it offers is never offered again.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useWorldBoot } from '../app/bootProgress';
import { useCutsceneStore } from '../cutscene/state';
import { openPhotoMode, usePhotoStore, wishFor } from '../photo/state';
import { useCardTurn } from '../state/cards';
import { useCompanionStore } from '../state/companions';
import { SETTLE_AT_FIRE_MS, propose, usePictures, watchParty } from '../state/pictures';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import { useUiStore } from '../state/ui';
import { useTouchView } from '../touch/device';
import { keyLabel } from '../app/TopBar';
import { Icon } from '../ui/Icon';
import s from './PictureLine.module.css';

export const PICTURE_LINE_MS = 8000;

export function PictureLine() {
  const account = useSessionStore((st) => st.profile?.id ?? null);
  const party = useSessionStore((st) => st.inventory?.party);
  const camping = useCompanionStore((st) => st.camping);
  const offer = usePictures((st) => st.offer);
  const busy = useUiStore((st) => st.battle !== null || st.dialogue !== null || st.evolution !== null || st.modal !== 'none' || st.prompts.length > 0 || st.trade !== null);
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null || st.credits);
  const petting = useCompanionStore((st) => st.petting);
  // the last picture still lies where this line comes
  const lies = usePhotoStore((st) => st.shot !== null);
  const { pathname } = useLocation();
  const up = useWorldBoot().ready;
  const { touch } = useTouchView();
  const key = useSettingsStore((st) => st.keybinds.photoMode[0]);

  useEffect(() => { if (party !== undefined) watchParty(account, party, Date.now()); }, [account, party]);
  useEffect(() => {
    if (!camping || account === null) return;
    const t = setTimeout(() => propose(account, 'team', useSessionStore.getState().inventory?.party ?? [], undefined, Date.now()), SETTLE_AT_FIRE_MS);
    return () => clearTimeout(t);
  }, [camping, account]);

  // at the fire only while they lie there
  const holds = offer !== null && (offer.moment !== 'team' || camping);
  const turn = useCardTurn('picture', holds && up && !busy && !filming && !petting && !lies && (pathname === '/play' || pathname === '/play/'));
  const moment = offer?.moment ?? null;
  useEffect(() => {
    if (!turn || moment === null || account === null) return;
    const st = usePictures.getState();
    if (st.offer !== null && st.offer.until < Date.now()) { st.drop(); return; }
    st.shown(account, moment);
    // the photo key takes this picture while the line is up
    wishFor(st.offer?.wish ?? null);
    const t = setTimeout(() => usePictures.getState().drop(), PICTURE_LINE_MS);
    return () => { clearTimeout(t); wishFor(null); };
  }, [turn, moment, account]);

  if (!turn || offer === null) return null;
  return (
    <div className={s.layer}>
      <button type="button" className={s.line} data-testid="picture-line" onClick={openPhotoMode}>
        <Icon name="camera" />
        <span>{offer.line}</span>
        <span className={s.act}>{!touch && <kbd>{keyLabel(key)}</kbd>} Take a picture</span>
      </button>
    </div>
  );
}
