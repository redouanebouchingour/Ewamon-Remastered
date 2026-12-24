/**
 * The one line on the loading screens: something of the world's own, never what the machine is doing. The same line stands from the
 * boot screen to the first frame; every later load (a road to another zone, the arena) takes the next one.
 */
export const LOADING_LINES: readonly string[] = [
  'The world is remembering where it put the road.',
  'One tree at a time. The world is remembering.',
  'Somebody is counting the stars again. There were more.',
  'The kettle is on in Mirevale. The soup is turnip.',
  'Nearly there. The road was here this morning.',
  'The noon light is a little greyer than last year. Mira wrote it down.',
  'The lamps are being lit, one by one. They start with the crooked one.',
  'Something in the tall grass has already heard you.',
];

let at = Math.floor(Math.random() * LOADING_LINES.length);

export const loadingLine = (): string => LOADING_LINES[at]!;

/** A new load begins: the next line. */
export function nextLoadingLine(): string {
  at = (at + 1) % LOADING_LINES.length;
  return loadingLine();
}
