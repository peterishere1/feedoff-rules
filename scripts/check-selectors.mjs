#!/usr/bin/env node
// Nightly selector check: load each platform's mobile site in headless WebKit with an
// iPhone profile and assert every CSS selector in rules.json still matches something.
// Logged-in checks use a Playwright storage state passed via FEEDOFF_STATE_<PLATFORM>
// (JSON string) — without it, only logged-out pages are checked and login-only
// selectors are reported as "skipped", not failed.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { webkit, devices } from 'playwright';

const here = dirname(fileURLToPath(import.meta.url));
const rules = JSON.parse(readFileSync(join(here, '../rules.json'), 'utf8'));

// Pages to visit per platform and the toggles whose selectors should match there.
const PLAN = {
  instagram: {
    loginRequired: true,
    pages: [
      { url: 'https://www.instagram.com/', toggles: ['reels', 'suggested'], ready: 'article' },
      // Explore keeps its search box; only the grid under it is hidden.
      { url: 'https://www.instagram.com/explore/', toggles: ['explore'], ready: 'main input' },
    ],
  },
  youtube: {
    loginRequired: false,
    pages: [
      { url: 'https://m.youtube.com/', toggles: ['shorts', 'homefeed'] },
      { url: 'https://m.youtube.com/watch?v=dQw4w9WgXcQ', toggles: ['related', 'comments', 'ads'] },
    ],
  },
  x: {
    loginRequired: true,
    pages: [
      { url: 'https://x.com/home', toggles: ['extras'], ready: '[data-testid="primaryColumn"]' },
      { url: 'https://x.com/explore', toggles: ['trending'], ready: '[data-testid="primaryColumn"]', optional: ['trending'] },
    ],
  },
  reddit: {
    loginRequired: false,
    // Reddit answers datacenter IPs with a bot check; `ready` says what a real page must contain.
    pages: [{ url: 'https://www.reddit.com/r/popular/', toggles: ['ads', 'apppromo'], ready: 'shreddit-post' }],
  },
  facebook: {
    loginRequired: true,
    // Facebook's mobile site is container-based: the feed hide is path-scoped by fbHome, so only the Reels tab is checked here.
    pages: [{ url: 'https://www.facebook.com/', toggles: ['reels'], ready: "[data-type='vscroller']" }],
  },
  linkedin: {
    loginRequired: true,
    // Suggested connections live on the Network page and are always there. News arrives as a
    // notification card only some days, and the feed modules only exist on the older markup,
    // so those two are warnings, not failures.
    pages: [
      { url: 'https://www.linkedin.com/mynetwork/grow/', toggles: ['pymk'], ready: "[data-testid='lazy-column']" },
      { url: 'https://www.linkedin.com/notifications/', toggles: ['news'], ready: 'main', optional: ['news'] },
    ],
  },
};

const results = [];
const browser = await webkit.launch();
for (const [id, platform] of Object.entries(rules.platforms)) {
  const plan = PLAN[id];
  if (!plan) continue;
  const stateEnv = process.env[`FEEDOFF_STATE_${id.toUpperCase()}`];
  if (plan.loginRequired && !stateEnv) {
    results.push({ platform: id, status: 'skipped', reason: 'no login state provided' });
    continue;
  }
  const context = await browser.newContext({
    ...devices['iPhone 14'],
    storageState: stateEnv ? JSON.parse(stateEnv) : undefined,
  });
  const page = await context.newPage();
  for (const step of plan.pages) {
    await page.goto(step.url, { waitUntil: 'networkidle', timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(3000);
    // A signed-out session lands on a login page, which can contain the same containers as the real one.
    if (plan.loginRequired && /\/(login|uas\/login|authwall|checkpoint|signin|accounts\/login)(\/|$)/.test(new URL(page.url()).pathname)) {
      results.push({ platform: id, status: 'skipped', reason: `${step.url} redirected to a login page; login expired` });
      continue;
    }
    if (step.ready) {
      const ok = await page.locator(step.ready).count().catch(() => 0);
      if (!ok) {
        const title = await page.title().catch(() => '');
        results.push({ platform: id, status: 'skipped', reason: `${step.url} did not render (${title || 'no title'}); bot check or login expired` });
        continue;
      }
    }
    for (const toggleId of step.toggles) {
      const toggle = platform.toggles[toggleId];
      if (!toggle) continue;
      for (const selector of toggle.css) {
        let count = -1;
        // Some rules are scoped to a page by a class the app's own script sets (html.feedoff-explore …).
        // That script isn't running here, so test the rest of the selector on the page it is meant for.
        const live = selector.replace(/^html\.feedoff-[a-z-]+\s+/, '');
        try { count = await page.locator(live).count(); } catch (e) { count = -1; }
        const optional = (step.optional || []).includes(toggleId);
        results.push({ platform: id, toggle: toggleId, selector, url: step.url, count, optional, status: count > 0 ? 'ok' : count === 0 ? 'nomatch' : 'invalid' });
      }
    }
  }
  await context.close();
}
await browser.close();

mkdirSync(join(here, '../report'), { recursive: true });
writeFileSync(join(here, '../report/selectors.json'), JSON.stringify(results, null, 2));

let failed = 0;
for (const r of results) {
  const tag = r.status === 'ok' ? '✅' : r.status === 'skipped' ? '⏭' : '❌';
  if (r.status === 'nomatch' || r.status === 'invalid') failed++;
  console.log(`${tag} ${r.platform}${r.toggle ? '.' + r.toggle : ''} ${r.selector ?? r.reason} ${r.count ?? ''}`);
}
// A selector that matches nothing is a warning, not a hard failure: several selectors per
// toggle overlap on purpose. Fail only if an entire toggle has no matching selector.
const byToggle = {};
for (const r of results.filter((r) => r.selector && !r.optional)) {
  const k = `${r.platform}.${r.toggle}`;
  byToggle[k] = byToggle[k] || { ok: 0, total: 0 };
  byToggle[k].total++;
  if (r.status === 'ok') byToggle[k].ok++;
}
const dead = Object.entries(byToggle).filter(([, v]) => v.ok === 0);
if (dead.length) {
  console.error(`\nToggles with no live selector: ${dead.map(([k]) => k).join(', ')}`);
  process.exit(1);
}
console.log(`\n${failed} selector(s) matched nothing; every toggle still has at least one live selector.`);
