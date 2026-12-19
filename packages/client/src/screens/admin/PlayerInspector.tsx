/**
 * The admin page's player inspector (SPEC §20.9.12): a player's save as the database holds it (account, money,
 * trainer level, badges, dex, party, box, bag) and where they are right now, with the actions on that player.
 */
import { useState } from 'react';
import type { RouteResponse } from '@ewa/protocol';
import { displayName, itemInfo, zoneName } from '../../data/content';
import { Button } from '../../ui/Button';
import { CreatureCard } from '../../ui/CreatureCard';
import { CreatureSprite } from '../../ui/CreatureSprite';
import { ItemGlyph } from '../../ui/ItemGlyph';
import { Pill } from '../../ui/Pill';
import { cx } from '../../ui/cx';
import l from '../layout.module.css';
import { relativeTime } from '../shared';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';
import { GrantCreatureModal, GrantItemModal, KickModal, StoryModal } from './AdminModals';

export type AdminPlayerDetail = RouteResponse<'adminPlayer'>;
type Dialog = 'creature' | 'item' | 'story' | 'kick' | null;

function Fact({ label, value }: { readonly label: string; readonly value: string | number }) {
  return (
    <div className={s.fact}>
      <span className={l.kvLabel}>{label}</span>
      <span className={s.factValue}>{value}</span>
    </div>
  );
}

export function PlayerInspector({ detail, fetcher, onBan, onClose }: { readonly detail: AdminPlayerDetail; readonly fetcher: IntentFetcher; readonly onBan: (ban: boolean) => void; readonly onClose: () => void }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const p = detail.player;
  const bag = Object.entries(detail.inventory)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => ({ info: itemInfo(id), n }))
    .sort((a, b) => a.info.name.localeCompare(b.info.name));
  const close = (): void => setDialog(null);

  return (
    <section className={cx(s.inspector)} aria-label={`Player ${p.username}`} data-testid="admin-inspector">
      <div className={s.inspectorHead}>
        <span className={l.stack}>
          <span className={s.name}>{p.username}</span>
          <span className={l.caption}>
            {p.email} · joined {relativeTime(p.createdAt)} · last seen {relativeTime(p.lastSeenAt)}
          </span>
          <span className={l.row}>
            {p.isAdmin && <Pill tone="info">admin</Pill>}
            {p.bannedAt !== null ? <Pill tone="danger">Banned{p.banReason !== null ? `: ${p.banReason}` : ''}</Pill> : null}
            {detail.online !== null ? (
              <Pill tone="info">
                Online in {zoneName(detail.online.zoneId)}
                {detail.online.battleId !== null ? ', in a battle' : ''}
              </Pill>
            ) : (
              <Pill>Offline</Pill>
            )}
          </span>
        </span>
        <Button variant="ghost" size="sm" icon="close" onClick={onClose}>
          Close
        </Button>
      </div>

      <div className={s.actions}>
        <Button size="sm" icon="party" onClick={() => setDialog('creature')}>
          Give creature
        </Button>
        <Button size="sm" icon="bag" onClick={() => setDialog('item')}>
          Give items
        </Button>
        <Button size="sm" icon="quest" onClick={() => setDialog('story')}>
          Story jump
        </Button>
        {!p.isAdmin && (
          <>
            <Button size="sm" icon="logout" disabled={detail.online === null} onClick={() => setDialog('kick')}>
              Kick
            </Button>
            <Button size="sm" variant={p.bannedAt !== null ? 'secondary' : 'danger'} icon="shield" onClick={() => onBan(p.bannedAt === null)}>
              {p.bannedAt !== null ? 'Unban' : 'Ban'}
            </Button>
          </>
        )}
      </div>

      <div className={s.facts}>
        <Fact label="Money" value={p.money.toLocaleString('en')} />
        <Fact label="Trainer level" value={p.trainerLevel} />
        <Fact label="Badges" value={detail.badges.length} />
        <Fact label="Dex caught" value={`${detail.dex.caught} / ${detail.dex.seen}`} />
        <Fact label="Shiny" value={detail.dex.shiny} />
        <Fact label="Story flags" value={detail.flags} />
        <Fact label="Saved in" value={zoneName(p.zoneId)} />
      </div>

      <div className={l.stack}>
        <h3 className={l.h3}>Party</h3>
        {detail.party.length === 0 ? (
          <p className={l.muted}>Empty party.</p>
        ) : (
          <div className={s.party}>
            {detail.party.map((c) => (
              <CreatureCard key={c.id} creature={c} variant="row" />
            ))}
          </div>
        )}
      </div>

      <div className={l.stack}>
        <h3 className={l.h3}>Box ({detail.box.length})</h3>
        {detail.box.length === 0 ? (
          <p className={l.muted}>Nothing in the box.</p>
        ) : (
          <div className={s.boxGrid}>
            {detail.box.map((c) => (
              <span key={c.id} className={cx(s.boxCell, c.isShiny && s.shiny)} title={`${displayName(c)} Lv ${c.level}`}>
                <CreatureSprite speciesId={c.speciesId} size="sm" shiny={c.isShiny} />
                <span className={s.matchName}>{displayName(c)}</span>
                <span>Lv {c.level}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={l.stack}>
        <h3 className={l.h3}>Bag ({bag.length})</h3>
        {bag.length === 0 ? (
          <p className={l.muted}>The bag is empty.</p>
        ) : (
          <div className={s.bag}>
            {bag.map(({ info, n }) => (
              <span key={info.id} className={s.bagRow}>
                <ItemGlyph id={info.id} kind={info.kind} />
                <span className={s.bagName}>{info.name}</span>
                <span className={s.qty}>{n}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      <GrantCreatureModal open={dialog === 'creature'} username={p.username} onClose={close} fetcher={fetcher} />
      <GrantItemModal open={dialog === 'item'} username={p.username} onClose={close} fetcher={fetcher} have={detail.inventory} />
      <StoryModal open={dialog === 'story'} username={p.username} onClose={close} fetcher={fetcher} online={detail.online !== null} />
      <KickModal open={dialog === 'kick'} username={p.username} onClose={close} fetcher={fetcher} />
    </section>
  );
}
