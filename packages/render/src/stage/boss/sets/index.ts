/** The set of each hall rule (`hallSet.ts`). */
import type { HallFactory, HallKind } from '../hallSet.js';
import { coils } from './coils.js';
import { roots } from './roots.js';

export const HALL_SETS: Readonly<Partial<Record<HallKind, HallFactory>>> = Object.freeze({ roots, coils });
