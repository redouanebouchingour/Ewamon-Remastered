/**
 * What the landing page shows (`LandingPage.tsx`): its pictures, the height chart and the trailer's place.
 *
 * Every picture is the game's own renderer at `high`, without an interface, in `public/landing/<name>-<width>.avif`. The words under
 * a picture say where and when it was taken: retake the picture and the words together (client IMPLEMENTATION-NOTES "The landing page").
 */
import { publicDir } from '../data/publicUrl';

/** Content's count (landing.test); written here, or the page would bring all of content along to say one number. */
export const DEX_TOTAL = 191;

/** Put a film at one of these and the page shows it, under the hero; without a file there is no trailer on the page. */
export const TRAILER = { src: '/landing/trailer.mp4', type: 'video/mp4' } as const;

export interface Picture {
  readonly name: string;
  /** the widths on disk (px), smallest first; `w` x `h` is the shape */
  readonly widths: readonly number[];
  readonly w: number;
  readonly h: number;
  readonly alt: string;
}

export interface Place {
  readonly zone: string;
  readonly time: string;
  /** the weather, when there is any */
  readonly sky?: string;
}

export const srcSet = (p: Picture): string => p.widths.map((w) => `${publicDir('/landing/')}${p.name}-${w}.avif ${w}w`).join(', ');
/** what a browser without `srcset` gets, and what counts as the picture's address */
export const srcOf = (p: Picture): string => `${publicDir('/landing/')}${p.name}-${p.widths[Math.min(1, p.widths.length - 1)]}.avif`;

const wide = (name: string, alt: string): Picture => ({ name, widths: [800, 1280, 1920], w: 1920, h: 1080, alt });
const tall = (name: string, alt: string): Picture => ({ name, widths: [480, 900], w: 1080, h: 1350, alt });

export const HERO = wide('hero', 'A trainer and her small green Bramblecub, seen from behind, on a town square at dusk. It rains, and the windows are lit.');
export const HERO_TALL = tall('hero-tall', HERO.alt);

export const TOWNS: readonly { readonly picture: Picture; readonly place: Place }[] = [
  { picture: tall('skyrend', 'A trainer in a star robe and a white Slushpup before a shrine with red pillars and a great bell, under lines of prayer flags.'), place: { zone: 'Skyrend Peak', time: '09:30' } },
  { picture: tall('cinderhold', 'A trainer and a Cindercap look down a road between brick houses at sunset.'), place: { zone: 'Cinderhold', time: '18:45' } },
  { picture: tall('saltmourn', 'A trainer in an orange raincoat and a Glimfin on a wooden pier, a red and white lighthouse over the town.'), place: { zone: 'Saltmourn', time: '18:20' } },
  { picture: tall('vesperveil', 'A trainer and a Veilpup by a lamp at night, under a sky full of stars.'), place: { zone: 'Vesperveil', time: '22:30' } },
];

export const CATCH = wide('catch', 'A trainer and his Bramblecub in tall grass, a few steps from a wild Blossomsail.');
export const BATTLE = wide('battle', 'Raikitsune, a fox with a fan of orange tails, faces the blue Kykaiser in a stone ring.');
export const RAID = wide('raid', 'Four Ewamon in a row before a purple dragon that towers over the trees.');
export const UTOPIA = wide('utopia', 'A trainer rides a Hoarfrowl, a big white owl, over the trees and meadows of Ewa Utopia.');
export const PHOTO = wide('photo', 'Townsfolk and two small Ewamon on a square round an old tree.');

/** The height chart: the dex pictures at their true height beside each other, on one scale. `heightM` is content's (landing.test). */
export const LINE_UP: readonly { readonly id: string; readonly name: string; readonly heightM: number; readonly w: number; readonly h: number }[] = [
  { id: 'ampmite', name: 'Ampmite', heightM: 0.2, w: 106, h: 96 },
  { id: 'glimfin', name: 'Glimfin', heightM: 0.35, w: 146, h: 96 },
  { id: 'cindercap', name: 'Cindercap', heightM: 0.45, w: 101, h: 96 },
  { id: 'bramblecub', name: 'Bramblecub', heightM: 0.5, w: 146, h: 100 },
  { id: 'briarbear', name: 'Briarbear', heightM: 1.2, w: 315, h: 240 },
  { id: 'rexaloft', name: 'Rexaloft', heightM: 1.9, w: 380, h: 380 },
  { id: 'raikitsune', name: 'Raikitsune', heightM: 2.2, w: 509, h: 440 },
  { id: 'titanox', name: 'Titanox', heightM: 3.4, w: 764, h: 680 },
  { id: 'voidraxis', name: 'Voidraxis', heightM: 4, w: 711, h: 800 },
];

/** The three partners a new trainer chooses from (protocol STARTERS), big. */
export const PARTNERS = [
  { id: 'glimfin', w: 793, h: 520 },
  { id: 'bramblecub', w: 758, h: 520 },
  { id: 'cindercap', w: 546, h: 520 },
] as const;
