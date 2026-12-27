/** A word to the people who run the game (`POST /feedback`): what it is about, and the player's own words. From the menu and from Settings. */
import { useId, useState } from 'react';
import { useLocation } from 'react-router';
import { FEEDBACK_MAX } from '@ewa/protocol';
import type { FeedbackKind } from '@ewa/protocol';
import { apiFetch } from '../net/api';
import { pageOf } from '../net/crashReports';
import { describeError } from '../net/errors';
import { ownBuild } from '../state/newVersion';
import { toast } from '../state/notifications';
import { useSettingsStore } from '../state/settings';
import { Button } from '../ui/Button';
import { Segmented } from '../ui/Field';
import { Modal } from '../ui/Modal';
import s from './FeedbackDialog.module.css';

const KINDS: readonly { readonly value: FeedbackKind; readonly label: string }[] = [
  { value: 'bug', label: 'Something is broken' },
  { value: 'idea', label: 'I have an idea' },
  { value: 'other', label: 'Something else' },
];

const ASK: Readonly<Record<FeedbackKind, string>> = {
  bug: 'What went wrong, and what were you doing?',
  idea: 'What would you like to see?',
  other: 'What do you want to tell us?',
};

const LEAST = 3;

export function FeedbackDialog({ onClose }: { readonly onClose: () => void }) {
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const id = useId();
  const { pathname } = useLocation();

  const send = async (): Promise<void> => {
    setBusy(true);
    try {
      await apiFetch('feedback', { body: { kind, text: text.trim(), page: pageOf(pathname), build: ownBuild(), quality: useSettingsStore.getState().graphics.quality } });
      toast('success', 'Thank you! We read everything you send us.');
      onClose();
    } catch (e) {
      toast('warn', describeError(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title="Tell us something"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" busy={busy} disabled={text.trim().length < LEAST} onClick={() => void send()}>
            Send
          </Button>
        </>
      }
    >
      <div className={s.form} data-testid="feedback">
        <Segmented<FeedbackKind> label="What is it about?" value={kind} options={KINDS} onChange={setKind} />
        <div className={s.field}>
          <label htmlFor={id} className={s.label}>
            {ASK[kind]}
          </label>
          <textarea id={id} className={s.text} rows={6} maxLength={FEEDBACK_MAX} value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <p className={s.note}>We see your trainer name, where you are in the game, and which browser you use. For trouble with another trainer, use Report on their card.</p>
      </div>
    </Modal>
  );
}
