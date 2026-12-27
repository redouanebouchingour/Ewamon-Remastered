/**
 * `/login` and `/register` (SPEC §20.9.1): full-bleed key art with the form card centred-right. Register adds email
 * and the challenge run; the look and the first companion are chosen inside the opening (§20.5.11). Errors render under the field they concern; network errors as one danger line above the button. No
 * password rules beyond 8..128 are shown until violated.
 */
import { useEffect, useState } from 'react';
import { Form, Link, useActionData, useNavigation, useSearchParams } from 'react-router';
import type { AuthActionData } from '../app/actions';
import { warmGame } from '../app/warmGame';
import { useFarewellStore } from '../state/farewellStore';
import { touchView } from '../touch/device';
import { Button } from '../ui/Button';
import { FormError, TextField } from '../ui/Field';
import { KeyArt } from '../ui/KeyArt';
import { cx } from '../ui/cx';
import { NotificationHost } from '../app/NotificationHost';
import s from './AuthScreen.module.css';
import { CHALLENGE_LABELS, CHALLENGE_MODES } from '@ewa/content';
import type { ChallengeMode } from '@ewa/content';
import { Segmented } from '../ui/Field';

export interface AuthScreenProps {
  readonly mode: 'login' | 'register';
}

export function AuthScreen({ mode }: AuthScreenProps) {
  const result = useActionData() as AuthActionData | undefined;
  const navigation = useNavigation();
  const [params] = useSearchParams();
  const [challenge, setChallenge] = useState<'normal' | ChallengeMode>('normal');
  const submitting = navigation.state === 'submitting';
  const errors = result?.fieldErrors ?? {};
  const register = mode === 'register';
  const next = params.get('next');
  useEffect(() => warmGame(register), [register]);
  // after "Log out": where the team camps, and what waits (state/farewell.ts)
  const farewell = useFarewellStore((st) => st.lines);
  const switchTo = register ? `/login${next !== null ? `?next=${encodeURIComponent(next)}` : ''}` : '/register';

  return (
    <div className={s.page} data-testid={register ? 'register' : 'login'}>
      <KeyArt scene={register ? 'mirevale' : 'campfire'} className={s.art ?? ''} />
      <Link to="/" className={s.logo}>
        <img className={s.mark} src="/icons/emblem.png" alt="" />
        Ewamon
      </Link>
      <aside className={s.story}>
        <p className={s.eyebrow}>{register ? 'New trainer' : farewell.length > 0 ? 'Rest well' : 'Welcome back'}</p>
        <h1 className={s.headline}>{register ? 'Start your adventure.' : 'Good to see you again.'}</h1>
        <p className={cx(s.lede, farewell.length === 0 && s.aside)}>
          {register
            ? 'Make an account first. In the game you choose how you look and who your first partner is.'
            : farewell.length > 0
              ? farewell.join(' ')
              : 'Log in to return to the world exactly where you left it, party, badges and all.'}
        </p>
      </aside>
      <main className={register ? s.cardWide : s.card}>
        <h2 className={s.title}>{register ? 'Create your account' : 'Log in'}</h2>
        <Form method="post" className={s.form} noValidate>
          {register && (
            <fieldset className={s.challenge}>
              <legend className={s.legend}>Challenge run</legend>
              <Segmented<'normal' | ChallengeMode>
                label="Challenge run"
                value={challenge}
                options={[{ value: 'normal', label: 'Normal' }, ...CHALLENGE_MODES.map((m) => ({ value: m, label: CHALLENGE_LABELS[m].name }))]}
                onChange={setChallenge}
              />
              <p className={s.challengeRules}>{challenge === 'normal' ? 'No extra rules. You can start a run later, until your first badge.' : CHALLENGE_LABELS[challenge].rules}</p>
              <input type="hidden" name="challenge" value={challenge === 'normal' ? '' : challenge} />
            </fieldset>
          )}
          <div className={register ? s.fieldGrid : s.fields}>
            <TextField
              label="Username"
              name="username"
              autoComplete="username"
              autoFocus={!register && !touchView().touch}
              required
              maxLength={20}
              verbatim
              enterKeyHint="next"
              error={errors.username ?? null}
              icon="party"
            />
            {register && <TextField label="Email" name="email" type="email" autoComplete="email" inputMode="email" verbatim enterKeyHint="next" required maxLength={254} error={errors.email ?? null} />}
            <TextField
              label="Password"
              name="password"
              type="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              required
              maxLength={128}
              verbatim
              enterKeyHint="go"
              error={errors.password ?? null}
              icon="lock"
            />
          </div>
          {!register && (
            <Link to="/forgot" className={s.forgot}>
              Forgot your password?
            </Link>
          )}
          {result?.formError !== undefined && <FormError>{result.formError}</FormError>}
          <Button type="submit" variant="primary" size="lg" busy={submitting} className={s.submit}>
            {register ? 'Create account' : 'Log in'}
          </Button>
        </Form>
        <p className={s.switch}>
          {register ? 'Already a trainer?' : 'New here?'}{' '}
          <Link to={switchTo} className={s.switchLink}>
            {register ? 'Log in' : 'Create an account'}
          </Link>
        </p>
        {register && (
          <p className={s.switch}>
            <Link to="/privacy" target="_blank">
              What we keep about you
            </Link>
          </p>
        )}
      </main>
      <NotificationHost />
    </div>
  );
}
