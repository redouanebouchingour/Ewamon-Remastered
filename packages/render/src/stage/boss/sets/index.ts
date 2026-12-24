/** The set of each hall rule (`hallSet.ts`). */
import type { HallFactory, HallKind } from '../hallSet.js';
import { anvil } from './anvil.js';
import { coils } from './coils.js';
import { count } from './count.js';
import { dark } from './dark.js';
import { echo } from './echo.js';
import { forge } from './forge.js';
import { hold } from './hold.js';
import { ledger } from './ledger.js';
import { roots } from './roots.js';
import { tide } from './tide.js';
import { wall } from './wall.js';
import { wind } from './wind.js';

export const HALL_SETS: Readonly<Record<HallKind, HallFactory>> = Object.freeze({ roots, forge, tide, coils, wall, dark, anvil, wind, ledger, count, echo, hold });
