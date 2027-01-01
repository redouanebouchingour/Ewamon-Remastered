import { useState } from 'react';
import { arrivalLink } from '../net/arrival';
import { Button } from './Button';

/** Sends the front page's address to somewhere else: the phone's own share sheet, or the clipboard. */
export function SendLink({ className, children = 'Send the link' }: { readonly className?: string | undefined; readonly children?: string }) {
  const [copied, setCopied] = useState(false);
  const send = async (): Promise<void> => {
    const url = arrivalLink();
    try {
      if (typeof navigator.share === 'function') await navigator.share({ title: 'Ewamon Remastered', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
      }
    } catch (_e) {
      // the share sheet was closed, or the browser keeps its clipboard
    }
  };
  if (className !== undefined) {
    return (
      <button type="button" className={className} onClick={() => void send()}>
        <span aria-live="polite">{copied ? 'Link copied' : children}</span>
      </button>
    );
  }
  return (
    <Button variant="primary" size="lg" onClick={() => void send()}>
      {copied ? 'Link copied' : children}
    </Button>
  );
}
