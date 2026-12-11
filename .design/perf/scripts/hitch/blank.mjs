export default async ({ nav, sleep }) => { await nav('about:blank'); await sleep(2500); return 'blank'; };
