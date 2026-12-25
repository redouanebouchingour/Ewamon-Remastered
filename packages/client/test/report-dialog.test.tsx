// @vitest-environment jsdom
/** Reporting a trainer: the dialog sends what it is about and closes. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { ReportDialog } from '../src/world/ReportDialog';
import { inOneHour, makeJwt } from './fixtures';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('reporting a trainer', () => {
  it('sends the kind and the words, then closes', async () => {
    __resetApiForTests();
    storeTokens(makeJwt(inOneHour()), 'refresh');
    const posts: { path: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      posts.push({ path: url.replace(/^\/api/, ''), body: JSON.parse(String(init?.body)) });
      return new Response(null, { status: 204 });
    }));
    const onClose = vi.fn();
    render(<ReportDialog username="misty" name="Misty" onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('What is it about?'), { target: { value: 'messages' } });
    fireEvent.change(screen.getByLabelText(/What happened/), { target: { value: '  she keeps writing  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send report' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(posts).toEqual([{ path: '/social/report', body: { username: 'misty', kind: 'messages', note: 'she keeps writing' } }]);
  });
});
