/**
 * `/play/map` (key M): the region map. The region is painted once as pixel art (`data/regionMap.ts`: land, sea,
 * biomes, mountains, forests, the river and the roads) and scaled up crisp; every zone sits on it as a marker at its
 * hand-placed spot, towns and landmarks carry their names, and a cursor picks one place at a time. The card beside
 * the map tells that place's story: what it is, whether you have been there, its services, its badge gate, this
 * season's shadow and roamer, and, for visited towns and found Ewa Utopia camps, a Travel button that sends
 * `fastTravel` (the server answers with the usual `handover`, or a refusal toast).
 *
 * "Visited" is read only from the server's `visited:<zone>` flags plus the zone the session stands in. The arrow keys
 * move the cursor along the road that leaves that way, or else to the nearest place in that direction.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { RECOLOUR_PLACES, SHADOW_MAX, allZones, placesBack } from '@ewa/content';
import type { Biome, LinkDir, UtopiaCamp, ZoneId } from '@ewa/content';
import type { BadgeId } from '@ewa/protocol';
import { BADGE_GLYPH } from '../data/badgeIcon';
import { CAMP_SPOTS, REGION_H, REGION_SPOTS, REGION_W, greyOf, greyRegion, paintRegion } from '../data/regionMap';
import { colourLine, recolourOpen } from '../guide/recolour';
import { useGuideStore } from '../guide/state';
import { jumpTo } from '../guide/zones';
import { KIND_LABEL, MAP_LINKS, MAP_NODES, badgeName, badgeShortName, campsFound, canTravelTo, visitedSet } from '../data/worldMap';
import type { MapNode } from '../data/worldMap';
import { apiFetch } from '../net/api';
import { speciesName } from '../data/content';
import { getWorldSession } from '../net/WorldSession';
import { storyFlagSet } from '../scene/dialogue';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { useTouchView } from '../touch/device';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { Pill } from '../ui/Pill';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { useArenaStore } from '../state/arena';
import { useDreamStore } from '../state/dreamrift';
import { EmptyState } from '../ui/EmptyState';
import s from './MapScreen.module.css';
import { useClosePanel } from './shared';

/** on a phone's small map two names stand at another side of their town, clear of the next one's */
const PHONE_LABEL: Partial<Record<ZoneId, string>> = { stormrook: 'e', skyrend: 's' };
/** east of this (map pixels) a name ends at the map's edge instead of running over it */
const PHONE_EDGE = 235;
/** px round a tap in which a place counts as meant */
const FINGERTIP = 48;
const NO_FLAGS: readonly string[] = [];
const NO_BADGES: readonly BadgeId[] = [];

const byId = new Map(MAP_NODES.map((n) => [n.id, n]));
const BIOME: ReadonlyMap<ZoneId, Biome> = new Map(allZones().map((z) => [z.id, z.biome]));

/** One line of what the land is like, by biome (the wild area has its own). */
const BIOME_BLURB: Readonly<Record<Biome, string>> = {
  grove: 'Green woods with moss and slow rivers.',
  cinder: 'Ash fields below a smoking volcano.',
  salt: 'Salt flats and a busy harbour.',
  storm: 'High cliffs with a lot of storms.',
  marrow: 'Dry hills with deep mines.',
  vesper: 'Dark woods where it is always nearly evening.',
  forge: 'A land of iron, with high walls and hot furnaces.',
  sky: 'High mountains with snow and thin air.',
  capital: 'Golden fields around the capital.',
  shrine: 'A very old shrine in the mountains.',
  rift: 'A deep hole at the edge of the world. Nothing grows there.',
};
const WILD_BLURB = 'Open wild country: snowfields, ash, a mesa and a lake, with camps and dens to find.';

function blurb(n: MapNode): string {
  return n.kind === 'wild' ? WILD_BLURB : BIOME_BLURB[BIOME.get(n.id) ?? 'grove'];
}

function services(n: MapNode): string {
  const out: string[] = [];
  if (n.gym) out.push('Gym');
  if (n.healer) out.push('Healer');
  if (n.shop) out.push('Shop');
  return out.join(' · ');
}

/** What the shadow tag says on hover. */
export function shadowTitle(level: number): string {
  return level >= SHADOW_MAX
    ? 'Hollowed: the most cruel battles of the season happened here. Catch Ewamon, spare them and win fairly to bring the light back.'
    : `A shadow (level ${level} of ${SHADOW_MAX}): too many battles here were won in a cruel way. Catches and fair wins make it lighter again.`;
}

function shadowText(level: number): string {
  return level >= SHADOW_MAX ? 'Hollowed' : `Shadow ${level}`;
}

const LINKS: ReadonlyMap<ZoneId, Readonly<Partial<Record<LinkDir, ZoneId>>>> = new Map(allZones().map((z) => [z.id, z.links]));
const ARROW_DIR = { ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'w', ArrowRight: 'e' } as const;

const pct = (v: number, of: number): string => `${((v / of) * 100).toFixed(3)}%`;

/** The place the cursor moves to from `from` for an arrow key: the nearest one that way, straight lines first. */
export function nextPlace(from: ZoneId, key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): ZoneId | null {
  // a road that leaves that way wins: up from Deepcut is the wild area, not the town next door
  const road = LINKS.get(from)?.[ARROW_DIR[key]];
  if (road !== undefined) return road;
  const a = REGION_SPOTS[from];
  const [ux, uy] = key === 'ArrowUp' ? [0, -1] : key === 'ArrowDown' ? [0, 1] : key === 'ArrowLeft' ? [-1, 0] : [1, 0];
  let best: ZoneId | null = null;
  let bestScore = Infinity;
  for (const n of MAP_NODES) {
    if (n.id === from) continue;
    const b = REGION_SPOTS[n.id];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const along = dx * ux + dy * uy;
    if (along <= 0) continue;
    const across = Math.abs(dx * uy - dy * ux);
    if (across > along * 2) continue;
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = n.id;
    }
  }
  return best;
}

/** The painted region in a canvas the size of the art (CSS scales it up, nearest-neighbour), the places that are grey for this player without their colour. */
function RegionCanvas({ grey }: { readonly grey: readonly number[] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas === null || typeof canvas.getContext !== 'function') return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch (_e) {
      return; // jsdom: no 2D context
    }
    if (ctx === null) return;
    const art = paintRegion();
    const img = ctx.createImageData(art.width, art.height);
    img.data.set(greyRegion(art, grey));
    ctx.putImageData(img, 0, 0);
  }, [grey]);
  return <canvas ref={ref} className={s.canvas} width={REGION_W} height={REGION_H} aria-hidden />;
}

export function MapScreen() {
  const close = useClosePanel();
  // the Dreamrift: the world map shows the waking world; nothing on it reaches the dream (no fast travel either)
  const inDream = useDreamStore((st) => st.inDream);
  if (inDream) {
    return (
      <Panel title="World map" eyebrow="Dreamrift" onClose={close}>
        <EmptyState icon="moon" tone="unavailable" title="There is no map of the dream" hint="You are in the Dreamrift. Leave it, or reach the bottom, and you are back in the world." />
      </Panel>
    );
  }
  return <WorldMap close={close} />;
}

function WorldMap({ close }: { readonly close: () => void }) {
  const navigate = useNavigate();
  const { touch, phone } = useTouchView();
  const current = useSessionStore((st) => st.zoneId);
  const flags = useSessionStore((st) => st.progression?.flags ?? NO_FLAGS);
  const earned = useSessionStore((st) => st.progression?.badges ?? NO_BADGES);
  // arena PvP: no fast travel from the arena (the world is left behind until Back to world)
  const battling = useUiStore((st) => st.battle !== null);
  const inArena = useArenaStore((st) => st.inArena);
  const inBattle = battling || inArena;
  const visited = visitedSet(flags, current);
  const story = useMemo(() => storyFlagSet(flags, earned), [flags, earned]);
  const grey = useMemo(() => greyOf(story), [story]);
  // honor shapes the world: this season's shadowed zones (a failed read shows none)
  const [shadows, setShadows] = useState<ReadonlyMap<string, number>>(new Map());
  // the season's roamer: the route this trainer's own trail of it leads over (none once they caught it)
  const [roamer, setRoamer] = useState<{ readonly zoneId: string; readonly name: string } | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    apiFetch('worldShadow', { signal: ctl.signal })
      .then((r) => setShadows(new Map(r.zones.map((z) => [z.zoneId, z.level]))))
      .catch(() => undefined);
    apiFetch('legends', { signal: ctl.signal })
      .then((r) => setRoamer(r.zoneId === null ? null : { zoneId: r.zoneId, name: speciesName(r.species) }))
      .catch(() => undefined);
    return () => ctl.abort();
  }, []);

  // the map opens on where the guide leads, and marks it
  const objective = useGuideStore((st) => st.objective);
  const goal = objective?.place?.zoneId ?? null;
  const [selected, setSelected] = useState<ZoneId>(goal ?? current ?? MAP_NODES[0]!.id);
  const buttons = useRef(new Map<ZoneId, HTMLButtonElement>());
  const select = (id: ZoneId, focus: boolean): void => {
    setSelected(id);
    if (focus) buttons.current.get(id)?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, id: ZoneId): void => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown' && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const to = nextPlace(id, e.key);
    if (to !== null) select(to, true);
  };

  const travel = (zoneId: ZoneId): void => {
    getWorldSession().send('fastTravel', { zoneId });
    void navigate('/play'); // watch the crossing; a refusal arrives as a toast
  };
  const travelCamp = (zoneId: ZoneId, camp: string): void => {
    getWorldSession().send('fastTravel', { zoneId, camp });
    void navigate('/play');
  };

  const camps = useMemo(() => campsFound(byId.get('ewa_utopia')!, flags), [flags]);
  const node = byId.get(selected)!;

  /** by finger: the place nearest to the tap, when there is one within a fingertip */
  const pickNearest = (e: MouseEvent<HTMLOListElement>): void => {
    const box = e.currentTarget.getBoundingClientRect();
    let best: { readonly id: ZoneId; readonly d: number } | null = null;
    for (const n of MAP_NODES) {
      const spot = REGION_SPOTS[n.id];
      const d = Math.hypot(box.left + (spot.x / REGION_W) * box.width - e.clientX, box.top + (spot.y / REGION_H) * box.height - e.clientY);
      if (d < FINGERTIP && (best === null || d < best.d)) best = { id: n.id, d };
    }
    if (best !== null) select(best.id, false);
  };

  return (
    <Panel title="World map" eyebrow={`${visited.size} of ${MAP_NODES.length} explored`} onClose={close} bodyClassName={s.body}>
      <div className={s.layout}>
        <div className={s.mapCol}>
          <div className={s.frame}>
            <RegionCanvas grey={grey} />
            {recolourOpen(story) && (
              <p className={s.colour}>
                Colour back in {placesBack(story)} of {RECOLOUR_PLACES.length} places
              </p>
            )}
            <span className={s.compass} aria-hidden>
              <span className={s.compassNeedle} />N
            </span>
            {camps.map((c) => {
              const p = CAMP_SPOTS.get(c.id)!;
              return <span key={c.id} className={s.camp} style={cssVars({ '--x': pct(p.x, REGION_W), '--y': pct(p.y, REGION_H) })} title={c.name} aria-hidden />;
            })}
            <ol className={s.markers} aria-label="Zones" onClick={touch ? pickNearest : undefined}>
              {MAP_NODES.map((n) => {
                const spot = REGION_SPOTS[n.id];
                const isVisited = visited.has(n.id);
                const isCurrent = n.id === current;
                const shadow = shadows.get(n.id) ?? 0;
                const roams = roamer !== null && roamer.zoneId === n.id ? roamer.name : null;
                const state = isCurrent ? 'you are here' : isVisited ? 'visited' : 'unexplored';
                return (
                  <li
                    key={n.id}
                    className={cx(s.place, s[n.kind], isVisited && s.visited, isCurrent && s.current, n.id === selected && s.selected, shadow > 0 && s.shadowed)}
                    style={cssVars({ '--x': pct(spot.x, REGION_W), '--y': pct(spot.y, REGION_H) })}
                    aria-label={`${n.name}, ${KIND_LABEL[n.kind].toLowerCase()}, ${state}`}
                    data-zone={n.id}
                  >
                    <button
                      ref={(el) => {
                        if (el === null) buttons.current.delete(n.id);
                        else buttons.current.set(n.id, el);
                      }}
                      type="button"
                      className={s.marker}
                      tabIndex={n.id === selected ? 0 : -1}
                      aria-pressed={n.id === selected}
                      onClick={() => select(n.id, false)}
                      onKeyDown={(e) => onKey(e, n.id)}
                    >
                      <span className="visually-hidden">{n.name}</span>
                    </button>
                    <span className={cx(s.label, s[`label_${(phone ? PHONE_LABEL[n.id] : undefined) ?? spot.label}`], phone && spot.x > PHONE_EDGE && s.labelEdge)} aria-hidden>
                      {phone ? n.name.split(',')[0] : n.name}
                    </span>
                    {n.id === selected && <span className={s.cursor} aria-hidden />}
                    {n.id === goal && (
                      <span className={s.goalMark} title={objective!.title}>
                        <span aria-hidden>★</span>
                        <span className="visually-hidden">Objective: {objective!.title}</span>
                      </span>
                    )}
                    {roams !== null && (
                      <span className={s.roamerMark} title={`Tracks of ${roams}`}>
                        <span aria-hidden>!</span>
                        <span className="visually-hidden">{roams} seen here</span>
                      </span>
                    )}
                    {shadow > 0 && <span className="visually-hidden">{shadowText(shadow)}</span>}
                  </li>
                );
              })}
            </ol>
          </div>
          <div className={s.legend} aria-hidden>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchTown)} /> Town
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchRoute)} /> Route
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchStory)} /> Landmark
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchWild)} /> Wild area
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchCurrent)} /> You are here
            </span>
            <span className={s.legendItem}>
              <span className={s.legendStar}>★</span> Objective
            </span>
            <span className={s.legendItem}>
              <span className={cx(s.swatch, s.swatchShadow)} /> Shadow
            </span>
            <span className={s.legendHint}>{touch ? 'Tap a place' : 'Arrow keys move the cursor'}</span>
          </div>
        </div>
        <PlaceCard
          n={node}
          visited={visited.has(node.id)}
          current={node.id === current}
          earned={earned}
          shadow={shadows.get(node.id) ?? 0}
          roamer={roamer !== null && roamer.zoneId === node.id ? roamer.name : null}
          goal={node.id === goal ? objective!.title : null}
          colour={colourLine(node.id, story)}
          camps={visited.has(node.id) ? campsFound(node, flags) : []}
          canTravel={!inBattle && canTravelTo(node, visited, current)}
          near={inBattle || current === null || node.kind === 'town' ? null : (jumpTo(current, node.id, visited)?.town ?? null)}
          canTravelCamp={!inBattle}
          onTravel={travel}
          onTravelCamp={travelCamp}
          onPick={(id) => select(id, true)}
        />
      </div>
    </Panel>
  );
}

function PlaceCard({
  n,
  visited,
  current,
  earned,
  shadow,
  roamer,
  goal,
  colour,
  camps,
  canTravel,
  near,
  canTravelCamp,
  onTravel,
  onTravelCamp,
  onPick,
}: {
  readonly n: MapNode;
  readonly visited: boolean;
  readonly current: boolean;
  readonly earned: readonly BadgeId[];
  /** honor shapes the world: the zone's shadow level this season (0 = clear) */
  readonly shadow: number;
  /** one roaming legendary per season: the roamer's name while it is on this route (null elsewhere) */
  readonly roamer: string | null;
  /** what the guide leads to here (null elsewhere) */
  readonly goal: string | null;
  /** a place the Office left grey: how far its colour is back (null elsewhere, and before the title) */
  readonly colour: string | null;
  /** Ewa Utopia: the camps of this wild zone the trainer has found (fast-travel stops; empty elsewhere) */
  readonly camps: readonly UtopiaCamp[];
  readonly canTravel: boolean;
  /** a visited town next to a place nobody travels to, when that saves a long walk */
  readonly near: ZoneId | null;
  readonly canTravelCamp: boolean;
  readonly onTravel: (id: ZoneId) => void;
  readonly onTravelCamp: (id: ZoneId, camp: string) => void;
  readonly onPick: (id: ZoneId) => void;
}) {
  const gateOpen = n.gate === null || earned.includes(n.gate as BadgeId);
  const roads = MAP_LINKS.flatMap((k) => (k.from === n.id ? [k.to] : k.to === n.id ? [k.from] : []));
  const svc = services(n);
  return (
    <aside className={s.card} aria-label="Selected place">
      <div className={s.cardHead}>
        <span className={cx(s.cardKind, s[`kind_${n.kind}`])}>{KIND_LABEL[n.kind]}</span>
        {current ? <Pill tone="accent">You are here</Pill> : <span className={s.cardState}>{visited ? 'Visited' : 'Unexplored'}</span>}
      </div>
      <h3 className={s.cardName}>{n.name}</h3>
      <p className={s.cardBlurb}>{blurb(n)}</p>
      {goal !== null && (
        <p className={s.goal}>
          <span aria-hidden>★</span> {goal}
        </p>
      )}

      <dl className={s.facts}>
        {colour !== null && (
          <div className={s.fact}>
            <dt>Colour</dt>
            <dd>{colour}</dd>
          </div>
        )}
        {n.kind === 'town' && (
          <div className={s.fact}>
            <dt>Services</dt>
            <dd>{visited ? (svc === '' ? 'None' : svc) : 'Visit to find out'}</dd>
          </div>
        )}
        {n.gate !== null && (
          <div className={s.fact}>
            <dt>Gate</dt>
            <dd>
              <span className={cx(s.gate, gateOpen && s.gateOpen)} title={gateOpen ? `Gate: ${badgeName(n.gate)} (earned)` : `Needs the ${badgeName(n.gate)}`}>
                <span aria-hidden>{BADGE_GLYPH[n.gate as BadgeId] ?? '•'}</span>
                {!gateOpen && <Icon name="lock" size="sm" />}
                {badgeShortName(n.gate)}
              </span>
            </dd>
          </div>
        )}
        {roads.length > 0 && (
          <div className={s.fact}>
            <dt>Roads to</dt>
            <dd className={s.roads}>
              {roads.map((id) => (
                <button key={id} type="button" className={s.road} onClick={() => onPick(id)}>
                  {byId.get(id)!.name}
                </button>
              ))}
            </dd>
          </div>
        )}
      </dl>

      {(shadow > 0 || roamer !== null) && (
        <div className={s.tags}>
          {shadow > 0 && (
            <span className={s.shadow} title={shadowTitle(shadow)}>
              {shadowText(shadow)}
            </span>
          )}
          {roamer !== null && (
            <span className={s.roamer} title={`Find three tracks, and you find ${roamer}. They stay there until you come.`}>
              Tracks of {roamer}
            </span>
          )}
        </div>
      )}

      {camps.length > 0 && (
        <ul className={s.camps} aria-label={`${n.name} camps`}>
          {camps.map((c) => (
            <li key={c.id} className={s.campRow}>
              <span>{c.name}</span>
              {canTravelCamp && (
                <Button size="sm" variant="secondary" onClick={() => onTravelCamp(n.id, c.id)} ariaLabel={`Travel to ${c.name}`}>
                  Travel
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className={s.cardFoot}>
        {canTravel ? (
          <Button variant="primary" onClick={() => onTravel(n.id)} ariaLabel={`Travel to ${n.name}`}>
            Travel
          </Button>
        ) : near !== null ? (
          <Button variant="primary" onClick={() => onTravel(near)}>
            Travel to {byId.get(near)!.name}
          </Button>
        ) : (
          <span className={s.footHint}>{travelHint(n, visited, current)}</span>
        )}
      </div>
    </aside>
  );
}

function travelHint(n: MapNode, visited: boolean, current: boolean): string {
  if (current) return 'You are standing here.';
  if (n.kind === 'wild') return visited ? 'Fast travel to the camps you have found.' : 'Find its camps to travel back to them.';
  if (n.kind !== 'town') return 'Fast travel stops at towns only.';
  return visited ? 'No fast travel from here right now.' : 'Visit this town once to travel back to it.';
}
