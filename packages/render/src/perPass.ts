/**
 * A uniform every object reads alike: the hour, the wind, the fog, the fade before the camera (frame rate, 2026-12-24; IMPLEMENTATION-NOTES
 * "A frame on a laptop"). three keeps a uniform in each object's own buffer unless told otherwise: some thirty values were compared
 * for every draw, and one that changed was uploaded once per object. In the render group there is one copy per pass.
 * Not for a value that differs between two objects, or changes between two draws of one pass.
 */
import { renderGroup, sharedUniformGroup, uniform } from 'three/tsl';

const grouped = (group: unknown): typeof uniform =>
  ((value: unknown, type?: unknown) => (uniform as unknown as (v: unknown, t?: unknown) => { setGroup(g: unknown): unknown })(value, type).setGroup(group)) as unknown as typeof uniform;

export const passUniform: typeof uniform = grouped(renderGroup);

/**
 * A constant of one library material (its colour, tile size, wind): one copy per material and pass, however many objects wear it. three
 * shares a buffer between shaders that read the same uniform nodes, and every surface has nodes of its own.
 */
export const surfaceUniform: typeof uniform = grouped(sharedUniformGroup('ewaSurface', 0, 'render'));
