/**
 * The guild message (SPEC §20.9.8): every member reads it; the leader and officers write it (`POST /guilds/:id/motd`).
 * Saving it empty takes it down. The editor closes once the server has it; a refusal stays under the field.
 */
import { useEffect, useState } from 'react';
import { GUILD_MOTD_MAX } from '@ewa/protocol';
import { Button } from '../ui/Button';
import { TextField } from '../ui/Field';
import l from './layout.module.css';
import s from './GuildScreen.module.css';
import { useIntent } from './shared';

export function GuildMessage({ guildId, motd, mayWrite }: { readonly guildId: string; readonly motd: string; readonly mayWrite: boolean }) {
  const [editing, setEditing] = useState(false);
  if (motd === '' && !mayWrite) return null;
  return (
    <section className={s.message} aria-label="Guild message">
      <div className={l.rowBetween}>
        <h4 className={l.sectionTitle}>Guild message</h4>
        {mayWrite && !editing && (
          <Button size="sm" onClick={() => setEditing(true)} ariaLabel={motd === '' ? 'Write a guild message' : 'Edit the guild message'}>
            {motd === '' ? 'Write' : 'Edit'}
          </Button>
        )}
      </div>
      {mayWrite && editing ? (
        <Editor guildId={guildId} motd={motd} onClose={() => setEditing(false)} />
      ) : motd === '' ? (
        <p className={l.muted}>No message yet. What should your guild know?</p>
      ) : (
        <p className={s.messageText}>{motd}</p>
      )}
    </section>
  );
}

function Editor({ guildId, motd, onClose }: { readonly guildId: string; readonly motd: string; readonly onClose: () => void }) {
  // its own fetcher, so its answer is never another button's
  const fetcher = useIntent('/play/guild');
  const [text, setText] = useState(motd);
  /** the text last sent: the refusal belongs to it and goes with the next key */
  const [sent, setSent] = useState<string | null>(null);
  const { idle, result } = fetcher;
  const saved = idle && result?.ok === true;
  useEffect(() => {
    if (saved) onClose();
  }, [saved]);
  const error = idle && result?.ok === false && sent === text ? result.error.message : null;
  const unchanged = text.trim() === motd;

  return (
    <form
      className={s.messageForm}
      onSubmit={(e) => {
        e.preventDefault();
        if (unchanged || !idle) return;
        setSent(text);
        fetcher.submit({ intent: 'motd', id: guildId, motd: text });
      }}
      onKeyDown={(e) => {
        // Escape leaves the editor, not the screen
        if (e.key !== 'Escape') return;
        e.preventDefault();
        onClose();
      }}
    >
      <TextField
        label="Guild message"
        hideLabel
        autoFocus
        autoComplete="off"
        value={text}
        onChange={setText}
        maxLength={GUILD_MOTD_MAX}
        counterFrom={0}
        error={error}
        hint={motd === '' ? 'Every member sees it here.' : 'Every member sees it here. Save it empty to take it down.'}
        placeholder="Raid on Friday, bring potions"
      />
      <div className={l.row}>
        <Button type="submit" variant="primary" busy={!idle} disabled={unchanged}>
          Save
        </Button>
        <Button variant="ghost" disabled={!idle} onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
