/** The effect layer of each signature cinematic (signatures.ts `fx`). */
import type { ReactElement } from 'react';
import type { SignatureFx } from '../signatures';
import { BigbangFx } from './Bigbang';
import { ChainsFx } from './Chains';
import { ConvergenceFx } from './Convergence';
import { CrescentFx } from './Crescent';
import { DescentFx } from './Descent';
import { DevourFx } from './Devour';
import { FoxfireFx } from './Foxfire';
import { GetsugaFx } from './Getsuga';
import { GraceFx } from './Grace';
import { HaloFx } from './Halo';
import { KamehamehaFx } from './Kamehameha';
import { LotusFx } from './Lotus';
import { MiracleFx } from './Miracle';
import { RiftFx } from './Rift';
import { SoulchainFx } from './Soulchain';
import { SunbreakerFx } from './Sunbreaker';
import { ThermalFx } from './Thermal';
import { VolleyFx } from './Volley';
import type { FxProps } from './kit';

export const SIG_FX: Readonly<Record<SignatureFx, (p: FxProps) => ReactElement>> = {
  crescent: CrescentFx,
  volley: VolleyFx,
  chains: ChainsFx,
  halo: HaloFx,
  grace: GraceFx,
  sunbreaker: SunbreakerFx,
  foxfire: FoxfireFx,
  kamehameha: KamehamehaFx,
  miracle: MiracleFx,
  devour: DevourFx,
  getsuga: GetsugaFx,
  rift: RiftFx,
  soulchain: SoulchainFx,
  lotus: LotusFx,
  convergence: ConvergenceFx,
  descent: DescentFx,
  thermal: ThermalFx,
  bigbang: BigbangFx,
};
