// The one command: script -> voices -> takes -> checks -> public/audio/voice (README.md). Everything is in src/record.ts.
import { register } from 'tsx/esm/api';

register();
const { main } = await import('./src/record.ts');
process.exitCode = await main(process.argv.slice(2));
