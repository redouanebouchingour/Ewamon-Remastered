/** "Show a friend" (`.design/companions.md` "The picture"): the page of one Ewamon as a picture, looked at before it is saved. Drawn on this machine. */
import { useEffect, useState } from 'react';
import type { CompanionBook } from '@ewa/protocol';
import { shinyPaletteOf } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { STAGE_LINE, countLine } from '../companion/book';
import type { BookPage } from '../companion/book';
import { species as speciesDef, speciesName, wornForm } from '../data/content';
import { thumbUrl } from '../data/thumbs';
import { albumKey, fromAlbum } from '../photo/album';
import { PictureFile } from '../photo/PictureFile';
import { metOn, pageFile, pageName } from '../photo/page';
import type { PageArt } from '../photo/page';
import { Modal } from '../ui/Modal';
import { Skeleton } from '../ui/Skeleton';
import s from './CreatureBookScreen.module.css';

/** The occasions, the best picture for a page first. */
const PICTURES = ['evolved', 'shiny', 'first', 'team'] as const;

async function load(url: string): Promise<HTMLImageElement | null> {
  const img = new Image();
  img.src = url;
  try { await img.decode(); return img; } catch (_e) { return null; }
}

async function artOf(c: CreatureInstance): Promise<PageArt> {
  const keys = PICTURES.map((k) => albumKey(c.id, k));
  const album = await fromAlbum(keys);
  const best = keys.map((k) => album.get(k)).find((b) => b !== undefined);
  const form = wornForm(c)?.id;
  const sprite = (form === undefined ? null : await load(thumbUrl(`${c.speciesId}_${form}`))) ?? (await load(thumbUrl(c.speciesId)));
  const pal = c.isShiny === true ? shinyPaletteOf(c.speciesId) : null;
  // the type's colour as the stylesheet has it (the colour-blind palettes change it)
  const probe = document.createElement('span');
  probe.dataset['type'] = speciesDef(c.speciesId)?.types[0] ?? 'Normal';
  document.body.append(probe);
  const colour = getComputedStyle(probe).getPropertyValue('--tc').trim() || '#4a4a52';
  probe.remove();
  return {
    picture: best === undefined ? null : await createImageBitmap(best).catch(() => null),
    sprite, colour, spriteFilter: pal === null ? '' : `hue-rotate(${pal.hue}deg) saturate(${pal.saturation}) brightness(${pal.lightness})`,
  };
}

export interface ShowFriendProps { readonly creature: CreatureInstance; readonly book: CompanionBook; readonly pages: readonly BookPage[]; readonly trainer: string; readonly onClose: () => void }

export function ShowFriend({ creature, book, pages, trainer, onClose }: ShowFriendProps) {
  const [file, setFile] = useState<{ readonly blob: Blob; readonly url: string } | null | 'failed'>(null);
  const kind = speciesName(creature.speciesId);
  const name = creature.nickname ?? kind;
  useEffect(() => {
    let on = true;
    let url = '';
    void artOf(creature)
      .then((art) => pageFile({
        name, species: creature.nickname == null ? null : kind, trainer, types: speciesDef(creature.speciesId)?.types ?? [], shiny: creature.isShiny === true,
        since: metOn(pages), between: STAGE_LINE[book.stage] ?? '', counts: countLine(book), pages,
      }, art))
      .catch(() => null)
      .then((blob) => {
        if (!on) return;
        if (blob === null) { setFile('failed'); return; }
        url = URL.createObjectURL(blob);
        setFile({ blob, url });
      });
    return () => { on = false; if (url !== '') URL.revokeObjectURL(url); };
  }, [creature, book, pages, trainer, name, kind]);
  return (
    <Modal open title={name.endsWith('s') ? `${name}’ page` : `${name}’s page`} size="md" onClose={onClose}>
      {file === 'failed' ? <p className={s.foot}>The page did not come out. Close it and try again.</p> : file === null ? <Skeleton shape="rows" count={4} label="Drawing the page" /> : (
        <div className={s.friend}>
          <img className={s.sheet} src={file.url} alt={`${name} on one page: its picture, how long you have been together and what happened`} data-testid="friend-page" />
          <div className={s.keep}>
            <p className={s.foot}>A picture for whoever you want to show it to. It is saved on this computer and goes nowhere by itself.</p>
            <PictureFile blob={file.blob} url={file.url} name={pageName(name)} />
          </div>
        </div>
      )}
    </Modal>
  );
}
