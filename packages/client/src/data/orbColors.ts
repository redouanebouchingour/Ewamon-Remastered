/**
 * The orbs' shell colours (the top half; the rest of the orb is white): Ewa Utopia's thrown orbs (`scene/throwDirector`)
 * and the battle catch (render "Battle catch") draw the same orb.
 */
export const ORB_COLOR: Readonly<Record<string, string>> = {
  aether_orb: '#c9b6ff', crest_orb: '#e7bf4f', dusk_orb: '#4f3f86', ember_orb: '#ff6a36', mythos_orb: '#b23a8c',
  phantom_orb: '#6a58d8', prism_orb: '#6fd0ff', spark_orb: '#e8443a', tide_orb: '#2f86d8', verdant_orb: '#4fae52',
};

/** An orb's shell colour (a spark orb's red for one this table does not know). */
export const orbColor = (id: string): string => ORB_COLOR[id] ?? '#e8443a';
