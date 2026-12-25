/**
 * The guild view of a member (SPEC §20.9.8): tag, name, the guild message (GuildMessage.tsx), and the members with what
 * the viewer's role may do: the leader removes anyone, promotes (member to officer, officer to leader) and makes an
 * officer a member again; an officer removes members. The server decides (rest/routes/social.ts); the buttons follow the
 * same rules. Each asks first.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import type { GuildDetail, GuildMemberView } from '@ewa/protocol';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { Confirm } from '../ui/Confirm';
import { Pill } from '../ui/Pill';
import { Table } from '../ui/Table';
import l from './layout.module.css';
import { GuildMessage } from './GuildMessage';
import { GuildWeek } from './GuildWeek';
import { zoneName } from '../data/content';
import { goTo, useTogether } from '../state/together';
import { useClosePanel } from './shared';
import s from './GuildScreen.module.css';
import { relativeTime } from './shared';
import type { IntentFetcher } from './shared';

type Role = GuildMemberView['role'];
const ROLE: Readonly<Record<Role, string>> = { leader: 'Leader', officer: 'Officer', member: 'Member' };
const RANK: Readonly<Record<Role, number>> = { leader: 0, officer: 1, member: 2 };

export const canKick = (mine: Role, theirs: Role): boolean => theirs !== 'leader' && (mine === 'leader' || (mine === 'officer' && theirs === 'member'));

type Asked = { readonly what: 'kick' | 'promote' | 'demote'; readonly who: GuildMemberView } | { readonly what: 'leave' } | null;

export function MyGuild({ guild, fetcher }: { readonly guild: GuildDetail; readonly fetcher: IntentFetcher }) {
  const me = useSessionStore((st) => st.profile?.id ?? '');
  const closePanel = useClosePanel();
  const calling = useTogether((st) => st.call);
  const online = new Map((guild.online ?? []).map((o) => [o.playerId, o.zoneId]));
  const [asked, setAsked] = useState<Asked>(null);
  const close = (): void => setAsked(null);
  const mine = guild.members.find((m) => m.playerId === me)?.role ?? 'member';
  const rows = [...guild.members].sort((a, b) => RANK[a.role] - RANK[b.role]);
  const alone = guild.members.length <= 1;
  const mustPromote = mine === 'leader' && !alone;
  const busy = (intent: string, id?: string): boolean => fetcher.busy((p) => p.intent === intent && (id === undefined || p['playerId'] === id));

  return (
    <div className={l.stackLg}>
      <header className={s.mine}>
        <span className={s.tag}>{guild.tag}</span>
        <h3 className={s.mineName}>{guild.name}</h3>
        <span className={l.mono}>{guild.memberCount} / 50 members</span>
        <span className={s.leave}>
          <Button variant="danger" icon="logout" disabled={mustPromote} busy={busy('leave')} onClick={() => setAsked({ what: 'leave' })}>
            {alone ? 'Disband guild' : 'Leave guild'}
          </Button>
          {mustPromote && <span className={l.caption}>Make someone else the leader before you leave.</span>}
        </span>
      </header>
      <GuildWeek guild={guild} fetcher={fetcher} />
      <GuildMessage guildId={guild.id} motd={guild.motd} mayWrite={mine !== 'member'} />
      <Table<GuildMemberView>
        caption="Members"
        columns={[
          {
            key: 'name',
            header: 'Trainer',
            render: (m) => (
              <Link to={`/play/players/${m.username}`} className={s.member}>
                {m.username}
              </Link>
            ),
          },
          { key: 'role', header: 'Role', width: 180, render: (m) => <span className={s.role}><Pill>{ROLE[m.role]}</Pill>{m.playerId === me && <span className={l.caption}>You</span>}</span> },
          {
            key: 'where',
            header: 'In the world',
            width: 210,
            render: (m) =>
              calling?.fromId === m.playerId ? (
                <Button size="sm" variant="primary" onClick={() => { goTo(m.playerId, calling.zoneId); closePanel(); }}>Go to {m.username}</Button>
              ) : (
                <span className={l.caption}>{online.has(m.playerId) ? zoneName(online.get(m.playerId)) : `Joined ${relativeTime(m.joinedAt)}`}</span>
              ),
          },
          {
            key: 'actions',
            header: '',
            width: mine === 'leader' ? 360 : 250,
            align: 'end',
            render: (m) =>
              m.playerId === me ? null : (
                <span className={s.actions}>
                  {mine === 'leader' && (
                    <Button size="sm" busy={busy('promote', m.playerId)} onClick={() => setAsked({ what: 'promote', who: m })} ariaLabel={`Make ${m.username} ${m.role === 'member' ? 'an officer' : 'the leader'}`}>
                      {m.role === 'member' ? 'Make officer' : 'Make leader'}
                    </Button>
                  )}
                  {mine === 'leader' && m.role === 'officer' && (
                    <Button size="sm" variant="ghost" busy={busy('demote', m.playerId)} onClick={() => setAsked({ what: 'demote', who: m })} ariaLabel={`Make ${m.username} a member again`}>
                      Make member
                    </Button>
                  )}
                  {canKick(mine, m.role) && (
                    <Button size="sm" variant="ghost" busy={busy('kick', m.playerId)} onClick={() => setAsked({ what: 'kick', who: m })} ariaLabel={`Remove ${m.username} from the guild`}>
                      Remove
                    </Button>
                  )}
                </span>
              ),
          },
        ]}
        rows={rows}
        rowKey={(m) => m.playerId}
        empty={null}
      />
      {asked?.what === 'leave' && (
        <Confirm
          open
          danger
          title={alone ? 'Disband guild' : 'Leave guild'}
          action={alone ? 'Disband' : 'Leave'}
          onClose={close}
          onConfirm={() => fetcher.submit({ intent: 'leave', id: guild.id, name: guild.name })}
        >
          <p className={l.body}>{alone ? `You are the last member: ${guild.name} is gone for good, and the founding fee is not returned.` : `You leave ${guild.name}. You can join again while it has room.`}</p>
        </Confirm>
      )}
      {asked?.what === 'kick' && (
        <Confirm
          open
          danger
          title={`Remove ${asked.who.username}`}
          action="Remove"
          onClose={close}
          onConfirm={() => fetcher.submit({ intent: 'kick', id: guild.id, playerId: asked.who.playerId, username: asked.who.username })}
        >
          <p className={l.body}>{asked.who.username} leaves the guild at once, but can join again: guilds are open to everyone.</p>
        </Confirm>
      )}
      {asked?.what === 'demote' && (
        <Confirm
          open
          title="Back to member"
          action="Make member"
          onClose={close}
          onConfirm={() => fetcher.submit({ intent: 'demote', id: guild.id, playerId: asked.who.playerId, username: asked.who.username })}
        >
          <p className={l.body}>{asked.who.username} stays in the guild, but can no longer remove members or write the guild message.</p>
        </Confirm>
      )}
      {asked?.what === 'promote' && (
        <Confirm
          open
          title={asked.who.role === 'member' ? 'New officer' : 'New leader'}
          action={asked.who.role === 'member' ? 'Make officer' : 'Make leader'}
          onClose={close}
          onConfirm={() => fetcher.submit({ intent: 'promote', id: guild.id, playerId: asked.who.playerId, username: asked.who.username, to: asked.who.role === 'member' ? 'officer' : 'leader' })}
        >
          <p className={l.body}>
            {asked.who.role === 'member'
              ? `${asked.who.username} can remove members and write the guild message from now on. You can make them a member again later.`
              : `${asked.who.username} takes over the guild and you become an officer. Only the new leader can give it back.`}
          </p>
        </Confirm>
      )}
    </div>
  );
}
