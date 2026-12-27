// @vitest-environment jsdom
/**
 * Phase C3 — the world map (`/play/map`) and the HUD minimap: the map lays every zone out at its content cell with the
 * player's visited state from the server's `visited:<zone>` flags, offers Travel only on visited towns other than the
 * current one (sending `fastTravel`), the nav and the `M` key reach it; the minimap renders without a 2D context
 * (jsdom) and its drawing runs against a recording context.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, ZONES, colourFlag, colourSpotFlag, interiorWarps, interiorsFor, utopiaCampFlag, visitedFlag } from '@ewa/content';
import { routes } from '../src/app/router';
import { NAV } from '../src/app/TopBar';
import { MAP_LINKS, MAP_NODES, campsFound, canTravelTo, visitedSet } from '../src/data/worldMap';
import { NO_ZONE, REGION_H, REGION_SPOTS, REGION_W, REGION_ZONES, greyOf, greyRegion, paintRegion } from '../src/data/regionMap';
import { nextPlace } from '../src/screens/MapScreen';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { useNotificationsStore } from '../src/state/notifications';
import { DEFAULT_KEYBINDS, bindingConflict } from '../src/state/settings';
import { useSessionStore } from '../src/state/session';
import { Minimap } from '../src/world/Minimap';
import { drawBase, drawFrame, hallView, minimapIcons, project, viewAt, zoneView } from '../src/world/minimapDraw';
import type { Ctx2D } from '../src/world/minimapDraw';
import { inOneHour, json, makeJwt, meFixture } from './fixtures';

/** On a busy machine the first page takes longer to load than a test waits for it: load them all before the first test. */
beforeAll(async () => { await Promise.all([import('../src/app/CanvasHost'), import('../src/app/PlayShell'), import('../src/app/loaders'), import('../src/app/actions'), import('../src/screens/MapScreen')]); }, 180_000);

beforeAll(() => {
  try {
    new Request('http://localhost/', { signal: new AbortController().signal });
  } catch (_e) {
    const Native = globalThis.Request;
    class PatchedRequest extends Native {
      constructor(input: RequestInfo | URL, init: RequestInit = {}) {
        const { signal, ...rest } = init;
        super(input, rest);
        Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
      }
    }
    globalThis.Request = PatchedRequest as typeof Request;
  }
});

const sent: { type: string; payload: unknown }[] = [];
const fakeWorld: WorldSession = {
  room: null,
  selfId: '',
  zoneId: null,
  enter: vi.fn(async () => undefined),
  send: vi.fn((type: string, payload: unknown) => void sent.push({ type, payload })) as WorldSession['send'],
  onMessage: () => () => undefined,
  handover: async () => undefined,
  leave: vi.fn(async () => undefined),
  onRoom: () => () => undefined,
  onReconnected: () => () => undefined,
  // arena PvP seams (unused here)
  arenaRoom: null,
  kind: 'zone',
  homeZone: null,
  enterArena: async () => undefined,
  returnToWorld: async () => undefined,
  onArena: () => () => undefined,
  subscribeState: () => () => undefined,
};

const FLAGS = [visitedFlag('mirevale'), visitedFlag('mire_route'), visitedFlag('cinderhold'), 'met_wynn'];

function respond(url: string): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (path === '/me') return json(meFixture({ flags: FLAGS, badges: ['bloom'] }));
  if (path === '/auth/refresh') return json({ access: makeJwt(inOneHour()), refresh: 'r2' });
  // honor shapes the world: this season's shadowed zones
  if (path === '/world/shadow') return json({ season: 1, zones: [{ zoneId: 'mire_route', level: 2, light: 10, shadow: 40 }, { zoneId: 'vesperveil', level: 4, light: 0, shadow: 90 }] });
  // one roaming legendary per season: on Tide Route now
  if (path === '/legends') return json({ season: 1, species: 'raikitsune', zoneId: 'tide_route', movesAt: new Date(Date.now() + 600_000).toISOString(), caught: null, past: [] });
  return json({ message: 'Route not found', error: 'Not Found', statusCode: 404 }, 404);
}

beforeEach(() => {
  sent.length = 0;
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useNotificationsStore.getState().clear();
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  vi.stubGlobal('fetch', vi.fn(async (url: string) => respond(url)));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('world map model', () => {
  it('every zone has a node; links join neighbours', () => {
    expect(MAP_NODES.map((n) => n.id).sort()).toEqual(ZONES.map((z) => z.id).sort());
    for (const k of MAP_LINKS) {
      const a = MAP_NODES.find((n) => n.id === k.from)!;
      const b = MAP_NODES.find((n) => n.id === k.to)!;
      expect(Math.abs(a.col - b.col) + Math.abs(a.row - b.row), `${k.from}-${k.to}`).toBe(1);
    }
  });

  it('visited = the visited: flags plus the current zone; travel = a visited town that is not the current one', () => {
    const v = visitedSet([visitedFlag('cinderhold'), 'visited:nowhere', 'met_wynn'], 'mire_route');
    expect([...v].sort()).toEqual(['cinderhold', 'mire_route']);
    const node = (id: string) => MAP_NODES.find((n) => n.id === id)!;
    expect(canTravelTo(node('cinderhold'), v, 'mire_route')).toBe(true);
    expect(canTravelTo(node('mire_route'), v, 'mire_route')).toBe(false); // a route, and current
    expect(canTravelTo(node('saltmourn'), v, 'mire_route')).toBe(false); // never visited
    expect(canTravelTo(node('cinderhold'), v, 'cinderhold')).toBe(false); // you are here
  });

  it('Ewa Utopia: the wild zone lists the camps found (its fast-travel stops); no other zone has any', () => {
    const node = (id: string) => MAP_NODES.find((n) => n.id === id)!;
    const flags = [visitedFlag('ewa_utopia'), utopiaCampFlag('gate'), utopiaCampFlag('frostline'), 'utopia:camp:nowhere'];
    expect(campsFound(node('ewa_utopia'), flags).map((c) => c.id)).toEqual(['gate', 'frostline']);
    expect(campsFound(node('ewa_utopia'), [])).toEqual([]);
    expect(campsFound(node('mirevale'), flags)).toEqual([]);
    expect(canTravelTo(node('ewa_utopia'), visitedSet(flags, 'mirevale'), 'mirevale')).toBe(false); // only its camps
  });

  it('the region: every zone has a spot on the art, inside it, none on top of another; the art is the size it says', () => {
    for (const n of MAP_NODES) {
      const p = REGION_SPOTS[n.id];
      expect(p.x, n.id).toBeGreaterThan(4);
      expect(p.x, n.id).toBeLessThan(REGION_W - 4);
      expect(p.y, n.id).toBeGreaterThan(4);
      expect(p.y, n.id).toBeLessThan(REGION_H - 4);
      for (const m of MAP_NODES) {
        if (m.id !== n.id) expect(Math.hypot(REGION_SPOTS[m.id].x - p.x, REGION_SPOTS[m.id].y - p.y), `${n.id} / ${m.id}`).toBeGreaterThan(9);
      }
    }
    const art = paintRegion();
    expect(art.data.length).toBe(REGION_W * REGION_H * 4);
    expect(paintRegion()).toBe(art); // painted once
  });

  // how much colour a pixel has: the widest gap between its three channels
  const chroma = (px: Uint8ClampedArray, i: number): number => Math.max(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!) - Math.min(px[i * 4]!, px[i * 4 + 1]!, px[i * 4 + 2]!);
  const pixels = (id: string): number[] => { const z = REGION_ZONES.indexOf(id as (typeof REGION_ZONES)[number]); return [...paintRegion().zoneOf.keys()].filter((i) => paintRegion().zoneOf[i] === z); };
  const mean = (px: Uint8ClampedArray, at: readonly number[]): number => at.reduce((n, i) => n + chroma(px, i), 0) / at.length;
  const drawn = (...flags: string[]): Uint8ClampedArray => greyRegion(paintRegion(), greyOf(new Set(flags)));

  it('the region says whose land each pixel is: every zone has some, round its own marker, and the open sea is nobody\'s', () => {
    const { zoneOf } = paintRegion();
    expect(zoneOf).toHaveLength(REGION_W * REGION_H);
    for (const [n, id] of REGION_ZONES.entries()) {
      expect(pixels(id).length, id).toBeGreaterThan(60);
      expect(zoneOf[REGION_SPOTS[id].y * REGION_W + REGION_SPOTS[id].x], id).toBe(n);
    }
    expect(zoneOf[0]).toBe(NO_ZONE);
  });

  it('a grey place loses its colour, a fading one part of it; one that was brought back has all of it, and nothing else changes', () => {
    const art = paintRegion();
    const before = Uint8ClampedArray.from(art.data);
    const px = drawn('beat:first_harvest:done');
    expect(art.data).toEqual(before); // a copy
    const share = (id: string, of = px): number => mean(of, pixels(id)) / mean(art.data, pixels(id));
    for (const id of ['ash_route', 'umbral_observatory']) expect(share(id), id).toBeLessThan(0.3);
    for (const id of ['tide_route', 'galvan_route', 'marrowdig', 'hollow_route']) { expect(share(id), id).toBeLessThan(0.6); expect(share(id), id).toBeGreaterThan(0.25); }
    for (const id of ['mirevale', 'ewa_utopia', 'solenne', 'the_rift']) expect(share(id), id).toBeGreaterThan(0.9);
    const back = drawn('beat:first_harvest:done', colourFlag('ash_route'), colourFlag('tide_route'));
    for (const id of ['ash_route', 'tide_route']) expect(share(id, back), id).toBeGreaterThan(0.93);
    expect(share('marrowdig', back)).toBeCloseTo(share('marrowdig'), 5);
    expect(drawn('beat:first_harvest:done', ...[...RECOLOUR_PLACES.map((p) => p.zoneId), 'umbral_observatory'].map(colourFlag))).toEqual(before);
  });

  it('the border of a grey place is a few pixels of both, never a line', () => {
    const { data, zoneOf } = paintRegion();
    const px = drawn();
    const mine = REGION_ZONES.indexOf('umbral_observatory');
    const changed = (i: number): boolean => px[i * 4] !== data[i * 4] || px[i * 4 + 1] !== data[i * 4 + 1] || px[i * 4 + 2] !== data[i * 4 + 2];
    // how far each pixel near the Observatory is from the other side
    const near = (i: number, inside: boolean): number => {
      const x = i % REGION_W; const y = (i - x) / REGION_W; let best = Infinity;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if ((zoneOf[(y + dy) * REGION_W + x + dx] === mine) !== inside) best = Math.min(best, Math.hypot(dx, dy));
      return best;
    };
    const land = [...zoneOf.keys()].filter((i) => { const x = i % REGION_W; const y = (i - x) / REGION_W; return Math.hypot(x - 158, y - 62) < 24; });
    const inEdge = land.filter((i) => zoneOf[i] === mine && near(i, true) <= 2);
    const outEdge = land.filter((i) => zoneOf[i] === NO_ZONE && near(i, false) <= 2);
    for (const [name, edge] of [['inside', inEdge], ['outside', outEdge]] as const) {
      const part = edge.filter(changed).length / edge.length;
      expect(part, name).toBeGreaterThan(0.1);
      expect(part, name).toBeLessThan(0.9);
    }
    // and further in than the edge every pixel is grey, further out none is
    for (const i of land) if (zoneOf[i] === mine && near(i, true) > 5) expect(chroma(px, i)).toBeLessThan(12);
    for (const i of land) if (zoneOf[i] === NO_ZONE && near(i, false) > 5 && near(i, false) !== Infinity) expect(changed(i)).toBe(false);
  });

  it('the arrow keys move the cursor to the nearest place that way', () => {
    expect(nextPlace('mirevale', 'ArrowRight')).toBe('mire_route');
    expect(nextPlace('mirevale', 'ArrowLeft')).toBeNull();
    expect(nextPlace('deepcut_route', 'ArrowUp')).toBe('ewa_utopia');
    expect(nextPlace('marrowdig', 'ArrowDown')).toBe('the_rift');
    expect(nextPlace('solenne', 'ArrowUp')).toBe('celestial_spire');
  });

  it('the nav lists the map; M opens it and is bound to nothing else', () => {
    expect(NAV.map((n) => n.to)).toContain('/play/map');
    expect(DEFAULT_KEYBINDS.map).toEqual(['KeyM']);
    expect(bindingConflict(DEFAULT_KEYBINDS, 'map', 'KeyM')).toBeNull();
  });
});

describe('/play/map', () => {
  it('renders every zone with its visited state; Travel only on visited towns; Travel sends fastTravel', async () => {
    const router = createMemoryRouter(routes as RouteObject[], { initialEntries: ['/play/map'] });
    render(<RouterProvider router={router} />);
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    expect(within(panel).getByText('World map')).toBeTruthy();
    expect(within(panel).getByText(`3 of ${ZONES.length} explored`)).toBeTruthy();
    const zones = within(panel).getByRole('list', { name: 'Zones' });
    expect(within(zones).getAllByRole('listitem')).toHaveLength(ZONES.length);
    expect(within(zones).getByRole('listitem', { name: 'Mirevale, town, you are here' })).toBeTruthy();
    expect(within(zones).getByRole('listitem', { name: 'Mire Route, route, visited' })).toBeTruthy();
    expect(within(zones).getByRole('listitem', { name: 'Cinderhold, town, visited' })).toBeTruthy();
    expect(within(zones).getByRole('listitem', { name: 'Saltmourn, town, unexplored' })).toBeTruthy();

    // honor shapes the world: shadowed zones carry their tag (the deepest reads Hollowed); clear zones none
    await waitFor(() => expect(within(zones).getByRole('listitem', { name: 'Mire Route, route, visited' }).textContent).toContain('Shadow 2'));
    expect(within(zones).getByRole('listitem', { name: 'Vesperveil, town, unexplored' }).textContent).toContain('Hollowed');
    expect(within(zones).getByRole('listitem', { name: 'Cinderhold, town, visited' }).textContent).not.toContain('Shadow');
    // the roamer's route says so; no other does
    await waitFor(() => expect(within(zones).getByRole('listitem', { name: 'Tide Route, route, unexplored' }).textContent).toContain('Raikitsune seen here'));
    expect(within(zones).getByRole('listitem', { name: 'Mire Route, route, visited' }).textContent).not.toContain('seen here');

    // the card shows the picked place: it opens on where you stand (no Travel there), a visited town offers Travel,
    // a visited route and an unexplored town do not
    const card = within(panel).getByRole('complementary', { name: 'Selected place' });
    expect(within(card).getByText('Mirevale')).toBeTruthy();
    expect(within(panel).queryAllByRole('button', { name: /^Travel to / })).toHaveLength(0);
    fireEvent.click(within(zones).getByRole('button', { name: 'Mire Route' }));
    expect(within(card).getByText('Mire Route')).toBeTruthy();
    expect(within(panel).queryAllByRole('button', { name: /^Travel to / })).toHaveLength(0);
    fireEvent.click(within(zones).getByRole('button', { name: 'Saltmourn' }));
    expect(within(panel).queryAllByRole('button', { name: /^Travel to / })).toHaveLength(0);
    // the arrow keys walk the cursor across the region: east of Mirevale is its route
    fireEvent.click(within(zones).getByRole('button', { name: 'Mirevale' }));
    fireEvent.keyDown(within(zones).getByRole('button', { name: 'Mirevale' }), { key: 'ArrowRight' });
    expect(within(card).getByText('Mire Route')).toBeTruthy();
    fireEvent.click(within(zones).getByRole('button', { name: 'Cinderhold' }));
    const buttons = within(panel).getAllByRole('button', { name: /^Travel to / });
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Travel to Cinderhold']);

    fireEvent.click(buttons[0]!);
    expect(sent).toEqual([{ type: 'fastTravel', payload: { zoneId: 'cinderhold' } }]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/play'));
  }, 30_000);

  it('the M key opens the map from the world', async () => {
    const router = createMemoryRouter(routes as RouteObject[], { initialEntries: ['/play'] });
    render(<RouterProvider router={router} />);
    await screen.findByTestId('playshell', {}, { timeout: 15000 });
    fireEvent.keyDown(window, { code: 'KeyM', key: 'm' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/map'));
  }, 30_000);
});

describe('the grey places on the map', () => {
  const open = async (flags: string[]) => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.replace(/^\/api/, '').startsWith('/me') ? json(meFixture({ flags: [...FLAGS, ...flags], badges: ['bloom'] })) : respond(url))));
    render(<RouterProvider router={createMemoryRouter(routes as RouteObject[], { initialEntries: ['/play/map'] })} />);
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    const card = within(panel).getByRole('complementary', { name: 'Selected place' });
    const read = (name: string): string => { fireEvent.click(within(panel).getByRole('button', { name })); return card.textContent!; };
    return { panel, read };
  };

  it('counts them from the last scene in Solenne on, and the card says how far each of them is', async () => {
    const { panel, read } = await open(['new_column', RECOLOUR_LIST_FLAG, colourFlag('ash_route'), colourSpotFlag('tide_route', 1), colourSpotFlag('tide_route', 3)]);
    expect(panel.textContent).toContain('Colour back in 1 of 5 places');
    expect(read('Tide Route')).toContain('2 of 4 Ewamon called back');
    expect(read('Marrowdig')).toContain('0 of 4 Ewamon called back');
    expect(read('Ash Route')).toContain('In full colour again');
    expect(read('Umbral Observatory')).toContain('Bring back the other five first');
    for (const other of ['Mirevale', 'The Rift Below']) expect(read(other), other).not.toContain('Colour');
  }, 30_000);

  it('says nothing before that, and stops counting once the Observatory is back too', async () => {
    const early = await open([]);
    expect(early.panel.textContent).not.toContain('Colour back');
    expect(early.read('Tide Route')).not.toContain('called back');
    cleanup();
    const done = await open(['new_column', RECOLOUR_LIST_FLAG, ...[...RECOLOUR_PLACES.map((p) => p.zoneId), 'umbral_observatory'].map(colourFlag)]);
    expect(done.panel.textContent).not.toContain('Colour back');
    expect(done.read('Umbral Observatory')).toContain('In full colour again');
  }, 30_000);
});

describe('HUD minimap', () => {
  it('renders without a 2D context (jsdom) and draws nothing', () => {
    render(<Minimap />);
    const el = screen.getByTestId('minimap');
    expect(el.querySelector('canvas')).not.toBeNull();
  });

  function recordingCtx(): Ctx2D & { calls: string[] } {
    const calls: string[] = [];
    const rec =
      (name: string) =>
      (..._a: unknown[]): void =>
        void calls.push(name);
    return {
      calls,
      createImageData: ((w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })) as unknown as Ctx2D['createImageData'],
      putImageData: rec('putImageData'),
      drawImage: rec('drawImage'),
      clearRect: rec('clearRect'),
      beginPath: rec('beginPath'),
      arc: rec('arc'),
      fill: rec('fill'),
      stroke: rec('stroke'),
      moveTo: rec('moveTo'),
      lineTo: rec('lineTo'),
      closePath: rec('closePath'),
      fillRect: rec('fillRect'),
      strokeRect: rec('strokeRect'),
      fillText: rec('fillText'),
      save: rec('save'),
      restore: rec('restore'),
      translate: rec('translate'),
      rotate: rec('rotate'),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
    } as Ctx2D & { calls: string[] };
  }

  it('the base rasterises the heightfield once with putImageData and marks exits + gym / shop / healer doors', () => {
    const v = zoneView('mirevale');
    const icons = minimapIcons('mirevale');
    expect(icons.filter((i) => i.kind === 'exit').map((i) => i.dir)).toEqual(['e']); // Mirevale links east only
    expect(icons.some((i) => i.kind === 'gym')).toBe(true);
    expect(icons.some((i) => i.kind === 'healer')).toBe(true);
    for (const i of icons) {
      const [x, y] = project(v, 168, i.x, i.z);
      expect(x).toBeGreaterThanOrEqual(-1);
      expect(y).toBeGreaterThanOrEqual(-1);
      expect(x).toBeLessThanOrEqual(169);
      expect(y).toBeLessThanOrEqual(169);
    }
    const ctx = recordingCtx();
    drawBase(ctx, v, 168);
    expect(ctx.calls.filter((c) => c === 'putImageData')).toHaveLength(1);
    expect(ctx.calls.filter((c) => c === 'fillText').length).toBe(icons.filter((i) => i.kind !== 'exit').length);
    const frame = recordingCtx();
    drawFrame(frame, null, v, 168, { x: 0, z: 6, angle: 0 }, [{ x: 4, z: 6, angle: 0 }], 1);
    expect(frame.calls[0]).toBe('clearRect');
    expect(frame.calls.filter((c) => c === 'arc')).toHaveLength(2); // one other player + the player
  }, 60_000);

  it('inside a hall the view is the hall, in its own frame: the way out sits bottom-centre', () => {
    const healer = interiorsFor('mirevale').find((p) => p.def.id === 'mirevale.healer')!;
    const out = interiorWarps('mirevale').find((w) => w.id === 'mirevale.healer.out')!;
    const v = viewAt('mirevale', healer.footprint.x, healer.footprint.z);
    expect(v.hall).toBe(healer.def.label);
    expect(v).toEqual(hallView('mirevale', healer));
    const [cx, cy] = project(v, 168, healer.footprint.x, healer.footprint.z);
    expect(cx).toBeCloseTo(84, 5);
    expect(cy).toBeCloseTo(84, 5);
    const [ox, oy] = project(v, 168, out.x, out.z);
    expect(ox).toBeCloseTo(84, 3);
    expect(oy).toBeGreaterThan(100);
    const ctx = recordingCtx();
    drawBase(ctx, v, 168);
    expect(ctx.calls).toEqual(['putImageData']); // a hall draws its floor only
    expect(viewAt('mirevale', 0, 6).hall).toBeNull();
  }, 60_000);
});
