/**
 * Reporting another trainer (`POST /social/report`): what it is about, a few words if they want, and it goes to the
 * people who run the game, with what was said a moment ago (the server adds that itself). The other trainer hears
 * nothing of it. Opened from the player card and from a trainer's public profile.
 */
import { useState } from 'react';
import { REPORT_NOTE_MAX } from '@ewa/protocol';
import type { ReportKind } from '@ewa/protocol';
import { apiFetch } from '../net/api';
import { describeError } from '../net/errors';
import { toast } from '../state/notifications';
import { Button } from '../ui/Button';
import { Select, TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import s from './ReportDialog.module.css';

const KINDS: readonly { readonly value: ReportKind; readonly label: string }[] = [
  { value: 'chat', label: 'What they say in the world' },
  { value: 'messages', label: 'What they write to me' },
  { value: 'name', label: 'A name, a motto or a nickname' },
  { value: 'cheating', label: 'Cheating' },
  { value: 'other', label: 'Something else' },
];

export function ReportDialog({ username, name, onClose }: { readonly username: string; readonly name: string; readonly onClose: () => void }) {
  const [kind, setKind] = useState<ReportKind>('chat');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (): Promise<void> => {
    setBusy(true);
    try {
      await apiFetch('socialReport', { body: { username, kind, ...(note.trim().length > 0 ? { note: note.trim() } : {}) } });
      toast('success', `Thank you. We will look at ${name}.`);
      onClose();
    } catch (e) {
      toast('warn', describeError(e));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      size="sm"
      title={`Report ${name}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" busy={busy} onClick={() => void send()}>
            Send report
          </Button>
        </>
      }
    >
      <div className={s.form} data-testid="report">
        <Select<ReportKind> label="What is it about?" value={kind} options={KINDS} onChange={setKind} />
        <TextField label="What happened? (you may leave this empty)" value={note} onChange={setNote} maxLength={REPORT_NOTE_MAX} counterFrom={150} />
        <p className={s.note}>We see what {name} said a moment ago, and the last messages between you two. {name} does not hear about this. To stop hearing from them at once, block them.</p>
      </div>
    </Modal>
  );
}
