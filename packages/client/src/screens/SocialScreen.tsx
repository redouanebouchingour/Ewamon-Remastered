/**
 * `/play/social` (SPEC §20.9.7). Tabs Friends · Messages · Requests (n) · Nearby under the title, their list left (320 px).
 * Friends show online state and unread DM counts, each row with Message · Challenge · Trade (the latter two only when
 * that player is in this zone: `room.state.players.has(id)` read through useRoomState) and Remove, which asks first. Right: the DM thread (`/play/social/:username`,
 * the nested route) or a prompt. Talking to other players: a Messages tab lists every conversation, friends or not
 * (GET /conversations), and a nearby trainer's Talk opens the same player card E opens beside them. `GET /friends` 404 (server part 2) → a "not live yet" state; Nearby still works
 * from the replicated room state.
 */
import { useEffect, useState } from 'react';
import { Link, Outlet, useLoaderData, useParams, useSearchParams } from 'react-router';
import type { ConversationView, FriendView } from '@ewa/protocol';
import type { friendsLoader } from '../app/loaders';
import { zoneName } from '../data/content';
import { apiFetch } from '../net/api';
import { getWorldSession } from '../net/WorldSession';
import { useRoomState } from '../net/useRoomState';
import { useNotificationsStore } from '../state/notifications';
import { toast } from '../state/notifications';
import { useUiStore } from '../state/ui';
import { keyWord } from '../pad/glyphs';
import { Button } from '../ui/Button';
import { Confirm } from '../ui/Confirm';
import { EmptyState } from '../ui/EmptyState';
import { TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { Pill } from '../ui/Pill';
import { Tabs } from '../ui/Tabs';
import { cx } from '../ui/cx';
import { goTo } from '../state/together';
import l from './layout.module.css';
import s from './SocialScreen.module.css';
import { relativeTime, useClosePanel, useIntent } from './shared';
import { Unavailable } from './Unavailable';

type Tab = 'friends' | 'messages' | 'requests' | 'nearby';

/** Every conversation, friends or not, newest first; read again when a DM arrives (the unread counts change). */
function useConversations(on: boolean, unreadKey: string): { readonly rows: readonly ConversationView[] | null; readonly failed: boolean } {
  const [rows, setRows] = useState<readonly ConversationView[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!on) return;
    let live = true;
    apiFetch('conversations')
      .then((r) => {
        if (!live) return;
        setRows(r.conversations);
        setFailed(false);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [on, unreadKey]);
  return { rows, failed };
}

function ConversationRow({ c, unread, active }: { readonly c: ConversationView; readonly unread: number; readonly active: boolean }) {
  return (
    <li className={cx(s.friend, active && s.friendActive)}>
      <Link to={`/play/social/${c.username}`} className={s.convLink}>
        <span className={s.friendTop}>
          <span className={s.friendName}>{c.username}</span>
          {c.friend && <Pill tone="info">Friend</Pill>}
          {unread > 0 && <Pill tone="accent">{unread}</Pill>}
          <span className={s.convTime}>{relativeTime(c.lastAt)}</span>
        </span>
        <span className={s.convText}>
          {c.fromMe ? 'You: ' : ''}
          {c.lastText}
        </span>
      </Link>
    </li>
  );
}

function useNearby(): readonly { readonly id: string; readonly name: string; readonly inBattle: boolean }[] {
  const rows = useRoomState((state, me) => {
    const out: string[] = [];
    state.players.forEach((p) => {
      if (p.id !== me) out.push(`${p.name}\u0000${p.id}\u0000${p.inBattle ? 1 : 0}`);
    });
    return out.sort();
  }, [] as readonly string[]);
  return rows.map((r) => {
    const [name = '', id = '', b = '0'] = r.split('\u0000');
    return { id, name, inBattle: b === '1' };
  });
}

function sendWorld(kind: 'challenge' | 'tradeRequest', targetId: string, name: string): void {
  try {
    getWorldSession().send(kind, { targetId });
    toast('info', kind === 'challenge' ? `Challenge sent to ${name}.` : `Trade request sent to ${name}.`);
  } catch (e) {
    toast('danger', e instanceof Error ? e.message : 'That did not get through. Try again.');
  }
}

function FriendRow({ f, here, unread, active, onRemove, onGo }: { readonly f: FriendView; readonly here: boolean; readonly unread: number; readonly active: boolean; readonly onRemove: () => void; readonly onGo: () => void }) {
  return (
    <li className={cx(s.friend, active && s.friendActive)}>
      <div className={s.friendTop}>
        <span className={cx(s.presence, f.online && s.online)} aria-label={f.online ? 'Online' : 'Offline'} />
        <span className={s.friendName}>{f.username}</span>
        {unread > 0 && <Pill tone="accent">{unread}</Pill>}
        <button type="button" className={s.remove} onClick={onRemove} aria-label={`Remove ${f.username} from your friends`} title="Remove friend">
          <Icon name="close" size="sm" />
        </button>
      </div>
      <p className={s.friendMeta}>
        {f.online ? (f.inBattle ? 'In a battle' : zoneName(f.zoneId)) : `Last seen ${relativeTime(f.lastSeenAt)}`}
      </p>
      <div className={s.friendActions}>
        <Link to={`/play/social/${f.username}`} className={s.msgLink}>
          <Icon name="social" size="sm" /> Message
        </Link>
        {f.online && f.zoneId !== null && !here && (
          <Button size="sm" variant="primary" icon="map" onClick={() => { goTo(f.id, f.zoneId!); onGo(); }}>
            Go to {f.username}
          </Button>
        )}
        <Button size="sm" variant="ghost" icon="sword" disabled={!here || f.inBattle} onClick={() => sendWorld('challenge', f.id, f.username)} title={here ? undefined : 'Only in the same zone'}>
          Challenge
        </Button>
        <Button size="sm" variant="ghost" icon="trade" disabled={!here} onClick={() => sendWorld('tradeRequest', f.id, f.username)} title={here ? undefined : 'Only in the same zone'}>
          Trade
        </Button>
      </div>
    </li>
  );
}

export function SocialScreen() {
  const close = useClosePanel();
  const data = useLoaderData<typeof friendsLoader>();
  const { username: openThread } = useParams();
  const [params, setParams] = useSearchParams();
  const unread = useNotificationsStore((st) => st.unreadDm);
  const nearby = useNearby();
  const hereIds = useRoomState((state) => [...state.players.keys()].sort(), [] as readonly string[]);
  const fetcher = useIntent('/play/social');
  const [addName, setAddName] = useState('');
  const [removing, setRemoving] = useState<string | null>(null);
  const tab = (params.get('tab') ?? 'friends') as Tab;
  const unreadTotal = Object.values(unread).reduce((a, b) => a + b, 0);
  const convs = useConversations(tab === 'messages', `${openThread ?? ''}:${unreadTotal}`);

  // after every action React Router revalidates this loader, so the lists are always the server's
  const lists = data.available ? data.data : null;
  const incoming = lists?.incoming ?? [];

  return (
    <Panel
      title="Friends"
      eyebrow="Trainers"
      onClose={close}
      bodyClassName={s.panelBody}
      toolbar={
        <Tabs<Tab>
          label="Friends"
          tabs={[
            { key: 'friends', label: 'Friends', count: lists?.friends.length },
            { key: 'messages', label: 'Messages', count: unreadTotal > 0 ? unreadTotal : undefined },
            { key: 'requests', label: 'Requests', count: incoming.length },
            { key: 'nearby', label: 'Nearby', count: nearby.length },
          ]}
          value={tab}
          onChange={(k) => setParams({ tab: k }, { replace: true })}
        />
      }
    >
      <div className={l.splitNarrow}>
        <div className={s.left}>
          {tab === 'messages' ? (
            convs.failed ? (
              <EmptyState icon="social" title="Could not load your messages" hint="Check the connection and open the tab again." />
            ) : convs.rows === null ? (
              <EmptyState icon="social" title="Loading messages" hint="One moment." />
            ) : convs.rows.length === 0 ? (
              <EmptyState icon="social" title="No messages yet" hint={`Walk up to a trainer and press ${keyWord('interact')} to say hello, or message a friend.`} />
            ) : (
              <ul className={s.list}>
                {convs.rows.map((c) => (
                  <ConversationRow key={c.username} c={c} unread={unread[c.username] ?? 0} active={openThread === c.username} />
                ))}
              </ul>
            )
          ) : tab === 'nearby' ? (
            nearby.length === 0 ? (
              <EmptyState icon="party" title="Nobody nearby" hint="Other trainers in your part of the zone appear here." />
            ) : (
              <ul className={s.list}>
                {nearby.map((p) => (
                  <li key={p.id} className={s.friend}>
                    <div className={s.friendTop}>
                      <span className={cx(s.presence, s.online)} />
                      <span className={s.friendName}>{p.name}</span>
                      {p.inBattle && <Pill tone="warn">In battle</Pill>}
                    </div>
                    <div className={s.friendActions}>
                      <Button size="sm" variant="ghost" icon="user" onClick={() => useUiStore.getState().openModal('player', { id: p.id, name: p.name })}>
                        Talk
                      </Button>
                      <Button size="sm" variant="ghost" icon="sword" disabled={p.inBattle} onClick={() => sendWorld('challenge', p.id, p.name)}>
                        Challenge
                      </Button>
                      <Button size="sm" variant="ghost" icon="trade" onClick={() => sendWorld('tradeRequest', p.id, p.name)}>
                        Trade
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )
          ) : !data.available ? (
            <Unavailable icon="social" feature="Friends" hint="You can still meet people: the Nearby tab shows who is in your zone." />
          ) : tab === 'friends' ? (
            <>
              <form
                className={s.addRow}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (addName.trim().length < 3) return;
                  fetcher.submit({ intent: 'friendRequest', username: addName.trim() });
                  setAddName('');
                }}
              >
                <TextField label="Add a friend" hideLabel placeholder="Add someone by username" value={addName} onChange={setAddName} maxLength={20} autoFocus={lists?.friends.length === 0} className={l.grow} />
                <Button type="submit" icon="plus" busy={fetcher.busy((p) => p.intent === 'friendRequest')} disabled={addName.trim().length < 3}>
                  Add
                </Button>
              </form>
              {lists!.friends.length === 0 ? (
                <EmptyState icon="party" title="No friends yet" hint={`Add someone by username above, or walk up to a trainer, press ${keyWord('interact')} and wave.`} />
              ) : (
                <ul className={s.list}>
                  {lists!.friends.map((f) => (
                    <FriendRow key={f.id} f={f} here={hereIds.includes(f.id)} unread={unread[f.username] ?? 0} active={openThread === f.username} onRemove={() => setRemoving(f.username)} onGo={close} />
                  ))}
                </ul>
              )}
              {(lists!.met ?? []).length > 0 && (
                <section className={l.section} aria-label="People you met">
                  <h4 className={l.sectionTitle}>People you met</h4>
                  <ul className={s.list}>
                    {lists!.met!.map((m) => (
                      <li key={m.id} className={s.friend}>
                        <div className={s.friendTop}>
                          <span className={s.friendName}>{m.username}</span>
                        </div>
                        <p className={s.friendMeta}>You waved at each other in {zoneName(m.zoneId)}, {relativeTime(m.at)}</p>
                        <div className={s.friendActions}>
                          <Button size="sm" variant="ghost" icon="plus" disabled={(lists?.outgoing ?? []).some((o) => o.id === m.id)} busy={fetcher.busy((p) => p.intent === 'friendRequest' && p['username'] === m.username)} onClick={() => fetcher.submit({ intent: 'friendRequest', username: m.username })}>
                            {(lists?.outgoing ?? []).some((o) => o.id === m.id) ? 'Asked' : 'Ask to be friends'}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          ) : incoming.length === 0 && (lists?.outgoing.length ?? 0) === 0 ? (
            <EmptyState icon="social" title="No requests" hint="Friend requests you send or receive wait here." />
          ) : (
            <ul className={s.list}>
              {incoming.map((f) => (
                <li key={f.id} className={s.friend}>
                  <div className={s.friendTop}>
                    <span className={s.friendName}>{f.username}</span>
                    <span className={l.caption}>wants to be friends</span>
                  </div>
                  <div className={s.friendActions}>
                    <Button size="sm" variant="primary" onClick={() => fetcher.submit({ intent: 'friendAccept', username: f.username })}>
                      Accept
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => fetcher.submit({ intent: 'friendDecline', username: f.username })}>
                      Decline
                    </Button>
                  </div>
                </li>
              ))}
              {lists?.outgoing.map((f) => (
                <li key={f.id} className={s.friend}>
                  <div className={s.friendTop}>
                    <span className={s.friendName}>{f.username}</span>
                    <Pill>Pending</Pill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={s.right}>
          {openThread !== undefined ? <Outlet /> : <EmptyState icon="social" title="Pick a conversation" hint="Choose a friend or a conversation to read and send messages." />}
        </div>
      </div>
      {removing !== null && (
        <Confirm open danger title="Remove friend" action="Remove" onClose={() => setRemoving(null)} onConfirm={() => fetcher.submit({ intent: 'friendRemove', username: removing })}>
          <p className={l.body}>{removing} is no longer your friend, and you are no longer theirs. Your messages stay.</p>
        </Confirm>
      )}
    </Panel>
  );
}
