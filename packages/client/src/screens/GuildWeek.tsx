/**
 * The guild's week on its page (SPEC §20.9.8, .design/together.md): what is being built, how far it is with its five stages, who added something, what the
 * reader may collect, and the call. Numbers are the server's (`GET /guilds/mine`); the points of the reader's own deeds come in live.
 */
import { GUILD_DAY_CAP, GUILD_KEEP_STAGE, GUILD_SHARE_MIN, GUILD_STAGES, GUILD_WORK, GUILD_WORKS, guildStage } from '@ewa/content';
import type { GuildDetail } from '@ewa/protocol';
import { useSessionStore } from '../state/session';
import { callGuild } from '../state/together';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import l from './layout.module.css';
import s from './GuildWeek.module.css';
import { payText } from './payText';
import type { IntentFetcher } from './shared';

const daysLeft = (endsAt: number, now: number): string => {
  const h = Math.max(1, Math.ceil((endsAt - now) / 3_600_000));
  return h > 48 ? `${Math.round(h / 24)} days left` : h === 1 ? 'one hour left' : `${h} hours left`;
};

export function GuildWeek({ guild, fetcher, now = Date.now() }: { readonly guild: GuildDetail; readonly fetcher: IntentFetcher; readonly now?: number }) {
  const me = useSessionStore((st) => st.profile?.id ?? '');
  const live = useSessionStore((st) => st.progression?.quests[`guild:${guild.week?.week ?? -1}`]);
  const w = guild.week;
  if (w === undefined) return null;
  const points = Math.max(w.points, live?.['all']?.count ?? 0);
  const mine = Math.max(w.hands.find((h) => h.playerId === me)?.points ?? 0, live?.['mine']?.count ?? 0);
  const work = GUILD_WORK[w.work];
  const stage = guildStage(points);
  const next = GUILD_STAGES[stage];
  const from = stage === 0 ? 0 : GUILD_STAGES[stage - 1]!.at;
  const name = new Map(guild.members.map((m) => [m.playerId, m.username]));
  const others = (guild.online ?? []).filter((o) => o.playerId !== me).length;
  const owes = w.owed.money > 0;
  return (
    <section className={s.week} aria-label="This week">
      <div className={l.rowBetween}>
        <h4 className={l.sectionTitle}>This week: {work.name}</h4>
        <span className={l.caption}>{daysLeft(w.endsAt, now)}</span>
      </div>
      <p className={s.line}>{work.line} {work.ask}</p>
      <ol className={s.stages} aria-label={`${points} points, stage ${stage} of ${GUILD_STAGES.length}`}>
        {GUILD_STAGES.map((g, i) => {
          const share = i < stage ? 1 : i > stage ? 0 : (points - from) / (g.at - from);
          return (
            <li key={g.at} className={cx(s.stage, i < stage && s.done)}>
              <progress className={s.bar} value={Math.round(share * 100)} max={100} aria-hidden />
              <span className={s.at}>{g.at.toLocaleString('en-US')}{i + 1 === GUILD_KEEP_STAGE && <span className={s.keep}> stays</span>}</span>
              <span className={l.caption}>{payText(g)}</span>
            </li>
          );
        })}
      </ol>
      <p className={s.line}>
        {next === undefined ? `${points.toLocaleString('en-US')} points. Everything is built.` : `${points} points, ${next.at - points} to go.`}{' '}
        {mine === 0
          ? 'Play as you like: every win, catch, find and raid builds it.'
          : mine < GUILD_SHARE_MIN
            ? `You added ${mine}. From ${GUILD_SHARE_MIN} on you share in the pay.`
            : `You added ${mine}. At most ${GUILD_DAY_CAP} a day count.`}
      </p>
      <div className={l.row}>
        {owes && (
          <Button variant="primary" icon="coin" busy={fetcher.busy((p) => p.intent === 'collect')} onClick={() => fetcher.submit({ intent: 'collect' })}>
            Collect {payText(w.owed)}
          </Button>
        )}
        <Button icon="guild" disabled={others === 0} onClick={callGuild} title={others === 0 ? 'Nobody else of your guild is in the world now' : undefined}>
          Call the guild here
        </Button>
        <span className={l.caption}>{others === 0 ? 'Nobody else is in the world now.' : 'They hear where you are, and can come for five minutes.'}</span>
      </div>
      {w.hands.length > 0 && (
        <p className={l.caption}>
          Built by {w.hands.slice(0, 8).map((h) => `${name.get(h.playerId) ?? 'somebody who left'} ${h.points}`).join(', ')}{w.hands.length > 8 && ` and ${w.hands.length - 8} more`}.
        </p>
      )}
      <ul className={s.built} aria-label="What stands on the meadow in Mirevale">
        {GUILD_WORKS.map((id) => {
          const stands = w.built.includes(id);
          return (
            <li key={id} className={cx(s.piece, stands && s.stands)}>
              <Icon name={stands ? 'check' : 'plus'} size="sm" /> {GUILD_WORK[id].name}
            </li>
          );
        })}
      </ul>
      <p className={l.caption}>It stands on the meadow in Mirevale, south of the road from Mire Route. You see your own guild's there.</p>
    </section>
  );
}
