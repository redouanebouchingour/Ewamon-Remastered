/**
 * A text field over a value that commits late (a URL search param, a server query): the field shows every key at once,
 * the owner hears the text `ms` after the last one. A value changed from outside (Clear filters, Back) replaces the draft.
 */
import { useEffect, useRef, useState } from 'react';

export function useDraft(value: string, commit: (v: string) => void, ms = 120): readonly [string, (v: string) => void] {
  const [draft, setDraft] = useState(value);
  /** the last text the owner is known to have: ours once committed, theirs when it changes under us */
  const known = useRef(value);
  const latest = useRef(commit);
  latest.current = commit;
  useEffect(() => {
    // the owner may trim what it keeps: a space at the end is still being typed
    if (value === known.current || value === known.current.trim()) return;
    known.current = value;
    setDraft(value);
  }, [value]);
  useEffect(() => {
    if (draft === known.current) return undefined;
    const t = setTimeout(() => {
      known.current = draft;
      latest.current(draft);
    }, ms);
    return () => clearTimeout(t);
  }, [draft, ms]);
  return [draft, setDraft];
}
