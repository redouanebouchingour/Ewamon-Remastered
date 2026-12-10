export default async (c) => c.ev(`
  const out = {};
  for (const f of ['PartyScreen-DBKh7cBe.js', 'MapScreen-CD2VZfjE.js', 'DaycareScreen-DOwRfBEi.js']) {
    const t = performance.now(); await import('/assets/' + f); out[f] = +(performance.now() - t).toFixed(2);
  }
  return out;
`);
