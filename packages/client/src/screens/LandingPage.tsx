/**
 * `/` (SPEC §20.1.1): the front door, for somebody who has never seen the game. The pictures do the telling: the game's own, without
 * an interface, each with its place and hour the way a broadcast names where it is. What stands here has to be in the game: no
 * numbers of players, no dates, no promises. The loader redirects to /play when a refresh token exists.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { MIN_WIDTH, useCanPlayHere } from '../app/UnsupportedViewport';
import { worldCapability } from '../scene/worldHost';
import { useTouchView } from '../touch/device';
import { publicDir } from '../data/publicUrl';
import { PadGlyph } from '../pad/KeyCap';
import { Icon } from '../ui/Icon';
import { SendLink } from '../ui/SendLink';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { BATTLE, CATCH, DEX_TOTAL, HERO, HERO_TALL, LINE_UP, PARTNERS, PHOTO, RAID, TOWNS, TRAILER, UTOPIA, srcOf, srcSet } from './landing';
import type { Picture, Place } from './landing';
import s from './LandingPage.module.css';

function Shot({ p, sizes, className }: { readonly p: Picture; readonly sizes: string; readonly className?: string | undefined }) {
  return <img className={cx(s.shot, className)} src={srcOf(p)} srcSet={srcSet(p)} sizes={sizes} width={p.w} height={p.h} alt={p.alt} loading="lazy" decoding="async" />;
}

/** Where and when a picture was taken. */
function Locator({ zone, time, sky, className }: Place & { readonly className?: string | undefined }) {
  return (
    <p className={cx(s.locator, className)}>
      <span className={s.zone}>{zone}</span>
      <span className={s.sky}>
        {time} {sky}
      </span>
    </p>
  );
}

/**
 * The one call: play. Whoever cannot is told so here, before signing up, and may send the address to where it works: a browser that cannot
 * draw the world, or a computer's window that is too narrow for it.
 */
function PlayLink() {
  const here = useCanPlayHere();
  const { touch } = useTouchView();
  const [draws] = useState(worldCapability);
  if (!draws || !here) {
    return (
      <div className={s.elsewhere} data-testid="landing-elsewhere">
        <SendLink className={s.play} />
        <p>
          {draws
            ? `You play in a window at least ${MIN_WIDTH} pixels wide. Make this one wider, or send the link to a computer.`
            : 'This browser cannot draw the world. An up-to-date Chrome, Edge or Safari can, and so can a computer: send the link there.'}
        </p>
      </div>
    );
  }
  return (
    <>
      <Link to="/register" className={s.play}>
        <span>Play free</span>
        <Icon name="chevronRight" />
      </Link>
      {touch && <p className={s.onItsSide}>On a phone or a tablet you play with the screen on its side.</p>}
    </>
  );
}

/** The trailer once its file is there: a server without it answers with the page itself or a 404, and neither is a film. */
function Trailer() {
  const [there, setThere] = useState(false);
  useEffect(() => {
    let on = true;
    fetch(TRAILER.src, { method: 'HEAD' })
      .then((r) => { if (on) setThere(r.ok && (r.headers.get('content-type') ?? '').startsWith('video/')); })
      .catch(() => undefined);
    return () => { on = false; };
  }, []);
  if (!there) return null;
  return (
    <section className={s.trailer} aria-labelledby="landing-trailer" data-testid="landing-trailer">
      <h2 id="landing-trailer" className={s.heading}>
        The trailer
      </h2>
      <video className={s.film} controls playsInline preload="none" poster={srcOf(HERO)}>
        <source src={TRAILER.src} type={TRAILER.type} />
      </video>
    </section>
  );
}

function Words({ id, title, children, className }: { readonly id: string; readonly title: string; readonly children: ReactNode; readonly className?: string | undefined }) {
  return (
    <div className={cx(s.words, className)}>
      <h2 id={id} className={s.heading}>
        {title}
      </h2>
      {children}
    </div>
  );
}

export function LandingPage() {
  const page = useRef<HTMLDivElement>(null);
  const here = useCanPlayHere();
  const { touch } = useTouchView();
  // the page scrolls in its own box (the document never does), so the box takes the focus: Space, Page Down and the arrows work at once
  useEffect(() => page.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={page} className={s.page} tabIndex={-1} data-testid="landing">
      <header className={s.hero}>
        <picture>
          <source media="(max-aspect-ratio: 1/1)" srcSet={srcSet(HERO_TALL)} sizes="100vw" width={HERO_TALL.w} height={HERO_TALL.h} />
          <img className={s.heroShot} src={srcOf(HERO)} srcSet={srcSet(HERO)} sizes="100vw" width={HERO.w} height={HERO.h} alt={HERO.alt} fetchPriority="high" />
        </picture>
        <div className={s.top}>
          <span className={s.logo}>
            <img className={s.mark} src="/icons/emblem.png" alt="" width={32} height={32} />
            Ewamon
          </span>
          {here && (
            <Link to="/login" className={s.login}>
              Log in
            </Link>
          )}
        </div>
        <div className={s.third}>
          <Locator zone="Mirevale" time="20:00" sky="Rain" />
          <h1 className={s.title}>
            <span className={s.line}>{DEX_TOTAL} Ewamon</span> <span className={s.line}>live out here</span>
          </h1>
          <div className={s.pitch}>
            <p className={s.lede}>
              Ewamon are creatures to catch, train and walk the roads with, in a world you share with everyone who is online. It runs in your
              browser and it is free.
            </p>
            <PlayLink />
          </div>
        </div>
      </header>

      <main>
        <Trailer />

        <section aria-labelledby="landing-explore">
          <Words id="landing-explore" title="Walk until the lamps come on" className={s.intro}>
            <p>
              Nine towns and eight routes, from the ash yards of Cinderhold to the snow on Skyrend Peak. A day lasts 48 minutes, and it is
              the same hour for everybody. On the coast road lives a snail that grows up to be a lighthouse.
            </p>
          </Words>
          <ul className={s.towns}>
            {TOWNS.map(({ picture, place }) => (
              <li key={picture.name} className={s.town}>
                <Shot p={picture} sizes="(max-width: 900px) 50vw, 36vw" />
                <Locator {...place} className={s.townPlace} />
              </li>
            ))}
          </ul>
        </section>

        <section className={s.split} aria-labelledby="landing-catch">
          <div className={s.pane}>
            <Shot p={CATCH} sizes="(max-width: 900px) 100vw, 66vw" />
          </div>
          <Words id="landing-catch" title="Look in the tall grass">
            <p>
              Wear a wild Ewamon down, throw an orb, and it can join your team of six. Some only come out after dark: Ash Route has Blotkit, but
              not before nightfall. The ring round the orb can be one you forged yourself.
            </p>
          </Words>
        </section>

        <section className={s.full} aria-labelledby="landing-battle">
          <Shot p={BATTLE} sizes="100vw" />
          <Words id="landing-battle" title="Pick a move, take the hit" className={s.over}>
            <p>
              Battles go turn by turn: wild Ewamon, trainers on the road, eight gym leaders, then the Champion. Some Ewamon can change form, once
              a battle. Every leader has a hall with a rule of its own: one floods, one goes dark. When you have had enough of the computer, fight
              other players for a rating, or in the weekly cup.
            </p>
          </Words>
        </section>

        <section className={cx(s.split, s.flip)} aria-labelledby="landing-raid">
          <div className={s.pane}>
            <Shot p={RAID} sizes="(max-width: 900px) 100vw, 66vw" />
          </div>
          <Words id="landing-raid" title="Bring three friends">
            <p>
              In a raid, up to four trainers face one giant, nine metres tall at the least. For three turns your own Ewamon can be a giant too.
              The Dreamrift is a different dungeon every day, for one to four. Between fights you can trade, chat or start a guild.
            </p>
          </Words>
        </section>

        <section className={s.full} aria-labelledby="landing-utopia">
          <Shot p={UTOPIA} sizes="100vw" />
          <Words id="landing-utopia" title="Fly over Ewa Utopia" className={s.over}>
            <p>
              Eleven regions of open land, once you have four badges. Ewamon graze, hunt and sleep here in plain sight, and some of them charge.
              Sneak up and aim your throw, or get on the back of your own: fifteen kinds carry you over land, eleven fly.
            </p>
          </Words>
        </section>

        <section className={s.chart} aria-labelledby="landing-chart">
          <h2 id="landing-chart" className={s.heading}>
            From 20&nbsp;cm to four metres
          </h2>
          <ul className={s.lineUp} tabIndex={0} aria-label="Nine Ewamon by height">
            {LINE_UP.map((c) => (
              <li key={c.id} className={s.creature}>
                <img className={s.body} style={cssVars({ '--m': c.heightM })} src={`${publicDir('/landing/')}lineup/${c.id}.webp`} width={c.w} height={c.h} alt="" loading="lazy" decoding="async" />
                <span className={s.name}>{c.name}</span>
                <span className={s.height}>{c.heightM < 1 ? `${Math.round(c.heightM * 100)} cm` : `${c.heightM} m`}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={s.extras} aria-label="Photo mode and controller">
          <div className={s.extra}>
            <figure className={s.print}>
              <Shot p={PHOTO} sizes="(max-width: 900px) 100vw, 60vw" />
            </figure>
            <Words id="landing-photo" title="Take the picture">
              <p>
                Photo mode clears the screen and hands you the camera. Change the hour, call the rain, and get your whole team to stand still for a
                second. Then save it.
              </p>
            </Words>
          </div>
          <div className={s.pad}>
            <p className={s.buttons} aria-hidden>
              {(['a', 'b', 'x', 'y'] as const).map((b) => <span key={b}><PadGlyph id={b} family="xbox" /></span>)}
              {(['a', 'b', 'x', 'y'] as const).map((b) => <span key={b}><PadGlyph id={b} family="playstation" /></span>)}
            </p>
            <Words id="landing-pad" title={touch ? 'Two thumbs, or a controller' : 'Or pick up a controller'}>
              <p>
                {touch
                  ? 'The left thumb walks, the right one does the rest. Or pair a controller: walking, battles and every menu work with one.'
                  : 'Walking, battles and every menu work with one. The keyboard is only for typing.'}
              </p>
            </Words>
          </div>
        </section>

        <section aria-labelledby="landing-people">
          <Words id="landing-people" title="Say hello to people" className={s.intro}>
            <p>
              Everybody has something to tell you, and some of them need your help. In Marrowdig a Caldermole waits by the mine for somebody
              every day. In Stormrook all the clocks are slow. And in Vesperveil an old woman would like you to come to tea.
            </p>
          </Words>
        </section>

        <section className={s.end} aria-labelledby="landing-end">
          <ul className={s.starters} aria-hidden>
            {PARTNERS.map((c) => (
              <li key={c.id}>
                <img src={`${publicDir('/landing/')}lineup/${c.id}-big.webp`} width={c.w} height={c.h} alt="" loading="lazy" decoding="async" />
              </li>
            ))}
          </ul>
          <h2 id="landing-end" className={s.heading}>
            Glimfin, Bramblecub or Cindercap?
          </h2>
          <p>One of these three is your first partner, and follows you out of town.</p>
          <PlayLink />
        </section>
      </main>

      <footer className={s.foot}>
        <p>
          Ewamon Remastered is a school project and a non-commercial parody under fair use, made by fans. There are no purchases, ads or paid
          features. <Link to="/privacy">Privacy</Link>
        </p>
      </footer>
    </div>
  );
}
