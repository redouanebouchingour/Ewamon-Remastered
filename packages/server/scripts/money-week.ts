/**
 * What money is worth after a week: every source and every thing to buy, for three trainers, day by day.
 *
 *   pnpm --filter @ewa/server sim:money [--days 7] [--markdown]
 *
 * The amounts are the game's own (content, live-ops, game/dreamrift.ts), so the table moves with them. The trainers are
 * guesses, written down here: where they stand in the story each day, and how much of the day's work they do.
 *
 * - `evening`: an hour or so a day; two badges on the first day, the title on the seventh. Raids when one is near, a
 *   dream on two days, half the day's jobs.
 * - `champion`: has the title before the week begins and does everything there is, every day: every raid, the dream and
 *   the den cleared, every rematch, five tower floors, every dive and dig.
 * - `script`: the same, and whatever villagers can be asked for is asked for all day; what their limits are worth is the
 *   difference to the champion (without them it was 60,000 a day).
 *
 * Items count at what a shop pays. Nothing is spent in the first table; the second says what the week's money buys.
 */
import { ACHIEVEMENTS, BATTLE_PASS, BOUNTY_CLAIMS_PER_DAY, CONSUMABLES, DIG_LOOT, DIG_SPOTS, DIVE_LOOT, DIVE_SPOTS, GAME_BOUNTY_MAX, HELP_GIFT, ITEMS, LEAGUE, LEAGUE_REMATCH_COOLDOWN_DAYS, ORBS, QUESTS, RAID_HOTSPOTS, TOWER_REWARDS, ZONES, interiorTrainers, leagueRematchPay, raidMoney, stallPrice, zone } from '@ewa/content';
import type { BadgeId, TrainerDef, ZoneId } from '@ewa/content';
import { NPC_GIFT_MONEY_PER_DAY, NPC_QUESTS_PER_DAY } from '@ewa/protocol';
import { depthsOf, dreamRewardFor } from '../src/game/dreamrift';
import { DAILY_MISSIONS, DAILY_PICKS, WEEKLY_GOALS, streakReward } from '../src/liveops/missions';

const args = process.argv.slice(2);
const DAYS = Number(args[args.indexOf('--days') + 1]) || 7;
const SELL = new Map<string, number>([...CONSUMABLES, ...ORBS].map((i) => [i.id, i.sellPrice]));
const worth = (items: Readonly<Record<string, number>>): number => Object.entries(items).reduce((n, [id, q]) => n + (SELL.get(id) ?? 0) * q, 0);
const pay = (r: { readonly money: number; readonly items: Readonly<Record<string, number>> }): number => r.money + worth(r.items);
const mean = (loot: readonly { readonly item: string; readonly qty: number; readonly weight: number }[]): number =>
  loot.reduce((n, l) => n + (SELL.get(l.item) ?? 0) * l.qty * l.weight, 0) / loot.reduce((n, l) => n + l.weight, 0);
const BADGES: readonly BadgeId[] = LEAGUE.filter((l) => l.badge !== null).sort((a, b) => a.order - b.order).map((l) => l.badge!);
const openTo = (badges: number, id: ZoneId): boolean => { const g = zone(id).gate; return g === null || BADGES.indexOf(g) < badges; };
const trainers = (badges: number): readonly TrainerDef[] => ZONES.filter((z) => openTo(badges, z.id)).flatMap((z) => [...z.trainers, ...interiorTrainers(z.id)]);
const spots = (all: Readonly<Partial<Record<ZoneId, readonly unknown[]>>>, badges: number): number => Object.entries(all).reduce((n, [z, l]) => n + (openTo(badges, z as ZoneId) ? l!.length : 0), 0);

interface Who {
  readonly name: string;
  /** badges at the end of day 1.. (the last value goes on), 9 = the title */
  readonly badges: readonly number[];
  readonly raids: number;
  readonly dreamDays: number;
  readonly dreamDepth: number;
  readonly den: boolean;
  readonly jobs: number;
  readonly rematches: number;
  readonly towerFloors: number;
  readonly digs: number;
  readonly favours: number;
  readonly asksAllDay: boolean;
}
const PEOPLE: readonly Who[] = [
  { name: 'evening', badges: [2, 3, 4, 5, 6, 8, 9], raids: 0.35, dreamDays: 2, dreamDepth: 3, den: false, jobs: 0.5, rematches: 0, towerFloors: 0, digs: 0.25, favours: 2, asksAllDay: false },
  { name: 'champion', badges: [9], raids: 1, dreamDays: 7, dreamDepth: 4, den: true, jobs: 1, rematches: 1, towerFloors: 5, digs: 1, favours: 6, asksAllDay: false },
  { name: 'script', badges: [9], raids: 1, dreamDays: 7, dreamDepth: 4, den: true, jobs: 1, rematches: 1, towerFloors: 5, digs: 1, favours: 0, asksAllDay: true },
];

const JOB = DAILY_MISSIONS.reduce((n, m) => n + pay(m.reward), 0) / DAILY_MISSIONS.length;
/** a favour pays 250 to 500; half of them an item too */
const FAVOUR = 350;

type Ledger = Map<string, number[]>;
function week(p: Who): Ledger {
  const out: Ledger = new Map();
  const put = (what: string, day: number, n: number): void => {
    if (n === 0) return;
    const row = out.get(what) ?? out.set(what, Array.from({ length: DAYS }, () => 0)).get(what)!;
    row[day]! += Math.round(n);
  };
  let before = p.badges[0] === 9 ? 9 : 0;
  for (let d = 0; d < DAYS; d++) {
    const at = p.badges[Math.min(d, p.badges.length - 1)]!;
    const b = Math.min(8, at);
    const champion = at === 9;
    // the story: every leader, hall and route trainer once, and what the quests and the pass pay on the way
    if (at > before) {
      put('leaders and trainers, once', d, LEAGUE.filter((l) => (l.badge !== null ? BADGES.indexOf(l.badge) >= Math.min(8, before) && BADGES.indexOf(l.badge) < b : champion)).reduce((n, l) => n + l.reward, 0)
        + 0.6 * (trainers(b).reduce((n, t) => n + t.reward, 0) - (before === 0 ? 0 : trainers(Math.min(8, before)).reduce((n, t) => n + t.reward, 0))));
      put('quests and achievements, once', d, (0.5 * (at - before) * [...QUESTS].filter((q) => q.kind !== 'achievement').reduce((n, q) => n + pay(q.rewards), 0)) / 9);
      before = at;
    }
    // the same week-old champion collects the achievements of somebody who does everything
    if (p.badges[0] === 9) put('quests and achievements, once', d, ACHIEVEMENTS.filter((a) => ['ach_lucid', 'ach_raid_10', 'ach_raid_50', 'ach_streak_7'].includes(a.id)).reduce((n, a) => n + pay(a.rewards), 0) / DAYS);
    put('coming by', d, pay(streakReward(d + 1)));
    put("the day's jobs, the week's goals", d, p.jobs * (DAILY_PICKS * JOB + WEEKLY_GOALS.reduce((n, g) => n + pay(g.reward), 0) / 7));
    put('battle pass', d, (p.badges[0] === 9 ? 5 : 4) * (BATTLE_PASS.slice(0, 40).reduce((n, r) => n + pay(r), 0) / 40));
    put('raids', d, p.raids * RAID_HOTSPOTS.filter((h) => h.minBadges <= b && openTo(b, h.zoneId)).reduce((n, h) => n + raidMoney(h.boss.level, 1), 0));
    if (d < p.dreamDays || p.dreamDays >= 7) put('the Dreamrift', d, pay(dreamRewardFor(depthsOf(p.dreamDepth), b)));
    if (p.den && b >= 4) put('the Giant Den', d, pay(dreamRewardFor(depthsOf(4), b)));
    put('digs and dives', d, p.digs * (spots(DIG_SPOTS, b) * mean(DIG_LOOT) + spots(DIVE_SPOTS, b) * mean(DIVE_LOOT)));
    put('rematches on the road', d, p.rematches * trainers(b).reduce((n, t) => n + (t.rematchDays === null ? 0 : Math.floor(t.reward / 2) / t.rematchDays), 0));
    if (champion) put('rematches in the halls', d, (p.rematches * LEAGUE.reduce((n, l) => n + leagueRematchPay(l.id, d === 0 ? null : 0, 0).money, 0)) / LEAGUE_REMATCH_COOLDOWN_DAYS);   // in full once a week
    if (d === 0) put('the tower, once a week', d, TOWER_REWARDS.slice(0, p.towerFloors).reduce((n, r) => n + pay(r), 0));
    put('bounties', d, p.rematches * BOUNTY_CLAIMS_PER_DAY * 0.2 * GAME_BOUNTY_MAX);
    put('what the team did while away', d, 0.5 * HELP_GIFT.money * HELP_GIFT.max);
    put('villagers: favours', d, (p.asksAllDay ? NPC_QUESTS_PER_DAY : p.favours) * FAVOUR);
    put('villagers: gifts', d, p.asksAllDay ? NPC_GIFT_MONEY_PER_DAY : 0.3 * NPC_GIFT_MONEY_PER_DAY);
  }
  return out;
}

const n = (x: number): string => Math.round(x).toLocaleString('en-US');
const sum = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
const line = (cells: readonly string[]): string => `| ${cells.join(' | ')} |`;
const table = (head: readonly string[], rows: readonly (readonly string[])[]): void => {
  console.log([line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n') + '\n');
};

const totals = new Map<string, number>();
for (const p of PEOPLE) {
  const w = week(p);
  const all = sum([...w.values()].map(sum));
  totals.set(p.name, all);
  console.log(`\n## ${p.name}: ${n(all)} in ${DAYS} days\n`);
  const rows = [...w].map(([k, l]) => [k, ...l.map(n), n(sum(l)), `${Math.round((100 * sum(l)) / all)} %`]).sort((a, b) => Number(b.at(-1)!.split(' ')[0]) - Number(a.at(-1)!.split(' ')[0]));
  const perDay = Array.from({ length: DAYS }, (_, d) => sum([...w.values()].map((l) => l[d]!)));
  table(['', ...perDay.map((_, d) => `day ${d + 1}`), 'week', ''], [...rows, ['**together**', ...perDay.map(n), n(all), '']]);
}

console.log('## what it buys\n');
const goods: readonly (readonly [string, number])[] = [
  ['a day of balls and potions (10 crest orbs, 10 superpotions)', 10 * ORBS.find((o) => o.id === 'crest_orb')!.price + 10 * CONSUMABLES.find((c) => c.id === 'superpotion')!.price],
  ['every held item once', ITEMS.filter((i) => i.slot === 'held').reduce((s, i) => s + (i.price ?? 0), 0)],
  ['a rare creature at the stall, Lv 50', stallPrice(50, 'rare')],
  ['a rare candy', CONSUMABLES.find((c) => c.id === 'rarecandy')!.price],
  ['one creature from Lv 50 to 100 on candies', 50 * CONSUMABLES.find((c) => c.id === 'rarecandy')!.price],
  ['a mythos orb', ORBS.find((o) => o.id === 'mythos_orb')?.price ?? 0],
];
table(['', 'price', ...PEOPLE.map((p) => `${p.name}: times a week`)], goods.map(([what, price]) => [what, n(price), ...PEOPLE.map((p) => (price > 0 ? (totals.get(p.name)! / price).toFixed(1) : '-'))]));
