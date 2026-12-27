/**
 * Settings, Account: the email that is not confirmed yet, a word to us, the privacy page, and deleting the account. Deleting asks for the password
 * and says first what goes and what others keep; there is no way back, so nothing here deletes on one press.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiFetch, endSession } from '../net/api';
import { describeError, statusOf } from '../net/errors';
import { toast } from '../state/notifications';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { FormError, TextField } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { FeedbackDialog } from '../world/FeedbackDialog';
import a from './AccountTab.module.css';
import { EmailNudge } from './EmailNudge';
import s from './SettingsScreen.module.css';

function DeleteAccount({ onClose }: { readonly onClose: () => void }) {
  const username = useSessionStore((st) => st.profile?.username ?? '');
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [wrong, setWrong] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const go = async (): Promise<void> => {
    setBusy(true);
    setWrong(null);
    setFailed(null);
    try {
      await apiFetch('meDelete', { body: { password } });
      endSession();
      await navigate('/login', { replace: true });   // the front page has no place for a message
      toast('info', 'Your account was deleted.');
    } catch (e) {
      setBusy(false);
      if (statusOf(e) === 403) setWrong('That is not your password.');
      else setFailed(describeError(e));
    }
  };

  return (
    <Modal
      open
      title="Delete your account"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Keep my account
          </Button>
          <Button variant="danger" busy={busy} disabled={password.length === 0} onClick={() => void go()}>
            Delete for good
          </Button>
        </>
      }
    >
      <form
        className={a.form}
        data-testid="delete-account"
        onSubmit={(e) => {
          e.preventDefault();
          if (password.length > 0 && !busy) void go();
        }}
      >
        <p>
          This deletes <strong>{username}</strong> at once, and nobody can bring it back, not even we.
        </p>
        <ul className={a.list}>
          <li>Your Ewamon, badges, items, money, messages and email address are gone.</li>
          <li>Ewamon you traded away stay with their new trainers. Where your name stood, others read “a trainer”.</li>
          <li>If you lead a guild, another member takes over.</li>
          <li>Settings and photos in this browser stay until you clear them.</li>
        </ul>
        {failed !== null && <FormError>{failed}</FormError>}
        <TextField label="Your password" type="password" autoComplete="current-password" value={password} onChange={setPassword} error={wrong} />
      </form>
    </Modal>
  );
}

export function AccountTab() {
  const [open, setOpen] = useState<'feedback' | 'delete' | null>(null);
  const close = (): void => setOpen(null);
  return (
    <div className={s.tab}>
      <EmailNudge />
      <div className={s.control}>
        <div className={s.words}>
          <p className={s.controlLabel}>Tell us something</p>
          <p className={s.line}>Something is broken, or you have an idea. We read everything.</p>
        </div>
        <Button onClick={() => setOpen('feedback')}>Write to us</Button>
      </div>
      <div className={s.control}>
        <div className={s.words}>
          <p className={s.controlLabel}>Privacy</p>
          <p className={s.line}>What we keep about you, why, and for how long.</p>
        </div>
        <Link to="/privacy" target="_blank" className={a.link}>
          Read the privacy page
        </Link>
      </div>
      <div className={s.control}>
        <div className={s.words}>
          <p className={s.controlLabel}>Delete my account</p>
          <p className={s.line}>Your trainer and everything you caught, for good.</p>
        </div>
        <Button variant="danger" onClick={() => setOpen('delete')}>
          Delete account
        </Button>
      </div>
      {open === 'feedback' && <FeedbackDialog onClose={close} />}
      {open === 'delete' && <DeleteAccount onClose={close} />}
    </div>
  );
}
