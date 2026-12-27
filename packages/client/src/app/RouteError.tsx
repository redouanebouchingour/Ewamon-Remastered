/**
 * §20.9.13 route error: title from `isRouteErrorResponse(err) ? err.status : 'Something broke'`, a detail line,
 * Retry (`useRevalidator().revalidate()`) and Back to world. Rendered by each /play child's errorElement inside
 * the panel slot, so the canvas and the top bar stay.
 */
import { isRouteErrorResponse, useNavigate, useRevalidator, useRouteError } from 'react-router';
import { ApiFailure } from '../net/apiError';
import { reportFault } from '../net/crashReports';
import { describeError } from '../net/errors';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Panel } from '../ui/Panel';
import s from './RouteError.module.css';

/** A page of a version that is gone: the game was updated while it was open. */
const MOVED = /dynamically imported module|importing a module|error loading dynamically/i;

export function errorCopy(err: unknown): { readonly title: string; readonly detail: string } {
  if (isRouteErrorResponse(err)) return err.status === 404 ? { title: 'Nothing here', detail: 'There is no such page, or not any more.' } : { title: 'That did not work', detail: 'Something went wrong on our side. Try again in a moment.' };
  if (err instanceof ApiFailure) {
    return { title: err.error.status === 0 ? 'No connection' : 'That did not work', detail: describeError(err) };
  }
  if (err instanceof Error && MOVED.test(err.message)) return { title: 'The game was updated', detail: 'It got a new version while you had it open. Reload the page, and you go on where you were.' };
  // what the engine says about itself is for the console, not for the player
  if (err !== undefined) {
    console.error(err);
    reportFault('render', err);
  }
  return { title: 'Something broke', detail: 'That one is on us. Try again, or reload the page if it happens twice.' };
}

export function RouteError() {
  const err = useRouteError();
  const revalidator = useRevalidator();
  const navigate = useNavigate();
  const { title, detail } = errorCopy(err);
  return (
    <div className={s.slot}>
      <Panel title={title} eyebrow="Could not load" onClose={() => void navigate('/play')}>
        <EmptyState
          icon="warn"
          tone="error"
          title="This page would not open"
          hint={detail}
          action={
            <>
              <Button variant="primary" icon="refresh" busy={revalidator.state === 'loading'} onClick={() => void revalidator.revalidate()}>
                Try again
              </Button>
              <Button variant="ghost" onClick={() => void navigate('/play')}>
                Back to world
              </Button>
            </>
          }
        />
      </Panel>
    </div>
  );
}
