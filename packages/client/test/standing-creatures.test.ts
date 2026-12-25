/**
 * Creatures standing in the world (client notes): trainers' partners (which creature stands beside which trainer, where,
 * that a far one holds still and leases nothing, that it walks with its trainer and steps aside for a battle, and that
 * the SceneDirector feeds the trainers it stands to the views) and the ambient creatures.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ambientFor, getHeightfield, interiorsFor, interiorTrainers, LEAGUE, nearestWalkable, zone as zoneDef, ZONES } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureBillboard, Renderer, SpriteDescriptor, ZoneHandle, ZoneSpec } from '@ewa/render';
import { createAudioDirector } from '../src/audio/AudioDirector';
import { HudWriter } from '../src/scene/HudWriter';
import { InteractionTargets } from '../src/scene/interaction';
import { AmbientCreatureViews, NAP } from '../src/scene/AmbientCreatureViews';
import { PARTNER_SIDE_M, PartnerViews, partnerSpecies, partnerSpot } from '../src/scene/PartnerViews';
import type { PartnerOwner } from '../src/scene/PartnerViews';
import { STANDING_FAR_M, STANDING_NEAR_M } from '../src/scene/standingCreature';
import type { StandingDeps } from '../src/scene/standingCreature';
import { createSceneDirector } from '../src/scene/SceneDirector';

function fakeDeps(models = false) {
  const leases: string[] = [];
  const bbs = new Map<string, { visible: boolean; awake: boolean; heading: number | null; x: number; z: number; disposed: boolean }>();
  const deps: StandingDeps = {
    parent: { add: () => undefined } as unknown as StandingDeps['parent'],
    acquire: (d: SpriteDescriptor) => {
      const key = (d as unknown as { key: string }).key;
      const st = { visible: true, awake: true, heading: null as number | null, x: 0, z: 0, disposed: false };
      const object = { removeFromParent: () => undefined, get visible() { return st.visible; }, set visible(v: boolean) { st.visible = v; } };
      bbs.set(key, st);
      return {
        object,
        widthM: 0.8,
        setFacing: () => undefined,
        setRigAwake: (on: boolean) => { st.awake = on; },
        setHeading: (y: number | null) => { st.heading = y; },
        setPosition: (x: number, _y: number, z: number) => { st.x = x; st.z = z; },
        dispose: () => { st.disposed = true; },
      } as unknown as CreatureBillboard;
    },
    descriptor: (sp, key) => ({ key, speciesId: sp }) as unknown as SpriteDescriptor,
    leaseSprites: (sp) => {
      leases.push(sp);
      return { release: () => leases.splice(leases.indexOf(sp), 1) };
    },
    height: () => 0,
    models: () => models,
  };
  return { deps, leases, bbs };
}

const PIM = zoneDef('mire_route').trainers.find((t) => t.id === 'mire_route.forager_pim')!;

describe('trainer partners', () => {
  it('a zone trainer leads with team[0], a league leader shows its ace (the last of its team), an NPC has none', () => {
    expect(partnerSpecies('mire_route', PIM.id)).toBe(PIM.team[0]!.species);
    const mira = LEAGUE.find((l) => l.id === 'verdant_gym')!;
    expect(partnerSpecies('mirevale', mira.id)).toBe(mira.team[mira.team.length - 1]!.species);
    expect(partnerSpecies('mire_route', 'nobody')).toBeNull();
    // every trainer of the game has a partner, gym halls included
    for (const z of ZONES) {
      for (const t of [...z.trainers, ...interiorTrainers(z.id)]) expect(partnerSpecies(z.id, t.id), t.id).toBe(t.team[0]!.species);
    }
  });

  it('every partner and ambient species has a 3D body (the overworld default is 3D)', () => {
    const index = JSON.parse(readFileSync(new URL('../public/creature-models/index.json', import.meta.url), 'utf8')) as Record<string, unknown>;
    const ids = new Set(Object.keys((index['models'] ?? index) as Record<string, unknown>));
    const missing = new Set<string>();
    for (const z of ZONES) for (const t of [...z.trainers, ...interiorTrainers(z.id)]) if (!ids.has(t.team[0]!.species)) missing.add(t.team[0]!.species);
    for (const l of LEAGUE) if (!ids.has(l.team[l.team.length - 1]!.species)) missing.add(l.team[l.team.length - 1]!.species);
    for (const z of ZONES) for (const c of ambientFor(z.id)) if (!ids.has(c.species)) missing.add(c.species);
    expect([...missing]).toEqual([]);
  });

  it('partnerSpot: to the trainer\'s right, a little behind; a wide creature stands further out', () => {
    // facing +z (angle 0): the right is -x, behind is -z
    const a = partnerSpot(0, 0, 0);
    expect(a.x).toBeCloseTo(-PARTNER_SIDE_M);
    expect(a.z).toBeLessThan(0);
    // facing +x (angle π/2): the right is +z
    const b = partnerSpot(0, 0, Math.PI / 2);
    expect(b.z).toBeCloseTo(PARTNER_SIDE_M);
    expect(b.x).toBeLessThan(0);
    expect(Math.abs(partnerSpot(0, 0, 0, 6).x)).toBeCloseTo(3.6);
  });

  it('stands snapped beside its trainer, plays near, holds still and leases nothing far, walks along, hides for a battle', () => {
    const { deps, leases, bbs } = fakeDeps();
    const views = new PartnerViews(deps);
    const owner: PartnerOwner = { id: PIM.id, species: PIM.team[0]!.species, x: PIM.x, z: PIM.z, angle: 0.4 };
    views.setViewer(PIM.x, PIM.z);
    views.sync('mire_route', [owner]);
    const bb = bbs.get(`partner:${PIM.id}`)!;
    const at = partnerSpot(PIM.x, PIM.z, 0.4, 0.8);
    const snap = nearestWalkable(getHeightfield('mire_route'), at.x, at.z, 3) ?? [at.x, at.z];
    expect([bb.x, bb.z]).toEqual([snap[0], snap[1]]);
    expect(bb.heading).toBe(0.4);
    expect(bb.awake).toBe(true);
    expect(leases).toEqual([owner.species]);
    // hysteresis: between near and far it stays as it is
    views.setViewer(bb.x + STANDING_NEAR_M + 4, bb.z);
    expect(bb.awake).toBe(true);
    expect(leases).toEqual([owner.species]);
    // far: rig asleep, no textures
    views.setViewer(bb.x + STANDING_FAR_M + 1, bb.z);
    expect(bb.awake).toBe(false);
    expect(leases).toEqual([]);
    // coming back, it wakes only once near
    views.setViewer(bb.x + STANDING_NEAR_M + 4, bb.z);
    expect(bb.awake).toBe(false);
    views.setViewer(bb.x + STANDING_NEAR_M - 1, bb.z);
    expect(bb.awake).toBe(true);
    expect(leases).toEqual([owner.species]);
    views.setViewer(PIM.x + 100, PIM.z);
    expect(bb.awake).toBe(false);
    // the trainer walks up to the player: the partner walks beside it, then goes home
    views.follow(PIM.id, PIM.x + 5, PIM.z, Math.PI / 2);
    const w = partnerSpot(PIM.x + 5, PIM.z, Math.PI / 2, 0.8);
    expect([bb.x, bb.z]).toEqual([w.x, w.z]);
    views.home();
    expect([bb.x, bb.z]).toEqual([snap[0], snap[1]]);
    views.setHidden(true);
    expect(bb.visible).toBe(false);
    views.setHidden(false);
    expect(bb.visible).toBe(true);
    views.sync(null, []);
    expect(bb.disposed).toBe(true);
    expect(views.size).toBe(0);
  });

  it('with 3D bodies on a near partner leases no card textures', () => {
    const { deps, leases } = fakeDeps(true);
    const views = new PartnerViews(deps);
    views.setViewer(PIM.x, PIM.z);
    views.sync('mire_route', [{ id: PIM.id, species: PIM.team[0]!.species, x: PIM.x, z: PIM.z, angle: 0 }]);
    expect(views.of(PIM.id)?.near).toBe(true);
    expect(leases).toEqual([]);
  });

  it('SceneDirector feeds the zone\'s trainers on load and none on unload', async () => {
    const calls: { zone: ZoneId | null; ids: string[] }[] = [];
    const r = {
      loadZone: async (spec: ZoneSpec): Promise<ZoneHandle> => ({
        id: spec.id, group: {} as ZoneHandle['group'], collider: { blocked: () => false, sample: () => 0 } as unknown as ZoneHandle['collider'],
        bounds: { minX: -64, maxX: 64, minZ: -64, maxZ: 64 }, geometryDigest: '00000000', stats: () => ({}) as ReturnType<ZoneHandle['stats']>,
        dispose: () => undefined,
      }),
      actors: { spawn: () => undefined, setTransform: () => undefined, despawn: () => undefined },
      camera: { headingIndex: 0, setHeading: () => undefined },
      setWeather: () => undefined,
      setTimeOfDay: () => undefined,
      setHarvestLevel: () => undefined,
    } as unknown as Renderer;
    const sink = { sync: (zone: ZoneId | null, owners: readonly PartnerOwner[]) => calls.push({ zone, ids: owners.map((o) => o.id).sort() }) };
    const d = createSceneDirector({
      renderer: r, hud: new HudWriter(null), audio: createAudioDirector({ createContext: () => null }), targets: new InteractionTargets(() => undefined),
      selfId: () => 'me', flags: () => new Set(), interactKey: () => 'E', onZone: () => undefined, setInputEnabled: () => undefined,
      setAccentType: () => undefined, reducedMotion: () => false, partners: () => sink,
    });
    await d.loadZone('mire_route', 'intact');
    // Sable is nobody's sight yet: the story trainer stands there from the beat that lets them fight (`syncDoubles`)
    expect(calls.at(-1)).toEqual({ zone: 'mire_route', ids: zoneDef('mire_route').trainers.map((t) => t.id).filter((id) => id !== 'sable_mire').sort() });
    d.unloadZone();
    expect(calls.at(-1)?.ids).toEqual([]);
  });
});

describe('ambient creatures (client)', () => {
  it('spawn with the zone, play only near, a hall\'s helper shows only inside its hall, a battle hides them, unload clears', () => {
    const { deps, bbs } = fakeDeps(true);
    const views = new AmbientCreatureViews(deps);
    const all = ambientFor('mirevale');
    views.sync('mirevale', new Set());
    expect(views.size).toBe(all.length);
    // in the open by the gardener: the gardener's pet plays, the far pond creature and the halls' helpers hold still
    const pet = all.find((c) => c.near === 'mirevale.gardener')!;
    views.setViewer(pet.x, pet.z);
    const petBb = [...bbs.entries()].find(([k]) => k.includes(`${pet.species}:${pet.x},${pet.z}`))![1];
    expect(petBb.awake).toBe(true);
    expect(views.awakeCount).toBeLessThan(all.length);
    const healer = all.find((c) => c.interior === 'mirevale.healer')!;
    const healerBb = [...bbs.entries()].find(([k]) => k.includes(`${healer.species}:${healer.x},${healer.z}`))![1];
    expect(healerBb.visible).toBe(false);
    expect(views.shownCount).toBe(all.filter((c) => c.interior === undefined).length);
    // inside the healer's hall it shows
    const hall = interiorsFor('mirevale').find((p) => p.def.id === 'mirevale.healer')!;
    views.setViewer(hall.at.x, hall.at.z);
    expect(healerBb.visible).toBe(true);
    views.setHidden(true);
    expect(views.shownCount).toBe(0);
    views.setHidden(false);
    views.sync(null, new Set());
    expect(views.size).toBe(0);
    expect(petBb.disposed).toBe(true);
  });

  it('the twelfth mug sleeps, looks out for somebody who runs up to it, and is let be for a while', () => {
    const { deps } = fakeDeps(true);
    const mug = ambientFor('skyrend').find((c) => c.asleep === true)!;
    const did: string[] = [];
    const acquire = deps.acquire.bind(deps);
    (deps as { acquire: StandingDeps['acquire'] }).acquire = (d) => {
      const rig = (d as unknown as { speciesId: string }).speciesId !== mug.species ? null : { setAsleep: (on: boolean) => { if (did.at(-1) !== `asleep ${on}`) did.push(`asleep ${on}`); }, play: (n: string) => { did.push(n); return true; } };
      return Object.assign(acquire(d), { rigPlayer: rig, setRest: () => undefined });
    };
    const views = new AmbientCreatureViews(deps);
    views.sync('skyrend', new Set());
    views.setViewer(mug.x, mug.z);
    const e = { px: mug.x + 1.2, pz: mug.z, pace: 1, hour: 12, still: false, passable: () => true };
    const live = (s: number): void => { for (let t = 0; t < s; t += 0.1) views.frame(0.1, e, () => undefined); };
    // somebody who walks up is nobody's business
    live(20);
    expect(did).toEqual(['asleep true']);
    e.pace = 5;
    live(NAP.restS - 1);
    expect(did.filter((x) => x === 'idle_peek')).toHaveLength(1);
    live(3);
    expect(did.filter((x) => x === 'idle_peek')).toHaveLength(2);
    // from across the room it does not hear them
    e.px = mug.x + NAP.nearM + 1;
    live(30);
    expect(did.filter((x) => x === 'idle_peek')).toHaveLength(2);
  });
});
