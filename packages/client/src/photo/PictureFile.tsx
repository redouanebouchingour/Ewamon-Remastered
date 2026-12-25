/** A finished picture as a file: save it, copy it, or hand it to the phone's own share sheet. It never goes anywhere by itself. */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../ui/Button';
import s from './PictureFile.module.css';

export interface PictureFileProps {
  readonly blob: Blob;
  readonly url: string;
  readonly name: string;
  /** the first time the player keeps it, whichever way */
  readonly onKept?: () => void;
  readonly children?: ReactNode;
}

const canCopy = (): boolean => typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write !== undefined;
const fileOf = (blob: Blob, name: string): File => new File([blob], name, { type: 'image/png' });
function canShare(blob: Blob, name: string): boolean {
  if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') return false;
  return navigator.canShare({ files: [fileOf(blob, name)] });
}

export function PictureFile({ blob, url, name, onKept, children }: PictureFileProps) {
  const [note, setNote] = useState('');
  const [kept, setKept] = useState(false);
  useEffect(() => { setNote(''); setKept(false); }, [url]);
  const done = (text: string): void => {
    setNote(text);
    if (!kept) onKept?.();
    setKept(true);
  };
  const save = (): void => {
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    done('Saved to your downloads.');
  };
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      done('Copied. Paste it anywhere.');
    } catch (_e) {
      setNote('The browser did not allow copying. Save it instead.');
    }
  };
  const share = async (): Promise<void> => {
    try {
      await navigator.share({ files: [fileOf(blob, name)], title: 'Ewamon' });
      done('');
    } catch (_e) {
      // the player closed the share sheet
    }
  };
  return (
    <>
      <div className={s.row}>
        <Button variant="primary" icon="arrowDown" onClick={save}>Save</Button>
        {canCopy() && <Button onClick={() => void copy()}>Copy</Button>}
        {canShare(blob, name) && <Button icon="send" onClick={() => void share()}>Share</Button>}
        {children}
      </div>
      <p className={s.note} role="status">{note}</p>
    </>
  );
}
