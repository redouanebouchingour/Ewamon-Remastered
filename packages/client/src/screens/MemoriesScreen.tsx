/** `/play/memories` (SPEC §20.5.12): every scene the player has lived through, to watch again. */
import { useMemo } from 'react';
import { memoriesOf } from '../cutscene/memories';
import { requestScene } from '../cutscene/request';
import { useCutsceneStore } from '../cutscene/state';
import { hasSeen } from '../cutscene/seen';
import { storyFlagSet } from '../scene/dialogue';
import { navigateTo } from '../app/navigation';
import { toast } from '../state/notifications';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { useClosePanel } from './shared';
import s from './MemoriesScreen.module.css';

function watch(id: string): void {
  if (!requestScene(id)) toast('warn', 'The world is not ready yet.');
}

function credits(): void {
  navigateTo('/play');
  useCutsceneStore.getState().set({ credits: true });
}

export function MemoriesScreen() {
  const close = useClosePanel();
  const progression = useSessionStore((st) => st.progression);
  const groups = useMemo(() => memoriesOf(storyFlagSet(progression?.flags ?? [], progression?.badges ?? [])), [progression]);
  const met = groups.reduce((n, g) => n + g.scenes.length, 0);
  const all = groups.reduce((n, g) => n + g.total, 0);
  return (
    <Panel title="Memories" eyebrow="Scenes from your story" subtitle={`${met} of ${all} scenes seen. You can watch them again, and it changes nothing in your game.`} onClose={close} bodyClassName={s.screen}>
      {groups.filter((g) => g.scenes.length > 0).map((g) => (
        <section key={g.title} className={s.group} aria-label={g.title}>
          <header className={s.head}>
            <h3 className={s.title}>{g.title}</h3>
            <span className={s.count}>{g.scenes.length} / {g.total}</span>
          </header>
          <ul className={s.list}>
            {g.scenes.map((scene) => (
              <li key={scene.id}>
                <button type="button" className={s.row} onClick={() => watch(scene.id)} data-testid={`memory-${scene.id}`}>
                  <Icon name="play" size="sm" />
                  <span className={s.name}>{scene.title}</span>
                  <span className={s.recap}>{scene.recap}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {hasSeen('rift_edge') && <Button variant="secondary" className={s.credits} onClick={credits}>Credits</Button>}
    </Panel>
  );
}
