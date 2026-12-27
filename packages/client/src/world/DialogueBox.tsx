/**
 * SPEC §20.9.2 DialogueBox: bottom-centre, --t-body-lg, speaker in the display face, `Enter` / `E` advance, ≤ 3 lines
 * visible, the remaining count shown; `Escape` closes. The lines come from content (§20.4.7) — World3D writes
 * `ui.dialogue`; this component only pages through it. Paging past the last line runs `onFinish` (a beat battle or a
 * gym challenge starts then); Escape does not, except on an `obligatory` dialogue (a trainer who saw the player).
 *
 * Broadcast look (2026-10-11): a lower-third — an orange speaker strip over a black slab, the lines in the text face,
 * "n more" / "Close" with a paper key chip.
 *
 * NPC talk (2026-10-22): over any person's lines, C opens a text field; the NPC answers what the player types in
 * character from a local model (`state/npcTalk.ts`). H slaps and K kicks an ordinary person (`talk/fists.ts`), who answers that too. The whole conversation shows as a log; while it is on screen Enter / E /
 * Escape return to the scripted lines and keep it (the next line resumes it), so a beat's `onFinish` still runs only by
 * paging past them. Closing the dialogue ends the conversation: E on the person again starts a new one.
 *
 * NPC memory (2026-10-24): opening a person's dialogue fetches what they remember of the player (`openTalk`); the town's
 * standing then sits beside the speaker strip as a small carbon tag ("Mirevale · Wary").
 *
 * NPC side quests (2026-10-24): the NPC's favour, once asked, shows as a row in the slab (`NpcQuestCard`): Accept /
 * Decline on an offer, the progress and Hand in on an accepted one. The buttons say a line for the player (the talk
 * goes on), so a typed "yes" or "I did it" does the same.
 *
 * Shop haggling (2026-10-24): the shop screen's Haggle opens the keeper's dialogue in haggle mode (`haggle`): the box
 * sits bottom-left beside the shop panel, the text field is open at once, and the persona knows the stock.
 *
 * Voice talk (2026-10-24, LLM feature 10): with Settings › Audio "Speak to NPCs" on, a mic button (`MicButton`) sits
 * beside Chat; holding it or the push-to-talk key opens the field, fills it with the live words and sends them on
 * release, the way Enter sends a typed line. The NPC's spoken reply is voice/bindVoices.ts's, outside this component.
 */
import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { zone } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import type { DialogueUi } from '../state/ui';
import { STANDING_LABEL } from '@ewa/protocol';
import { acceptQuest, declineQuest, endTalk, handInQuest, hitNpc, leaveTalk, openTalk, sendText, useNpcTalkStore } from '../state/npcTalk';
import { watchNpcQuests } from '../state/npcQuests';
import type { NpcPersona } from '../talk/npcChat';
import { worldFacts } from '../talk/world';
import { NpcQuestCard } from './NpcQuestCard';
import { MicButton } from './MicButton';
import { KeyCap } from '../pad/KeyCap';
import { haggleShop } from '../state/haggle';
import { mayHit } from '../talk/fists';
import s from './DialogueBox.module.css';

export const LINES_PER_PAGE = 3;

function advance(): void {
  const ui = useUiStore.getState();
  const d = ui.dialogue;
  if (d === null) return;
  const next = d.index + LINES_PER_PAGE;
  if (next >= d.lines.length) {
    ui.setDialogue(null);
    d.onFinish?.();
  } else ui.setDialogue({ ...d, index: next });
}

const TALK_ON = import.meta.env['VITE_NPC_TALK'] !== '0';

function placeOf(zoneId: ZoneId | null): string | null {
  if (zoneId === null) return null;
  try {
    const z = zone(zoneId);
    return `${z.name} (${z.kind}, ${z.biome})`;
  } catch (_e) {
    return null;
  }
}

function personaOf(d: DialogueUi): NpcPersona {
  const [name, ...role] = d.speaker.split(',');
  const title = role.join(',').trim();
  const p: NpcPersona = { name: name!.trim(), role: title === '' ? null : title, place: placeOf(useSessionStore.getState().zoneId), lines: d.lines, ...(d.persona !== undefined ? { persona: d.persona } : { world: worldFacts(new Set(useSessionStore.getState().progression?.flags ?? [])) }) };
  return d.haggle === true ? { ...p, shop: haggleShop() } : p;
}

function typedSend(text: string): boolean {
  const d = useUiStore.getState().dialogue;
  if (d === null || d.noTalk === true || !TALK_ON || text.trim() === '' || useNpcTalkStore.getState().phase !== 'idle') return false;
  sendText(d.targetId, personaOf(d), text);
  return true;
}

function hit(kind: 'slap' | 'kick'): void {
  const d = useUiStore.getState().dialogue;
  if (d === null || d.noTalk === true || !TALK_ON || !mayHit(d.targetId)) return;
  hitNpc(d.targetId, personaOf(d), kind);
}

/** the key went to a text field (the typed chat): the dialogue's keys stay out of its way */
function inField(e: KeyboardEvent): boolean {
  return e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
}

/** a conversation is on screen for the open dialogue */
function talking(): boolean {
  const d = useUiStore.getState().dialogue;
  const t = useNpcTalkStore.getState();
  return d !== null && t.targetId === d.targetId && !t.hidden && (t.turns.length > 0 || t.phase !== 'idle' || t.error !== null);
}

export function DialogueBox() {
  const d = useUiStore((st) => st.dialogue);
  const inBattle = useUiStore((st) => st.battle !== null);
  const talk = useNpcTalkStore(useShallow((st) => st));
  const ref = useRef<HTMLDivElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const open = d !== null && !inBattle;
  const canTalk = TALK_ON && d !== null && d.noTalk !== true;

  // the conversation belongs to one dialogue: closing it, or opening another, ends the talk; a person's dialogue
  // starts one at once, so what the NPC remembers is on its way before the player speaks
  const targetId = open ? d.targetId : null;
  const talkable = canTalk && open;
  useEffect(() => {
    if (targetId !== null && talkable) openTalk(targetId);
    else if (useNpcTalkStore.getState().targetId !== targetId) endTalk();
    // a haggle opens typed: the player came to make an offer
    setTyping(talkable && useUiStore.getState().dialogue?.haggle === true);
    setDraft('');
  }, [targetId, talkable]);
  useEffect(() => () => endTalk(), []);
  // a favour turning done anywhere (a catch, a battle, a crossing) is toasted with who to go back to
  useEffect(() => watchNpcQuests(), []);
  // the log follows the newest line
  useEffect(() => {
    const el = logRef.current;
    if (el !== null) el.scrollTop = el.scrollHeight;
  }, [talk.turns, talk.partial, talk.phase, talk.hidden]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || inField(e)) return;
      if (e.code === 'KeyC' && TALK_ON && useUiStore.getState().dialogue?.noTalk !== true) {
        e.preventDefault();
        e.stopPropagation();
        setTyping(true);
        return;
      }
      if ((e.code === 'KeyH' || e.code === 'KeyK') && TALK_ON && useUiStore.getState().dialogue?.noTalk !== true) {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) hit(e.code === 'KeyH' ? 'slap' : 'kick');
        return;
      }
      if (e.repeat) return;
      if (talking() && (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space' || e.code === 'Escape')) {
        e.preventDefault();
        e.stopPropagation();
        leaveTalk();
        return;
      }
      if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        advance();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        const cur = useUiStore.getState().dialogue;
        useUiStore.getState().setDialogue(null);
        if (cur?.obligatory === true) cur.onFinish?.();
      }
    };
    // capture: the dialogue owns E / Enter / C / H / K while it is open (the world's interact key must not re-trigger)
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  if (!open || d === null) return null;
  const town = canTalk && talk.targetId === d.targetId ? talk.memory?.town : undefined;
  const head = (
    <div className={s.head}>
      <p className={s.speaker}>{d.speaker}</p>
      {town !== undefined ? (
        <span className={s.standing} data-standing={town.standing} data-testid="town-standing" title={`Your standing in ${town.name}`}>
          {`${town.name} · ${STANDING_LABEL[town.standing]}`}
        </span>
      ) : null}
    </div>
  );
  const field =
    canTalk && typing ? (
      <form
        className={s.typed}
        onSubmit={(e) => {
          e.preventDefault();
          if (typedSend(draft)) setDraft('');
        }}
      >
        <input
          className={s.input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            e.stopPropagation();
            setTyping(false);
          }}
          placeholder={`Say something to ${personaOf(d).name}…`}
          aria-label={`Type to ${d.speaker}`}
          autoFocus
          maxLength={400}
        />
        <kbd className={s.key}><KeyCap k="Enter" /></kbd>
      </form>
    ) : null;
  const fists = canTalk && mayHit(d.targetId) ? (
    <>
      <button type="button" className={s.act} onClick={() => hit('slap')} aria-label="Slap (H)">
        <span>Slap</span>
        <kbd className={s.key}><KeyCap k="H" /></kbd>
      </button>
      <button type="button" className={s.act} onClick={() => hit('kick')} aria-label="Kick (K)">
        <span>Kick</span>
        <kbd className={s.key}><KeyCap k="K" /></kbd>
      </button>
    </>
  ) : null;
  const favour = canTalk && talk.targetId === d.targetId ? (talk.quest?.quest ?? null) : null;
  const questCard =
    favour !== null ? (
      <NpcQuestCard
        quest={favour}
        busy={talk.phase !== 'idle'}
        onAccept={() => acceptQuest(d.targetId, personaOf(d))}
        onDecline={() => declineQuest(d.targetId, personaOf(d))}
        onHandIn={() => handInQuest(d.targetId, personaOf(d))}
      />
    ) : null;
  const mic = canTalk ? (
    <MicButton
      to={personaOf(d).name}
      target={{
        onStart: () => setTyping(true),
        onLive: (t) => setDraft(t),
        // a reply still on its way: the words stay in the field for Enter
        onSend: (t) => {
          if (typedSend(t)) setDraft('');
        },
      }}
    />
  ) : null;
  const chat =
    canTalk && !typing ? (
      <button type="button" className={s.act} onClick={() => setTyping(true)} aria-label="Type to chat (C)">
        <span>Chat</span>
        <kbd className={s.key}><KeyCap k="C" /></kbd>
      </button>
    ) : null;
  if (talk.targetId === d.targetId && !talk.hidden && (talk.turns.length > 0 || talk.phase !== 'idle' || talk.error !== null)) {
    const status = talk.phase === 'thinking' ? `${personaOf(d).name} is thinking…` : null;
    return (
      <div ref={ref} className={s.box} role="dialog" aria-label={`Talking with ${d.speaker}`} data-testid="dialoguebox" data-side={d.haggle === true ? 'left' : undefined}>
        {head}
        <div className={s.slab}>
          <div ref={logRef} className={s.log}>
            {talk.turns.map((t, i) =>
              t.role === 'user' ? (
                <p key={i} className={s.heard}>
                  <span className={s.you}>You</span> {t.shown ?? t.content}
                </p>
              ) : (
                <p key={i} className={s.line}>
                  {t.content}
                </p>
              ),
            )}
            {talk.partial !== '' ? (
              <p className={s.line} aria-live="polite">
                {talk.partial}
              </p>
            ) : null}
          </div>
          {status !== null ? <p className={s.status}>{status}</p> : null}
          {talk.error !== null ? <p className={s.error}>{talk.error}</p> : null}
          {questCard}
          {field}
          <div className={s.actions}>
            {fists}
            {mic}
            {chat}
            <button type="button" className={s.more} onClick={leaveTalk} aria-label="Back to the lines (Enter)">
              <span>Back</span>
              <kbd className={s.key}><KeyCap k="Enter" /></kbd>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const page = d.lines.slice(d.index, d.index + LINES_PER_PAGE);
  const left = Math.max(0, d.lines.length - d.index - LINES_PER_PAGE);
  return (
    <div ref={ref} className={s.box} role="dialog" aria-label={`${d.speaker} says`} data-testid="dialoguebox" data-side={d.haggle === true ? 'left' : undefined}>
      {head}
      <div className={s.slab}>
        {page.map((line, i) => (
          <p key={`${d.index}:${i}`} className={s.line}>
            {line}
          </p>
        ))}
        {questCard}
        {field}
        <div className={s.actions}>
          {left === 0 && d.note !== undefined && <p className={s.note}>{d.note}</p>}
          {fists}
          {mic}
          {chat}
          {left === 0 && d.finish !== undefined && (
            <button type="button" className={s.act} onClick={() => useUiStore.getState().setDialogue(null)} aria-label="Not now (Escape)">
              <span>Not now</span>
              <kbd className={s.key}><KeyCap k="Esc" /></kbd>
            </button>
          )}
          <button type="button" className={s.more} onClick={advance} aria-label={left > 0 ? `${left} more (Enter)` : `${d.finish ?? 'Close'} (Enter)`}>
            <span>{left > 0 ? `${left} more` : (d.finish ?? 'Close')}</span>
            <kbd className={s.key}><KeyCap k="Enter" /></kbd>
          </button>
        </div>
      </div>
    </div>
  );
}
