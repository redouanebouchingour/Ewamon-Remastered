import { go } from './lib.mjs';
export default async (c) => {
  const { ev, sleep, key, shot } = c;
  await go(c, '/play/dex');
  await sleep(2500);
  const r = await ev(`const lis = [...document.querySelectorAll('ol[aria-label="Dex entries"] > li')]; const h = lis.slice(0, 18).map((li) => Math.round(li.getBoundingClientRect().height)); const cv = getComputedStyle(lis[0]).contentVisibility; return { n: lis.length, h, cv };`);
  // scroll to the end and back: the tiles render when near
  await ev(`const ol = document.querySelector('ol[aria-label="Dex entries"]'); ol.lastElementChild.scrollIntoView(); return 1;`);
  await sleep(800);
  await shot('dex-bottom');
  const r2 = await ev(`const lis = [...document.querySelectorAll('ol[aria-label="Dex entries"] > li')]; return lis.slice(-6).map((li) => Math.round(li.getBoundingClientRect().height));`);
  await key('Escape');
  return { r, r2 };
};
