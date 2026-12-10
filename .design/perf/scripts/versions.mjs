// which materials bump their version every frame (three re-keys their render objects), and which RenderObjects report needsUpdate
export default async ({ ev, sleep }) => {
  return await ev(`
    const w = window.__ewaWorld;
    const r = w.renderer.renderer;
    const objs = r._objects;
    const stats = new Map();
    const orig = objs.get.bind(objs);
    const chainMapOf = (passId) => objs.getChainMap(passId);
    let frames = 0;
    objs.get = function (object, material, scene, camera, lightsNode, renderContext, clippingContext, passId) {
      const cm = chainMapOf(passId);
      const ro = cm.get([object, material, renderContext, lightsNode]);
      if (ro !== undefined) {
        const vMismatch = ro.version !== material.version;
        if (vMismatch) {
          const k = (material.name || material.type) + ' / ' + (object.name || object.type) + ' pass=' + (passId ?? '-');
          stats.set(k, (stats.get(k) ?? 0) + 1);
        }
      }
      return orig(object, material, scene, camera, lightsNode, renderContext, clippingContext, passId);
    };
    const t0 = performance.now();
    const calls0 = r.info.calls;
    await new Promise((res) => setTimeout(res, 3000));
    objs.get = orig;
    const secs = (performance.now() - t0) / 1000;
    return { secs, renderCallsPerSec: (r.info.calls - calls0) / secs, versionBumpsPerSec: [...stats].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, v]) => [k, Math.round(v / secs)]) };
  `);
};
