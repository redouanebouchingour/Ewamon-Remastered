// The Stormrunner at dusk (the player body "Drifter", f): ink blue and amber instead of violet and coral.
import { RAMPS, make } from './stormrunner.mjs';
import { dye } from './_versions.mjs';

export { P } from './stormrunner.mjs';
export const build = () => make({ ramps: { violet: dye(RAMPS.violet, '#2f5a9a'), coral: dye(RAMPS.coral, '#e8a03a'), white: dye(RAMPS.white, '#e8e0d0') } });
