/**
 * Battle forms (`SpeciesDef.battleForm`, hollowmane's rage form; `battleForms`, ravatar's relic forms): which base stats a battler's atk / def / spd derive
 * from. Every stat path (projection, level-up, the damage formula, the confusion self-hit) reads them through here, so a
 * battler without a form — every battler of every species without one — computes exactly what it did before.
 */
import type { ActionError, BandKind, BattleFormDef, Battler, ContentIndex, MoveDef, Side, SpeciesDef, TypeName } from './types';

const NO_FORMS: readonly BattleFormDef[] = [];

/** Every battle form of the species: its `battleForms` (ravatar's relic forms), else its one `battleForm`, else none. */
export function formsOf(sp: SpeciesDef): readonly BattleFormDef[] {
  if (sp.battleForms !== undefined) return sp.battleForms;
  return sp.battleForm === undefined ? NO_FORMS : [sp.battleForm];
}

/** The species' battle form when the battler has changed into it this battle, else null. */
export function activeForm(sp: SpeciesDef, b: { readonly form?: string }): BattleFormDef | null {
  if (b.form === undefined) return null;
  const forms = formsOf(sp);
  for (let i = 0; i < forms.length; i++) if (forms[i]!.id === b.form) return forms[i]!;
  return null;
}

/**
 * The move a battler executes when it uses its known move `moveId`: the active form's signature move in place of the
 * move it replaces, else `moveId` itself.
 */
export function formMoveId(sp: SpeciesDef, b: { readonly form?: string }, moveId: string): string {
  const sig = activeForm(sp, b)?.signatureMove;
  return sig !== undefined && sig.replaces === moveId ? sig.move : moveId;
}

/**
 * The MoveDef a battler executes when it uses its known move `moveId`: `formMoveId`'s move, and for a `typeFromForm`
 * move held in a form, that form's `moveType` (else its first type); an `effectOnlyBaseForm` move drops its effect
 * while a form is held. Every other move is the content's MoveDef itself.
 */
export function formMove(content: ContentIndex, sp: SpeciesDef, b: { readonly form?: string }, moveId: string): MoveDef {
  const move = content.move(formMoveId(sp, b, moveId));
  if (move.typeFromForm !== true && move.effectOnlyBaseForm !== true) return move;
  const form = activeForm(sp, b);
  if (form === null) return move;
  const type = move.typeFromForm === true ? (form.moveType ?? (form.types ?? sp.types)[0]) : move.type;
  return { ...move, type, ...(move.effectOnlyBaseForm === true ? { effect: null } : {}) };
}

/**
 * The form a creature wears outside a battle: the relic form its held item opens on entering the field (a `heldItem`
 * form with no hp line, ravatar's Water / Earth / Fire / Air), else null. A form with a line (the Avatar State) or a
 * band waits for the battle. Read by the party screens, the follower and its field powers; never by the engine.
 */
export function heldForm(sp: SpeciesDef, heldItem: string | null | undefined): BattleFormDef | null {
  if (heldItem == null) return null;
  const forms = formsOf(sp);
  for (let i = 0; i < forms.length; i++) {
    const f = forms[i]!;
    if (f.heldItem === heldItem && f.hpBelowPct === undefined) return f;
  }
  return null;
}

/** The base atk / def / spd the battler's stats derive from: the active form's, else the species'. */
export function formBase(sp: SpeciesDef, b: { readonly form?: string }): { readonly baseAtk: number; readonly baseDef: number; readonly baseSpd: number } {
  return activeForm(sp, b) ?? sp;
}

/** The battler's types: the active form's when it names its own, else the species'. */
export function formTypes(sp: SpeciesDef, b: { readonly form?: string }): readonly TypeName[] {
  return activeForm(sp, b)?.types ?? sp.types;
}

/**
 * The hp line of a form: a Majin (or automatic) form opens below `hpBelowPct` % of max hp, a Tenjin form at or above it.
 * Integer math (hp * 100 vs maxHp * pct), exactly as the automatic change has always compared.
 */
export function formLineMet(f: BattleFormDef, b: { readonly creature: { readonly hp: number }; readonly maxHp: number }): boolean {
  // a relic form without a line opens on entering the field: its line is always met
  if (f.hpBelowPct === undefined) return true;
  const below = b.creature.hp * 100 < b.maxHp * f.hpBelowPct;
  return f.kind === 'tenjin' ? !below : below;
}

/**
 * The Majin / Tenjin forms of the species: its one `battleForm` with a `kind`, or (kelvyre, the species with both) the
 * `battleForms` entries with a `kind`, one Majin and one Tenjin. Empty for every other species.
 */
export function bandForms(sp: SpeciesDef): readonly BattleFormDef[] {
  const forms = formsOf(sp);
  if (forms.length === 1) return forms[0]!.kind === undefined ? NO_FORMS : forms;
  return forms.filter((f) => f.kind !== undefined);
}

/** The form kinds the species has (Majin first): one for most form species, both for kelvyre, none otherwise. */
export function formKinds(sp: SpeciesDef): readonly BandKind[] {
  const forms = bandForms(sp);
  const out: BandKind[] = [];
  if (forms.some((f) => f.kind === 'majin')) out.push('majin');
  if (forms.some((f) => f.kind === 'tenjin')) out.push('tenjin');
  return out;
}

/**
 * The form side `s`'s band opens for battler `b` (species `sp`) right now, or null: the first Majin / Tenjin form whose
 * band the side holds and whose hp line is met. A species with both forms therefore goes Majin below half and Tenjin
 * at or above it. A bandborn (hatched from a Majin and a Tenjin parent) also opens its one form with the other band, at
 * that band's line. Ignores whether the side has transformed already (see `transformError`).
 */
export function transformForm(s: Side, b: Battler, sp: SpeciesDef): BattleFormDef | null {
  const forms = bandForms(sp);
  const bands = s.bands ?? [];
  for (let i = 0; i < forms.length; i++) {
    const f = forms[i]!;
    if (bands.includes(f.kind!) && formLineMet(f, b)) return f;
  }
  if (b.creature.bandborn === true && forms.length === 1) {
    const f = forms[0]!;
    const other: BandKind = f.kind === 'majin' ? 'tenjin' : 'majin';
    if (bands.includes(other) && formLineMet({ ...f, kind: other }, b)) return f;
  }
  return null;
}

/**
 * Why side `s` cannot transform battler `b` (species `sp`) this turn, or null when it can: the species has a Majin /
 * Tenjin form, the side holds that band and has not transformed yet this battle, the battler is standing and not in
 * its form already, and the hp line is met (`transformForm`).
 */
export function transformError(s: Side, b: Battler, sp: SpeciesDef): ActionError | null {
  if (bandForms(sp).length === 0) return 'cannotTransform';
  if (s.transformed === true || b.form !== undefined || b.creature.hp <= 0) return 'cannotTransform';
  return transformForm(s, b, sp) === null ? 'cannotTransform' : null;
}

/**
 * The bands that can transform battler `b` (species `sp`): its forms' bands (both for kelvyre), and for a bandborn of
 * a one-form species the other band too.
 */
export function bandsFor(sp: SpeciesDef, b: { readonly creature: { readonly bandborn?: true } }): readonly BandKind[] {
  const kinds = formKinds(sp);
  if (kinds.length !== 1) return kinds;
  const k = kinds[0]!;
  return b.creature.bandborn === true ? [k, k === 'majin' ? 'tenjin' : 'majin'] : [k];
}

/** The Majin / Tenjin form of kind `k` the species has (for a bandborn answering the other band: its one form), else null. */
export function bandFormOf(sp: SpeciesDef, k: BandKind): BattleFormDef | null {
  const forms = bandForms(sp);
  return forms.find((f) => f.kind === k) ?? (forms.length === 1 ? forms[0]! : null);
}
