/** How World3D hands the views of the gym towns what they need: the clock in ms, the answers to their first question, and the lens back before a battle. World3D itself needs a GPU, so this reads its source. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const src = readFileSync(fileURLToPath(new URL('../src/scene/World3D.ts', import.meta.url)), 'utf8');
/** From `case 'x':` to its return. */
const route = (type: string): string => { const i = src.indexOf(`      case '${type}':`); expect(i).toBeGreaterThan(0); return src.slice(i, src.indexOf('return;', i)); };

describe('World3D and the towns', () => {
  it('passes on every answer to `rail`, `board` and `look`: they are asked before `zoneLoaded` is true', () => {
    for (const [type, view] of [['ringForge', 'rings'], ['nightLine', 'wire'], ['homeward', 'homeward']] as const) {
      expect(route(type)).toContain(`this.${view}?.onMessage(`);
      expect(route(type)).not.toMatch(/if \(/);
    }
  });

  it('gets away from the anvil before a battle takes the lens', () => {
    for (const [type, begin] of [['battleStart', 'this.battle.onBattleStart('], ['battleResync', 'this.battle.onBattleResync(']] as const) {
      const r = route(type); expect(r.indexOf('this.rings?.leave()')).toBeGreaterThan(0); expect(r.indexOf('this.rings?.leave()')).toBeLessThan(r.indexOf(begin));
    }
  });

  it('gives them the frame in ms', () => {
    expect(src).toMatch(/const frameDt = this\.last < 0 \? STEP_MS : Math\.min\(250, now - this\.last\)/);
    for (const v of ['rings', 'homeward']) expect(src).toContain(`this.${v}?.frame(now, frameDt)`);
  });
});
