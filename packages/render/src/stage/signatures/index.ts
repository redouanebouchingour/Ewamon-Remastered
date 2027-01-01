/**
 * Every signature move drawn in 3D (stage/signature.ts), by the client's `SignatureFx` id. An fx missing here stays
 * on the client's SVG layer. The film of its first use in a battle is stage/films/.
 */
import type { SigFactory } from '../signatureKit.js';
import { BigbangEffect } from './bigbang.js';
import { ChainsEffect } from './chains.js';
import { ConvergenceEffect } from './convergence.js';
import { CrescentEffect } from './crescent.js';
import { DescentEffect } from './descent.js';
import { DevourEffect } from './devour.js';
import { FoxfireEffect } from './foxfire.js';
import { GetsugaEffect } from './getsuga.js';
import { GraceEffect } from './grace.js';
import { HaloEffect } from './halo.js';
import { KamehamehaEffect } from './kamehameha.js';
import { LotusEffect } from './lotus.js';
import { MiracleEffect } from './miracle.js';
import { RiftEffect } from './rift.js';
import { SoulchainEffect } from './soulchain.js';
import { SunbreakerEffect } from './sunbreaker.js';
import { ThermalEffect } from './thermal.js';
import { VolleyEffect } from './volley.js';

export const SIGNATURE_EFFECTS: readonly SigFactory[] = [
  { id: 'crescent', create: (k) => new CrescentEffect(k) },
  { id: 'volley', create: (k) => new VolleyEffect(k) },
  { id: 'chains', create: (k) => new ChainsEffect(k) },
  { id: 'sunbreaker', create: (k) => new SunbreakerEffect(k) },
  { id: 'foxfire', create: (k) => new FoxfireEffect(k) },
  { id: 'kamehameha', create: (k) => new KamehamehaEffect(k) },
  { id: 'miracle', create: (k) => new MiracleEffect(k) },
  { id: 'devour', create: (k) => new DevourEffect(k) },
  { id: 'getsuga', create: (k) => new GetsugaEffect(k) },
  { id: 'rift', create: (k) => new RiftEffect(k) },
  { id: 'soulchain', create: (k) => new SoulchainEffect(k) },
  { id: 'lotus', create: (k) => new LotusEffect(k) },
  { id: 'convergence', create: (k) => new ConvergenceEffect(k) },
  { id: 'descent', create: (k) => new DescentEffect(k) },
  { id: 'thermal', create: (k) => new ThermalEffect(k) },
  { id: 'halo', create: (k) => new HaloEffect(k) },
  { id: 'grace', create: (k) => new GraceEffect(k) },
  { id: 'bigbang', create: (k) => new BigbangEffect(k) },
];
