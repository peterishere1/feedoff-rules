#!/usr/bin/env node
// Scroll-jump probe: scrolls the signed-in feed down then up with the filter engine on and
// reports every step where the post on screen moved by more than the wheel asked for.
// Structure only: numbers, never post text, usernames or screenshots.
// Usage: node scripts/probe-jump.mjs instagram   (session read from .state/<platform>.json)
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit, devices } from 'playwright';
import { applyFeedOff } from './lib/apply-rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const id = process.argv[2] || 'instagram';
const rules = JSON.parse(readFileSync(join(here, '../rules.json'), 'utf8'));
const state = JSON.parse(readFileSync(join(here, `../.state/${id}.json`), 'utf8'));
const URLS = { instagram: 'https://www.instagram.com/', x: 'https://x.com/home' };
const browser = await webkit.launch();
const context = await browser.newContext({ ...devices['iPhone 14'], locale: 'en-US', storageState: state });
if (!process.env.NO_FEEDOFF) await applyFeedOff(context, rules, id);
await context.addInitScript(() => {
  window.__hides = [];
  new MutationObserver((ms) => ms.forEach((m) => {
    const el = m.target, r = el.getBoundingClientRect();
    window.__hides.push({ to: el.getAttribute('data-feedoff-hidden'), from: m.oldValue, top: Math.round(r.top), h: Math.round(r.height), y: Math.round(scrollY) });
  })).observe(document.documentElement, { attributes: true, attributeOldValue: true, attributeFilter: ['data-feedoff-hidden'], subtree: true });
});
const page = await context.newPage();
await page.goto(URLS[id], { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch(() => {});
await page.waitForSelector('article', { timeout: 30_000 }).catch(() => {});
await page.waitForTimeout(4000);
const snap = () => page.evaluate(() => {
  const arts = [...document.querySelectorAll('article')];
  const pos = {};
  arts.forEach((a, i) => {
    if (a.hasAttribute('data-feedoff-hidden')) return;
    const l = a.querySelector("a[href*='/p/'], a[href*='/reel/'], a[href*='/status/']");
    const k = l ? l.getAttribute('href').slice(-14) : null; if (!k) return;
    const r = a.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) pos[k] = Math.round(r.top);
  });
  const hides = window.__hides.splice(0);
  return { y: Math.round(scrollY), H: document.documentElement.scrollHeight, n: arts.length, hidden: arts.filter((a) => a.hasAttribute('data-feedoff-hidden')).length, pos, hides, anchor: CSS.supports('overflow-anchor', 'auto') };
});
let prev = await snap();
console.log('start', JSON.stringify({ url: page.url().replace(/\?.*/, ''), n: prev.n, hidden: prev.hidden, anchorSupport: prev.anchor }));
const jumps = [];
const plan = [...Array(45).fill(500), ...Array(45).fill(-500)];
for (let i = 0; i < plan.length; i++) {
  await page.evaluate((d) => window.scrollBy(0, d), plan[i]);
  await page.waitForTimeout(450);
  const cur = await snap();
  const dy = cur.y - prev.y;
  const shared = Object.keys(cur.pos).filter((k) => k in prev.pos);
  const moved = shared.length ? cur.pos[shared[0]] - prev.pos[shared[0]] : null;
  // With no layout shift, a post moves by exactly minus the scroll delta.
  const shift = moved === null ? null : moved + dy;
  const row = { i, wheel: plan[i], dy, shift, n: cur.n, hidden: cur.hidden, hides: cur.hides.length, above: cur.hides.filter((h) => h.top < 0).length };
  if ((shift !== null && Math.abs(shift) > 40) || Math.abs(dy - plan[i]) > 120) { jumps.push({ ...row, detail: cur.hides.slice(0, 6) }); }
  prev = cur;
}
console.log('jumps', jumps.length);
jumps.forEach((j) => console.log(JSON.stringify(j)));
console.log('end', JSON.stringify({ y: prev.y, n: prev.n, hidden: prev.hidden }));
await browser.close();
