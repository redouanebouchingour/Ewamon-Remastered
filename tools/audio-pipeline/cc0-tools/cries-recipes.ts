/** Prints every species' cry in every mood as JSON, for `cries.py`. */
import { SPECIES } from '../../../packages/content/src/index';
import { CRY_MOODS, cryNature, voiceLayers } from '../../../packages/client/src/audio/cries';
import { CLIPS } from '../../../packages/client/src/audio/cryVoices';
import { CRY_TRIM_DB, VOICE_TRIM_DB } from '../../../packages/client/src/audio/cryTrim';

process.stdout.write(JSON.stringify({
  clips: CLIPS,
  species: SPECIES.map((s) => ({ nature: cryNature(s), s })).map(({ nature, s }) => ({
    id: s.id, dex: s.dexNumber, types: s.types, heightM: s.heightM, legendary: s.legendary, evolvesFrom: s.evolvesFrom, trimDb: CRY_TRIM_DB[s.id] ?? VOICE_TRIM_DB[nature.voice] ?? 0,
    ...nature,
    moods: Object.fromEntries(CRY_MOODS.map((m) => [m, voiceLayers(s, m)])),
  })),
}));
