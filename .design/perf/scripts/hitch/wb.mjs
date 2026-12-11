export default async (c) => c.ev(`return [...document.querySelectorAll('[aria-busy], [data-boot], [class*="WorldBoot"]')].map((e) => e.className + ' ' + (e.textContent || '').slice(0, 60));`);
