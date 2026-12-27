/**
 * The one line on the loading screens: something of the world's own, never what the machine is doing. The same line stands from the
 * boot screen to the first frame; every later load (a road to another zone, the arena) takes the next one.
 */
export const LOADING_LINES: readonly string[] = [
  'The world is made of memories. Give it a moment to remember.',
  'Every Ewamon in your Dex is safe. It can never be forgotten.',
  'In Skyrend somebody is counting the stars again.',
  'There is soup on the fire in Mirevale. It is turnip soup again.',
  'Nearly there. The road is just around the corner.',
  'The light at noon is a little greyer than last year. Mira wrote it down.',
  'Somebody is lighting the lamps in town, one by one.',
  'Something in the tall grass has already heard you.',
];

let at = Math.floor(Math.random() * LOADING_LINES.length);

export const loadingLine = (): string => LOADING_LINES[at]!;

/** A new load begins: the next line. */
export function nextLoadingLine(): string {
  at = (at + 1) % LOADING_LINES.length;
  return loadingLine();
}
