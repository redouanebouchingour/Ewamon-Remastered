/** Every signature move's film (films/film.ts), by the client's `SignatureFx` id. One that is missing here never plays: the move is its ordinary self. */
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import type { Film } from './film.js';
import { BigBangFilm } from './bigbang.js';
import { ChainbreakerFilm } from './chains.js';
import { ConvergenceFilm } from './convergence.js';
import { HollowCrescentFilm } from './crescent.js';
import { DescentFilm } from './descent.js';
import { StellarDevourFilm } from './devour.js';
import { FoxfireFilm } from './foxfire.js';
import { Getsuga } from './getsuga.js';
import { SparkingGraceFilm } from './grace.js';
import { FourfoldHaloFilm } from './halo.js';
import { KamehamehaFilm } from './kamehameha.js';
import { CrimsonLotusFilm } from './lotus.js';
import { CosmicMiracleFilm } from './miracle.js';
import { RiftCollapseFilm } from './rift.js';
import { SoulchainFilm } from './soulchain.js';
import { SunbreakerFilm } from './sunbreaker.js';
import { ThermalShockFilm } from './thermal.js';
import { VendettaVolleyFilm } from './volley.js';

export type FilmMaker = (d: CinemaDeps, grade: Grade, set: CinemaSet) => Film;

export const FILMS: Readonly<Record<string, FilmMaker>> = {
  bigbang: (d, g, s) => new BigBangFilm(d, g, s),
  chains: (d, g, s) => new ChainbreakerFilm(d, g, s),
  convergence: (d, g, s) => new ConvergenceFilm(d, g, s),
  crescent: (d, g, s) => new HollowCrescentFilm(d, g, s),
  descent: (d, g, s) => new DescentFilm(d, g, s),
  devour: (d, g, s) => new StellarDevourFilm(d, g, s),
  foxfire: (d, g, s) => new FoxfireFilm(d, g, s),
  getsuga: (d, g, s) => new Getsuga(d, g, s),
  grace: (d, g, s) => new SparkingGraceFilm(d, g, s),
  halo: (d, g, s) => new FourfoldHaloFilm(d, g, s),
  kamehameha: (d, g, s) => new KamehamehaFilm(d, g, s),
  lotus: (d, g, s) => new CrimsonLotusFilm(d, g, s),
  miracle: (d, g, s) => new CosmicMiracleFilm(d, g, s),
  rift: (d, g, s) => new RiftCollapseFilm(d, g, s),
  soulchain: (d, g, s) => new SoulchainFilm(d, g, s),
  sunbreaker: (d, g, s) => new SunbreakerFilm(d, g, s),
  thermal: (d, g, s) => new ThermalShockFilm(d, g, s),
  volley: (d, g, s) => new VendettaVolleyFilm(d, g, s),
};
