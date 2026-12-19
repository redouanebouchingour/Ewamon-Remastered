/**
 * The admin page's action dialogs (SPEC §20.9.12): grant a creature, grant items, put the player at a story point,
 * kick. Each names the player and what will change before the admin confirms; every one is written to the audit log.
 */
import { useMemo, useState } from 'react';
import { STORY_LEGS } from '@ewa/protocol';
import type { StoryLeg } from '@ewa/protocol';
import { ALL_ITEMS, SPECIES_BY_DEX, itemInfo, move as moveDef, species as speciesDef } from '../../data/content';
import { Button } from '../../ui/Button';
import { Select, TextField } from '../../ui/Field';
import { ItemGlyph } from '../../ui/ItemGlyph';
import { CreatureSprite } from '../../ui/CreatureSprite';
import { Modal } from '../../ui/Modal';
import { Toggle } from '../../ui/Toggle';
import { TypeBadge } from '../../ui/TypeBadge';
import l from '../layout.module.css';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';

const MAX_MATCHES = 40;

/** What each story point holds (the progression walk's end states). */
export const STORY_POINTS: Readonly<Record<StoryLeg, string>> = {
  act1: 'Act I done: 3 badges, standing on Tide Route',
  act2: 'Act II done: 7 badges, standing on Siege Route',
  act3a: 'Champion beaten: 8 badges, the title, in Solenne',
  act3b: 'Act III legendaries caught: at the Rift',
  act3c: 'Everything: every beat, static and league row',
};

interface DialogProps {
  readonly open: boolean;
  readonly username: string;
  readonly onClose: () => void;
  readonly fetcher: IntentFetcher;
}

export function GrantCreatureModal({ open, username, onClose, fetcher }: DialogProps) {
  const [query, setQuery] = useState('');
  const [speciesId, setSpeciesId] = useState<string | null>(null);
  const [level, setLevel] = useState('5');
  const [shiny, setShiny] = useState(false);
  const [toBox, setToBox] = useState(false);
  const [moves, setMoves] = useState<readonly string[]>(['', '', '', '']);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q.length === 0 ? SPECIES_BY_DEX : SPECIES_BY_DEX.filter((sp) => sp.name.toLowerCase().includes(q) || sp.id.includes(q) || String(sp.dexNumber) === q);
    return list.slice(0, MAX_MATCHES);
  }, [query]);
  const sp = speciesId === null ? undefined : speciesDef(speciesId);
  const lv = Number(level);
  const levelOk = Number.isInteger(lv) && lv >= 1 && lv <= 100;
  const learnable = useMemo(() => [...new Set((sp?.learnableMoves ?? []).map((e) => e.move))], [sp]);
  const chosenMoves = moves.filter((m) => m.length > 0);

  const reset = (): void => {
    setQuery('');
    setSpeciesId(null);
    setLevel('5');
    setShiny(false);
    setToBox(false);
    setMoves(['', '', '', '']);
  };
  const close = (): void => {
    reset();
    onClose();
  };
  const submit = (): void => {
    if (sp === undefined || !levelOk) return;
    fetcher.submit({ intent: 'grantCreature', username, speciesId: sp.id, level: lv, shiny, toBox, moves: chosenMoves });
    close();
  };

  return (
    <Modal
      open={open}
      size="md"
      title={`Give ${username} a creature`}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" disabled={sp === undefined || !levelOk} busy={fetcher.busy((p) => p.intent === 'grantCreature')} onClick={submit}>
            {sp === undefined ? 'Pick a species' : `Give ${sp.name} Lv ${levelOk ? lv : '?'}`}
          </Button>
        </>
      }
    >
      <div className={s.picker}>
        <TextField label="Species" icon="search" type="search" placeholder="Name or dex number" value={query} onChange={setQuery} maxLength={30} autoFocus />
        <div className={s.matches} role="group" aria-label="Species matches">
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              className={s.match}
              aria-pressed={m.id === speciesId}
              onClick={() => {
                setSpeciesId(m.id);
                setMoves(['', '', '', '']);
              }}
            >
              <CreatureSprite speciesId={m.id} size="sm" shiny={shiny} />
              <span className={s.matchName}>{m.name}</span>
            </button>
          ))}
        </div>
      </div>
      {sp !== undefined && (
        <div className={l.row}>
          <CreatureSprite speciesId={sp.id} size="md" shiny={shiny} />
          <span className={l.stack}>
            <span className={s.name}>{sp.name}</span>
            <span className={l.row}>
              {sp.types.map((t) => (
                <TypeBadge key={t} type={t} size="sm" />
              ))}
            </span>
          </span>
        </div>
      )}
      <div className={s.formGrid}>
        <TextField label="Level" type="number" inputMode="numeric" min={1} max={100} value={level} onChange={setLevel} error={levelOk ? null : '1 to 100'} />
        <span />
        <Toggle label="Shiny" checked={shiny} onChange={setShiny} />
        <Toggle label="Straight to the box" description="Otherwise the first free party slot" checked={toBox} onChange={setToBox} />
      </div>
      {sp !== undefined && (
        <div className={s.formGrid}>
          {moves.map((m, i) => (
            <Select
              key={i}
              label={`Move ${i + 1}`}
              value={m}
              options={[{ value: '', label: i === 0 ? 'Moves it knows at that level' : 'None' }, ...learnable.map((id) => ({ value: id, label: moveDef(id) === undefined ? id : `${id} (${moveDef(id)!.type})` }))]}
              onChange={(v) => setMoves(moves.map((old, j) => (j === i ? v : old)))}
            />
          ))}
        </div>
      )}
    </Modal>
  );
}

export function GrantItemModal({ open, username, onClose, fetcher, have }: DialogProps & { readonly have: Readonly<Record<string, number>> }) {
  const [query, setQuery] = useState('');
  const [itemId, setItemId] = useState<string | null>(null);
  const [qty, setQty] = useState('1');
  const [set, setSet] = useState(false);
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q.length === 0 ? ALL_ITEMS : ALL_ITEMS.filter((i) => i.name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q));
    return list.slice(0, MAX_MATCHES);
  }, [query]);
  const n = Number(qty);
  const qtyOk = Number.isInteger(n) && n >= (set ? 0 : 1) && n <= 999;
  const info = itemId === null ? null : itemInfo(itemId);
  const held = itemId === null ? 0 : (have[itemId] ?? 0);
  const after = !qtyOk ? null : set ? n : Math.min(999, held + n);

  const close = (): void => {
    setQuery('');
    setItemId(null);
    setQty('1');
    setSet(false);
    onClose();
  };
  const submit = (): void => {
    if (itemId === null || !qtyOk) return;
    fetcher.submit({ intent: 'grantItem', username, itemId, qty: n, set });
    close();
  };

  return (
    <Modal
      open={open}
      size="md"
      title={`Give ${username} items`}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button variant="primary" disabled={itemId === null || !qtyOk} busy={fetcher.busy((p) => p.intent === 'grantItem')} onClick={submit}>
            {info === null ? 'Pick an item' : set ? `Set ${info.name} to ${qtyOk ? n : '?'}` : `Give ${qtyOk ? n : '?'} x ${info.name}`}
          </Button>
        </>
      }
    >
      <div className={s.picker}>
        <TextField label="Item" icon="search" type="search" placeholder="Name or id" value={query} onChange={setQuery} maxLength={40} autoFocus />
        <div className={s.matches} role="group" aria-label="Item matches">
          {matches.map((i) => (
            <button key={i.id} type="button" className={s.match} aria-pressed={i.id === itemId} onClick={() => setItemId(i.id)}>
              <ItemGlyph id={i.id} kind={i.kind} />
              <span className={s.matchName}>{i.name}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={s.formGrid}>
        <TextField label="Quantity" type="number" inputMode="numeric" min={set ? 0 : 1} max={999} value={qty} onChange={setQty} error={qtyOk ? null : set ? '0 to 999' : '1 to 999'} />
        <Toggle label="Set exact count" description="Otherwise adds to the bag" checked={set} onChange={setSet} />
      </div>
      {info !== null && after !== null && (
        <p className={l.muted}>
          {username} holds {held} now, {after} after (the bag holds at most 999).
        </p>
      )}
    </Modal>
  );
}

export function StoryModal({ open, username, onClose, fetcher, online }: DialogProps & { readonly online: boolean }) {
  const [leg, setLeg] = useState<StoryLeg>('act1');
  const submit = (): void => {
    fetcher.submit({ intent: 'story', username, leg });
    onClose();
  };
  return (
    <Modal
      open={open}
      size="sm"
      title={`Story jump for ${username}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" disabled={online} busy={fetcher.busy((p) => p.intent === 'story')} onClick={submit}>
            Replace progression
          </Button>
        </>
      }
    >
      <Select label="Story point" value={leg} options={STORY_LEGS.map((k) => ({ value: k, label: `${k}: ${STORY_POINTS[k]}` }))} onChange={setLeg} />
      <p className={s.warning}>
        This replaces {username}&apos;s party, box, bag, money, badges, story flags, dex, quests, battle pass and position. It cannot be undone. The login, look and history stay.
      </p>
      {online && <p className={l.warnText}>{username} is online. Kick them first: a live session saves over the jump.</p>}
    </Modal>
  );
}

export function KickModal({ open, username, onClose, fetcher }: DialogProps) {
  const [reason, setReason] = useState('');
  const close = (): void => {
    setReason('');
    onClose();
  };
  return (
    <Modal
      open={open}
      size="sm"
      title={`Kick ${username}?`}
      onClose={close}
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="danger"
            busy={fetcher.busy((p) => p.intent === 'kick')}
            onClick={() => {
              fetcher.submit({ intent: 'kick', username, reason: reason.trim() });
              close();
            }}
          >
            Kick
          </Button>
        </>
      }
    >
      <p className={l.muted}>Drops them from the world now. No ban: they can join again.</p>
      <TextField label="Reason (optional, they see it)" value={reason} onChange={setReason} maxLength={200} counterFrom={160} autoFocus />
    </Modal>
  );
}
