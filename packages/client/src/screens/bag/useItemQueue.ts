/**
 * Item uses from the open picker, sent one at a time: every `/item/use` answer carries whole counts, so two in flight
 * could land out of order. A refused use drops what waits behind it (the toast already says why).
 */
import { useEffect, useRef, useState } from 'react';
import type { ActionResult } from '../../app/actions';
import type { IntentFetcher } from '../shared';

interface Job {
  readonly item: string;
  readonly target: string;
  readonly qty: number;
}

export interface ItemQueue {
  add(job: Job): void;
  /** true while a use on this creature is waiting or in flight */
  busy(target: string): boolean;
  /** how many of this item the waiting uses will take */
  pending(item: string): number;
}

export function useItemQueue(fetcher: IntentFetcher): ItemQueue {
  const [jobs, setJobs] = useState<readonly Job[]>([]);
  const sent = useRef<{ readonly job: Job; readonly before: ActionResult | undefined } | null>(null);
  const head = jobs[0];

  useEffect(() => {
    if (!fetcher.idle || head === undefined) return;
    if (sent.current?.job !== head) {
      sent.current = { job: head, before: fetcher.result };
      fetcher.submit({ intent: 'useItem', ...head });
      return;
    }
    // idle with the old result: the submission has not started yet
    if (fetcher.result === sent.current.before) return;
    sent.current = null;
    setJobs((q) => (fetcher.result?.ok === true ? q.slice(1) : []));
  });

  return {
    add: (job) => setJobs((q) => [...q, job]),
    busy: (target) => jobs.some((j) => j.target === target),
    pending: (item) => jobs.reduce((n, j) => (j.item === item ? n + j.qty : n), 0),
  };
}
