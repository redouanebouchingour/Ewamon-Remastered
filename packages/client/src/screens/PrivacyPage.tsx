/**
 * `/privacy`: what the game keeps about a player, why, for how long, and what they can do about it. Readable by anybody, logged in or not,
 * on any screen. Every sentence is a fact about the code: whoever changes what is stored, sent or logged changes this page with it, and
 * the date (server `jobs/tokenPurge.ts` and `log.ts`, persist `repos/account.ts`, infra `backup.sh`, SPEC §20.9.17).
 */
import { Link } from 'react-router';
import { OPERATOR } from '../data/operator';
import s from './PrivacyPage.module.css';

export function PrivacyPage() {
  return (
    <div className={s.page} data-testid="privacy">
      <header className={s.head}>
        <Link to="/" className={s.logo}>
          <img className={s.mark} src="/icons/emblem.png" alt="" />
          Ewamon
        </Link>
      </header>
      <main className={s.main}>
        <h1 className={s.title}>Privacy</h1>
        <p className={s.lede}>What we keep about you, why, and how you get rid of it. Last changed on 1 January 2027.</p>

        <h2>The short version</h2>
        <ul>
          <li>We keep what the game needs: your email address, your password in a form we cannot read, and your save.</li>
          <li>There are no ads, no trackers and no cookies. We do not sell or give away what we know about you.</li>
          <li>You can delete your account yourself, in the game: Menu, Settings, Account.</li>
        </ul>

        <h2>Who we are</h2>
        <p>
          Ewamon Remastered is a school project, made by fans. Nobody earns money with it.
          {OPERATOR.name !== null && ` The person responsible for it is ${OPERATOR.name}.`}
          {OPERATOR.email !== null && (
            <>
              {' '}
              You can write to <a href={`mailto:${OPERATOR.email}`}>{OPERATOR.email}</a>.
            </>
          )}
        </p>

        <h2>What we keep, and why</h2>
        <dl>
          <dt>Your account</dt>
          <dd>Your trainer name, your email address and your password. We use the address to confirm your account and to send you a new password when you ask for one, and for nothing else. The password is stored scrambled: we cannot read it.</dd>
          <dt>Your save</dt>
          <dd>Your Ewamon, badges, items, battles, trades and where you are. Other players can see your name, how you look, your badges and the Ewamon you show.</dd>
          <dt>What you write to others</dt>
          <dd>Messages to other trainers, your motto, nicknames, and the names of your camp and guild. We do not store world chat. The server remembers your last ten lines for half an hour, so that somebody can report them.</dd>
          <dt>What you say to people in the game</dt>
          <dd>Townspeople answer with an AI model that runs on our own server. What you type goes there and to no other company. Your trainer keeps a short note of each talk, so that they remember you, and a journal of your days.</dd>
          <dt>Reports</dt>
          <dd>When somebody reports a player, we store the report, that player's last lines and the last messages between the two. Only we read them.</dd>
          <dt>Feedback</dt>
          <dd>What you send us, with your trainer name, the page you were on, your browser and the version of the game.</dd>
          <dt>Faults of the game</dt>
          <dd>When the game breaks, your browser tells us what broke and which browser it is. We do not store who it happened to.</dd>
          <dt>Where you came from</dt>
          <dd>We count how many people open the site and from where, for example TikTok or a search engine: totals per day, without who it was. When you make an account we keep that one word with it for two weeks, to count whether people who came that way play and come back. After that only the totals are left.</dd>
          <dt>Your internet address (IP)</dt>
          <dd>The server uses it for a moment, to stop somebody from trying thousands of passwords. We do not store it with your account.</dd>
        </dl>
        <p>We need your account and your save to let you play. We keep the rest to run a safe game that works, and that is our reason for it under European privacy law (the GDPR).</p>

        <h2>Who else gets something</h2>
        <ul>
          <li>Strato: our server stands with this hosting company.</li>
          <li>Your own email provider, when we send you an email. Our mail server notes which address it sent something to.</li>
          <li>Open-Meteo, only if you use the weather of a real city: it gets the city you look for from our server, and not who asks.</li>
          <li>The maker of your browser, only if you turn on speaking to people in Settings. In Chrome, for example, your voice then goes to Google, which turns it into text. It is off until you turn it on, and it only listens while you hold the button.</li>
        </ul>

        <h2>How long we keep it</h2>
        <ul>
          <li>Your account and your save: until you delete them.</li>
          <li>Messages and reports: until one of the two accounts is deleted.</li>
          <li>Feedback: up to a year once we have dealt with it, or until you delete your account.</li>
          <li>Faults of the game: 90 days after they last happened.</li>
          <li>Where you came from: two weeks after you signed up.</li>
          <li>Backups: we keep the last 21: one a night, and one before every new version. What you delete is gone from them after three weeks at most.</li>
        </ul>

        <h2>In your browser</h2>
        <p>The game saves a few things on your own device: that you are logged in, your settings, which tips you have seen, and photos of your Ewamon. The photos never leave your device. You remove all of it by clearing this site's data in your browser.</p>

        <h2>What you can do</h2>
        <ul>
          <li>Delete your account: Menu, Settings, Account. It happens at once and cannot be undone. Your name disappears from other players' histories too.</li>
          <li>Ask what we have about you, or ask us to correct it: Menu, Settings, Account, Write to us{OPERATOR.email !== null ? ', or send an email' : ''}.</li>
          <li>Not happy with our answer? You can complain to the privacy authority of your country. In the Netherlands that is the Autoriteit Persoonsgegevens.</li>
        </ul>

        <h2>If you are under 16</h2>
        <p>Ask your parent or guardian if it is all right to make an account, and show them this page.</p>
      </main>
    </div>
  );
}
