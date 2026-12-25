import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from 'react';
import s from './Field.module.css';
import { cx } from './cx';
import { Icon } from './Icon';
import type { IconName } from './Icon';

export interface TextFieldProps {
  readonly label: string;
  readonly name?: string;
  readonly type?: 'text' | 'password' | 'email' | 'search' | 'number';
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onChange?: (v: string) => void;
  readonly placeholder?: string;
  /** field-specific error from the server/action (§20.9.1): rendered under the field */
  readonly error?: string | null;
  readonly hint?: ReactNode;
  readonly autoComplete?: string;
  readonly autoFocus?: boolean;
  readonly required?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
  /** show `n / max` once the length reaches this (§20.9.7 composer: visible from 250) */
  readonly counterFrom?: number;
  readonly icon?: IconName;
  readonly hideLabel?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly inputMode?: 'text' | 'numeric' | 'email' | 'search';
  /** a name to log in with, an address: the phone's keyboard leaves it as it is typed (no capital, no correction) */
  readonly verbatim?: boolean;
  /** the word on the Enter key of an on-screen keyboard */
  readonly enterKeyHint?: 'next' | 'go' | 'done' | 'search' | 'send';
  readonly pattern?: string;
  readonly min?: number;
  readonly max?: number;
}

export function TextField({
  label,
  name,
  type = 'text',
  value,
  defaultValue,
  onChange,
  placeholder,
  error = null,
  hint,
  autoComplete,
  autoFocus,
  required,
  minLength,
  maxLength,
  counterFrom,
  icon,
  hideLabel = false,
  disabled = false,
  className,
  inputMode,
  verbatim = false,
  enterKeyHint,
  pattern,
  min,
  max,
}: TextFieldProps) {
  const id = useId();
  const msgId = useId();
  const length = value?.length ?? 0;
  const showCounter = counterFrom !== undefined && maxLength !== undefined && length >= counterFrom;
  return (
    <div data-testid="textfield" className={cx(s.field, error !== null && s.invalid, disabled && s.disabled, className)}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : s.label}>
        {label}
      </label>
      <div className={s.control}>
        {icon !== undefined && <Icon name={icon} size="sm" className={s.icon} />}
        <input
          id={id}
          className={cx(s.input, icon !== undefined && s.withIcon)}
          name={name}
          type={type}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          inputMode={inputMode}
          autoCapitalize={verbatim ? 'none' : undefined}
          autoCorrect={verbatim ? 'off' : undefined}
          spellCheck={verbatim ? false : undefined}
          enterKeyHint={enterKeyHint}
          pattern={pattern}
          min={min}
          max={max}
          aria-invalid={error !== null || undefined}
          aria-describedby={error !== null || hint !== undefined ? msgId : undefined}
          onChange={onChange !== undefined ? (e: ChangeEvent<HTMLInputElement>) => onChange(e.currentTarget.value) : undefined}
        />
      </div>
      {(error !== null || hint !== undefined || showCounter) && (
        <div className={s.foot}>
          {error !== null ? (
            <p id={msgId} className={s.error} role="alert">
              {error}
            </p>
          ) : hint !== undefined ? (
            <p id={msgId} className={s.hint}>
              {hint}
            </p>
          ) : (
            <span />
          )}
          {showCounter && (
            <span className={cx(s.counter, length >= (maxLength ?? 0) && s.counterFull)}>
              {length} / {maxLength}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export interface SelectOption<V extends string> {
  readonly value: V;
  readonly label: string;
}

export interface SelectProps<V extends string> {
  readonly label: string;
  readonly value: V;
  readonly options: readonly SelectOption<V>[];
  readonly onChange: (v: V) => void;
  readonly hideLabel?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly name?: string;
}

export function Select<V extends string>({ label, value, options, onChange, hideLabel = false, disabled = false, className, name }: SelectProps<V>) {
  const id = useId();
  return (
    <div data-testid="select" className={cx(s.field, disabled && s.disabled, className)}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : s.label}>
        {label}
      </label>
      <div className={s.control}>
        <select id={id} name={name} className={cx(s.input, s.select)} value={value} disabled={disabled} onChange={(e) => onChange(e.currentTarget.value as V)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <Icon name="chevronDown" size="sm" className={s.chevron} />
      </div>
    </div>
  );
}

export interface SegmentedProps<V extends string> {
  readonly label: string;
  readonly value: V;
  readonly options: readonly SelectOption<V>[];
  readonly onChange: (v: V) => void;
  readonly className?: string;
  /** the arrows only move the focus; Enter, Space or a click chooses (a choice with consequences) */
  readonly manual?: boolean;
}

/**
 * A radio group drawn as one pill (tri-state reduced motion, battle text speed, DM policy). One tab stop: the arrows,
 * Home and End move the focus and the choice together (`manual`: the focus alone).
 */
export function Segmented<V extends string>({ label, value, options, onChange, className, manual = false }: SegmentedProps<V>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((o) => o.value === value);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    // from the focused segment: an owner may apply (or refuse) the choice late
    const i = Math.max(0, refs.current.findIndex((el) => el !== null && el === document.activeElement));
    const n = options.length;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    const o = options[next];
    if (o === undefined) return;
    e.preventDefault();
    if (!manual && o.value !== value) onChange(o.value);
    refs.current[next]?.focus();
  };
  return (
    <div data-testid="segmented" role="radiogroup" aria-label={label} className={cx(s.segmented, className)} onKeyDown={onKeyDown}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === selected}
          tabIndex={i === Math.max(0, selected) ? 0 : -1}
          className={cx(s.segment, i === selected && s.segmentOn)}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export interface StepperProps {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly onChange: (v: number) => void;
  readonly label: string;
  readonly className?: string;
}

/** Holding a stepper button: the wait before it repeats, then the pace. */
const HOLD_DELAY_MS = 400;
const HOLD_EVERY_MS = 70;

/**
 * Quantity 1..99 (§20.9.6). The field is typed in freely (empty or out of range for a moment): the owner always holds a
 * valid number, and blur or Enter puts that number back in the field. - and + repeat while held.
 */
export function Stepper({ value, min, max, onChange, label, className }: StepperProps) {
  const clamp = (v: number): number => Math.min(max, Math.max(min, Math.round(v)));
  /** the text being typed; null shows the value */
  const [draft, setDraft] = useState<string | null>(null);
  const step = (dir: 1 | -1): boolean => {
    const next = clamp(value + dir);
    setDraft(null);
    if (next === value) return false;
    onChange(next);
    return true;
  };
  // the hold timer always steps from the last render's value
  const latest = useRef(step);
  latest.current = step;
  const stop = useRef<(() => void) | null>(null);
  /** a hold that repeated already counted: its closing click does not */
  const repeated = useRef(false);
  useEffect(() => () => stop.current?.(), []);

  const hold = (e: PointerEvent, dir: 1 | -1): void => {
    if (e.button > 0) return;
    stop.current?.();
    repeated.current = false;
    let timer = setTimeout(function tick() {
      repeated.current = true;
      if (latest.current(dir)) timer = setTimeout(tick, HOLD_EVERY_MS);
      else stop.current?.();
    }, HOLD_DELAY_MS);
    // on the window: a button disabled at the limit gets no pointerup of its own
    const end = (): void => {
      clearTimeout(timer);
      for (const ev of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(ev, end);
      stop.current = null;
    };
    for (const ev of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev, end);
    stop.current = end;
  };
  const click = (e: MouseEvent, dir: 1 | -1): void => {
    // detail 0 is the keyboard
    if (repeated.current && e.detail !== 0) {
      repeated.current = false;
      return;
    }
    step(dir);
  };
  const button = (dir: 1 | -1) => (
    <button
      type="button"
      className={s.stepBtn}
      onPointerDown={(e) => hold(e, dir)}
      onPointerLeave={() => stop.current?.()}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => click(e, dir)}
      disabled={dir < 0 ? value <= min : value >= max}
      aria-label={`${dir < 0 ? 'Decrease' : 'Increase'} ${label}`}
    >
      <Icon name={dir < 0 ? 'minus' : 'plus'} size="sm" />
    </button>
  );
  return (
    <div data-testid="stepper" className={cx(s.stepper, className)} role="group" aria-label={label}>
      {button(-1)}
      <input
        className={s.stepInput}
        type="text"
        role="spinbutton"
        inputMode="numeric"
        autoComplete="off"
        value={draft ?? String(value)}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const text = e.currentTarget.value.replace(/\D/g, '');
          setDraft(text);
          if (text !== '') onChange(clamp(Number(text)));
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') setDraft(null);
          else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            step(e.key === 'ArrowUp' ? 1 : -1);
          }
        }}
      />
      {button(1)}
    </div>
  );
}

export function FormError({ children }: { readonly children: ReactNode }) {
  return (
    <p className={s.formError} role="alert">
      <Icon name="warn" size="sm" />
      <span>{children}</span>
    </p>
  );
}
