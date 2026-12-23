// @vitest-environment jsdom
/** SPEC §20.5.12: what Memories lists (seen, or happened before there were cutscenes), and that watching closes the panel and asks the world. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { LEGENDARY_STATICS, SCENES, sceneDef, sceneSeenFlag, beatDoneFlag, badgeFlag } from '@ewa/content';
import { NAV } from '../src/app/TopBar';
import { memoriesOf } from '../src/cutscene/memories';
import { bindSceneStage, requestScene } from '../src/cutscene/request';
import { MemoriesScreen } from '../src/screens/MemoriesScreen';
import { staticTargetId } from '../src/scene/LegendaryViews';

const ids = (flags: readonly string[]): string[] => memoriesOf(new Set(flags)).flatMap((g) => g.scenes.map((s) => s.id));

afterEach(cleanup);

describe('memories', () => {
  it('a new save remembers its opening, nothing it has yet to meet', () => {
    expect(ids([])).toEqual(['opening']);
  });

  it('counts what was watched, and what happened before there were scenes', () => {
    expect(ids([sceneSeenFlag('meet_zenryu')])).toContain('meet_zenryu');
    expect(ids([beatDoneFlag('spire_withdrawal')])).toEqual(['opening', 'spire_withdrawal', 'spire_withdrawal_after']);
    expect(ids([badgeFlag('bloom')])).toEqual(['opening', 'enter_verdant_gym', 'won_verdant_gym']);
    expect(ids(['leg_hyoryu'])).toContain('meet_hyoryu');
  });

  it('every legendary that waits in the world has its first meeting, under the name the world targets it by', () => {
    for (const s of LEGENDARY_STATICS) expect(sceneDef(`meet_${staticTargetId(`static:${s.species}`)}`)?.size, s.species).toBe('reveal');
  });

  it('has a place for every scene there is', () => {
    expect(memoriesOf(new Set()).reduce((n, g) => n + g.total, 0)).toBe(SCENES.length);
  });

  it('watching asks the world; without one it says so', () => {
    const play = vi.fn();
    expect(requestScene('opening')).toBe(false);
    const off = bindSceneStage(play);
    render(<RouterProvider router={createMemoryRouter([{ path: '/play/memories', element: <MemoriesScreen /> }], { initialEntries: ['/play/memories'] })} />);
    fireEvent.click(screen.getByTestId('memory-opening'));
    expect(play).toHaveBeenCalledWith('opening');
    off();
    expect(requestScene('opening')).toBe(false);
    expect(NAV.some((n) => n.to === '/play/memories')).toBe(true);
  });
});
