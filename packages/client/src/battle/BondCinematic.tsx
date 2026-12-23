/**
 * The captions of a trainer's Majin / Tenjin transformation (bond.ts). The picture is the arena's own (render
 * `stage/transformation.ts`): this lays the film bars over it, the trainer's name while the band is raised, then the
 * form's name with the band's answer (REFUSED / HELD) as it stands in the light.
 *
 * Under reduced motion, and where the world draws no 3D sequence, the same captions stand over a still card that fades
 * from the creature's portrait to its form's. Decorative (aria-hidden): the battle log says what happened.
 */
import { cssVars } from '../ui/cssVars';
import type { CssVarMap } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { BOND_BURST_MS, BOND_CARD_MS, BOND_LAUNCH_MS, BOND_RELEASE_MS, BOND_STYLE, BOND_SWAP_MS, BOND_TOTAL_MS, bondPortraits, useBondStore } from './bond';
import type { BondCue } from './bond';
import { useHeldClock } from './heldClock';
import s from './BondCinematic.module.css';

function Captions({ cue }: { cue: BondCue }) {
  const st = BOND_STYLE[cue.kind];
  const total = cue.fx3d ? BOND_TOTAL_MS : BOND_CARD_MS;
  const ref = useHeldClock(cue.id, cue.clock, total, () => useBondStore.getState().clear(cue.id));
  const pics = bondPortraits(cue.speciesId, cue.form);
  const vars: CssVarMap = {
    '--launch': `${BOND_LAUNCH_MS}ms`,
    '--swap': `${BOND_SWAP_MS}ms`,
    '--burst': `${BOND_BURST_MS}ms`,
    '--leave': `${cue.fx3d ? BOND_RELEASE_MS : BOND_CARD_MS - 300}ms`,
    '--accent': st.palette.accent,
    '--deep': st.palette.deep,
    '--ink': st.palette.ink,
  };
  return (
    <div ref={ref} className={cx(s.root, cue.reduced && s.reduced)} style={cssVars(vars)} data-testid="bondcinematic" data-kind={cue.kind} data-side={cue.near ? 'near' : 'far'} data-fx={cue.fx3d ? '3d' : 'card'} aria-hidden="true">
      {!cue.fx3d && (
        <div className={s.card}>
          <img className={s.before} src={pics.before} alt="" draggable={false} />
          <img className={s.after} src={pics.after} alt="" draggable={false} />
        </div>
      )}
      <div className={cx(s.bar, s.top)} />
      <div className={cx(s.bar, s.bottom)} />
      <div className={s.trainer}>
        <span className={s.kicker}>{st.kicker}</span>
        <span className={s.who}>{cue.trainer}</span>
      </div>
      <div className={s.form}>
        <span className={s.stamp}>{cue.kind === 'tenjin' ? `${st.stamp} by ${cue.trainer}` : st.stamp}</span>
        <span className={s.name}>{cue.name}</span>
        <span className={s.kind}>{st.form}</span>
      </div>
    </div>
  );
}

export function BondCinematic() {
  const cue = useBondStore((st) => st.cue);
  return cue === null ? null : <Captions key={cue.id} cue={cue} />;
}
