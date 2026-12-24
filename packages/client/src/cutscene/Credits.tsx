/** The credits (SPEC §20.5.12): who walked with you and what you hold, then who made it. Holding or pressing any skip key ends them. */
import { useEffect } from 'react';
import { DEV_TEAM } from '@ewa/content';
import { species } from '../data/content';
import { thumbUrl } from '../data/thumbs';
import { currentWorld } from '../scene/worldHost';
import type { SceneAudio } from '../audio/sceneAudio';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { useCutsceneStore } from './state';
import s from './Credits.module.css';

const close = (): void => useCutsceneStore.getState().set({ credits: false });

const CAST: readonly (readonly [string, string])[] = [
  ['Prof. Wynn', 'who built the Attestor'], ['Sable', 'who read it'], ['Odile Varn', 'who fed people'], ['Elias Quill', 'who added a column'],
  ['Tamsin Reeve', 'the procedure'], ['Bram Hollis', 'who asked nicely'], ['Tam', 'whose hands remember'], ['Zeon', 'who held the name'],
];

export function Credits() {
  const party = useSessionStore((st) => st.inventory?.party ?? null);
  const progression = useSessionStore((st) => st.progression);
  const name = useSessionStore((st) => st.profile?.username ?? '');
  const badges = progression?.badges.length ?? 0;
  useEffect(() => {
    const audio = (currentWorld() as { readonly audio?: { readonly scene?: SceneAudio } } | null)?.audio?.scene;
    audio?.playMusic({ themeId: 'grove', stems: { base: 1, biome: 1 }, fadeMs: 2500 });
    const onKey = (e: KeyboardEvent): void => {
      if (e.repeat || !['Escape', 'Enter', 'Space'].includes(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      audio?.stopScene(1500);
    };
  }, []);
  return (
    <section className={s.root} role="dialog" aria-label="Credits" data-testid="credits" data-cutscene-overlay>
      <div className={s.roll} onAnimationEnd={(e) => { if (e.target === e.currentTarget) close(); }}>
        <h2 className={s.title}>Held in three places</h2>
        <p className={s.lead}>The world, a Champion, and {name}.</p>
        <ul className={s.party}>
          {(party ?? []).map((c) => (
            <li key={c.id} className={s.partner}>
              <img src={thumbUrl(c.speciesId)} alt="" draggable={false} />
              <span className={s.partnerName}>{c.nickname ?? species(c.speciesId)?.name}</span>
              <span className={s.level}>Level {c.level}</span>
            </li>
          ))}
        </ul>
        <p className={s.record}>{progression?.dexCaught.length ?? 0} species on record. {badges} {badges === 1 ? 'badge' : 'badges'}. One hedgerow.</p>
        <h3 className={s.head}>The people of Ewa</h3>
        <dl className={s.list}>
          {CAST.map(([who, what]) => (
            <div key={who} className={s.row}><dt>{who}</dt><dd>{what}</dd></div>
          ))}
        </dl>
        <h3 className={s.head}>Team Ewamon</h3>
        <ul className={s.names}>{DEV_TEAM.members.map((m) => <li key={m.npc.id}>{m.npc.name}</li>)}</ul>
        <h3 className={s.head}>Music and sound</h3>
        <p className={s.small}>Built from recordings their makers gave to everyone (CC0). Every name is in the audio credits under Settings.</p>
        <p className={s.last}>Go home when you're done here.</p>
      </div>
      <div className={s.skip}><Button size="sm" onClick={close}>Back to the world</Button></div>
    </section>
  );
}
