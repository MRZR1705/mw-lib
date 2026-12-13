#!/usr/bin/env node
/**
 * MW Command Hub — Fast Multi-Source "How to obtain" Backfill Script
 *
 * Uses mwstats.info's ?obtain=<slug>&page=<n> listing filters (9 items/page)
 * to collect EVERY acquisition source for all ships and weapons without
 * needing 1,300+ individual page requests.
 *
 * Features:
 *  - Strictly sequential (concurrency = 1) with polite delay (200-450ms)
 *  - Auto-pause 60s on HTTP 429 / 503
 *  - Checkpoint / Resume via scripts/cache-obtain.json
 *  - Only writes `howToObtain` into src/data/ships.json & src/data/weapons.json
 *    (leaves all stats, slots, images, and descriptions untouched)
 *
 * Usage:
 *   node scripts/backfill-obtain.mjs                (backfill ships + weapons)
 *   node scripts/backfill-obtain.mjs --ships-only   (backfill ships only)
 *   node scripts/backfill-obtain.mjs --weapons-only (backfill weapons only)
 *   node scripts/backfill-obtain.mjs --apply-only   (apply cached data to JSON)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://mwstats.info';
const CACHE_PATH = path.join(__dirname, 'cache-obtain.json');
const DATA_DIR = path.resolve(__dirname, '..', 'src', 'data');
const SHIPS_PATH = path.join(DATA_DIR, 'ships.json');
const WEAPONS_PATH = path.join(DATA_DIR, 'weapons.json');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SHIPS_ONLY = process.argv.includes('--ships-only');
const WEAPONS_ONLY = process.argv.includes('--weapons-only');
const APPLY_ONLY = process.argv.includes('--apply-only');

const LIST_SECTIONS = [
  { key: 'ships', path: '/ships', kind: 'ship' },
  { key: 'missile-battery', path: '/modules/missile-battery', kind: 'weapon' },
  { key: 'cannon', path: '/modules/cannon', kind: 'weapon' },
  { key: 'autocannon', path: '/modules/autocannon', kind: 'weapon' },
  { key: 'grenade-launcher', path: '/modules/grenade-launcher', kind: 'weapon' },
  { key: 'torpedo', path: '/modules/torpedo', kind: 'weapon' },
  { key: 'air-defence', path: '/modules/air-defence', kind: 'weapon' },
  { key: 'helicopter', path: '/aircraft/helicopter', kind: 'weapon' },
  { key: 'strike-fighter', path: '/aircraft/strike-fighter', kind: 'weapon' },
  { key: 'fighter', path: '/aircraft/fighter', kind: 'weapon' },
  { key: 'bomber', path: '/aircraft/bomber', kind: 'weapon' },
  { key: 'drone', path: '/aircraft/drone', kind: 'weapon' },
  { key: 'uuvs', path: '/uuvs', kind: 'weapon' },
];

const SLUG_TO_TYPE = {
  'shop-dollars': 'shop_dollar',
  'shop-gold': 'shop_gold',
  market: 'market',
  battlepass: 'battle_pass',
  vault: 'vault',
  'event-pass': 'event',
  'community-goal': 'event',
  'time-limited-event': 'event',
  'advent-calendar': 'event',
  gacha: 'gacha',
  lootbox: 'crate',
  bundle: 'bundle',
  'ranked-store': 'ranked',
  leaderboard: 'ranked',
};

const TYPE_SORT_ORDER = [
  'shop_dollar',
  'shop_gold',
  'market',
  'battle_pass',
  'vault',
  'bundle',
  'gacha',
  'crate',
  'event',
  'ranked',
  'ship_stock',
  'other',
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function politeDelay() {
  return Math.floor(200 + Math.random() * 250);
}

function parseSlug(url) {
  const clean = (url || '').split('?')[0].replace(/\/+$/, '');
  return clean.split('/').pop() || clean;
}

function inferType(slug, name) {
  if (SLUG_TO_TYPE[slug]) return SLUG_TO_TYPE[slug];
  const s = `${slug} ${name}`.toLowerCase();
  if (/\bvault\b/.test(s)) return 'vault';
  if (/\branked\b|\bleague\b|\bleaderboard\b/.test(s)) return 'ranked';
  if (/\bmarket\b|\bartcoin\b/.test(s)) return 'market';
  if (/\bbattle\s*pass\b|\bbattlepass\b/.test(s)) return 'battle_pass';
  if (/\bloot\s*box\b|\blootbox\b|\bcrate\b|\bcontainer\b/.test(s)) return 'crate';
  if (/\bgacha\b/.test(s)) return 'gacha';
  if (/\bbundle\b/.test(s)) return 'bundle';
  if (/\bevent\b|\badvent\b|\bcalendar\b|\bcommunity\s*goal\b/.test(s)) return 'event';
  if (/\bgold\b/.test(s)) return 'shop_gold';
  if (/\bdollar\b|\bshop\b/.test(s)) return 'shop_dollar';
  return 'other';
}

function sortMethods(methods) {
  return [...methods].sort((a, b) => {
    const ia = TYPE_SORT_ORDER.indexOf(a.type);
    const ib = TYPE_SORT_ORDER.indexOf(b.type);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
}

async function fetchHtml(url, maxRetries = 4) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (res.status === 429 || res.status === 503) {
        console.warn(`[RATE LIMIT] HTTP ${res.status} on ${url}. Pausing 60s (${attempt}/${maxRetries})...`);
        await sleep(60_000);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }

      const html = await res.text();
      await sleep(politeDelay());
      return html;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      console.warn(`[RETRY] ${err.message} on ${url} (${attempt}/${maxRetries})...`);
      await sleep(5_000);
    }
  }
  throw new Error(`Failed after ${maxRetries} retries: ${url}`);
}

function extractObtainFilters($) {
  const el = $('category-slide-mobile').first();
  if (!el.length) return [];
  try {
    const ctx = JSON.parse(el.attr('v-bind:context'));
    const all = ctx?.filters?.obtain?.all;
    return Array.isArray(all) ? all.filter((f) => f.slug && f.count > 0) : [];
  } catch {
    return [];
  }
}

function extractListContext($) {
  const el = $('ship-list, subsystem-list, aircraft-list, uuv-list').first();
  if (el.length) {
    try {
      return JSON.parse(el.attr('v-bind:context'))?.list || null;
    } catch {
      return null;
    }
  }
  // Fallback: any element with v-bind:context containing `"total"` and `"items"`
  let found = null;
  $('[v-bind\\:context]').each((_, node) => {
    if (found) return;
    const raw = $(node).attr('v-bind:context') || '';
    if (raw.includes('"total"') && raw.includes('"items"')) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed?.list && Array.isArray(parsed.list.items)) {
          found = parsed.list;
        }
      } catch {
        // ignore
      }
    }
  });
  return found;
}

function readCache() {
  if (!fs.existsSync(CACHE_PATH)) {
    return { doneSections: [], ships: {}, weapons: {} };
  }
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  } catch {
    return { doneSections: [], ships: {}, weapons: {} };
  }
}

function writeCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
}

function addMethod(map, itemId, method) {
  if (!map[itemId]) map[itemId] = [];
  const exists = map[itemId].some(
    (m) => m.type === method.type && m.label.toLowerCase() === method.label.toLowerCase()
  );
  if (!exists) {
    map[itemId].push(method);
  }
}

async function fetchSection(section, cache) {
  const targetMap = section.kind === 'ship' ? cache.ships : cache.weapons;
  const baseUrl = `${BASE_URL}${section.path}`;
  console.log(`\n=== [${section.key}] Fetching obtain filters from ${baseUrl} ===`);

  const firstHtml = await fetchHtml(baseUrl);
  const $first = load(firstHtml);
  const filters = extractObtainFilters($first);

  if (filters.length === 0) {
    console.warn(`[WARN] No obtain filters found on ${baseUrl}`);
    return;
  }

  let totalPages = 0;
  for (const f of filters) {
    const pages = Math.ceil(f.count / 9);
    totalPages += pages;
  }
  console.log(
    `Found ${filters.length} active obtain filters (${totalPages} pages total): ` +
      filters.map((f) => `${f.slug}=${f.count}`).join(', ')
  );

  let fetchedPages = 0;
  for (const f of filters) {
    const type = inferType(f.slug, f.name);
    const label = f.name;
    const expectedPages = Math.ceil(f.count / 9);

    for (let page = 1; page <= expectedPages; page++) {
      const pageUrl = `${baseUrl}?obtain=${encodeURIComponent(f.slug)}${page > 1 ? `&page=${page}` : ''}`;
      const html = await fetchHtml(pageUrl);
      const $ = load(html);
      const list = extractListContext($);
      const items = list?.items || [];

      for (const item of items) {
        const slug = parseSlug(item.url || '');
        if (!slug) continue;
        addMethod(targetMap, slug, { type, label });
      }

      fetchedPages++;
      if (items.length < 9) break;
    }

    process.stdout.write(`  [${section.key}] ${f.slug}: done (${fetchedPages}/${totalPages} pages)\n`);
  }

  if (!cache.doneSections.includes(section.key)) {
    cache.doneSections.push(section.key);
  }
  writeCache(cache);
  console.log(`[SAVED] Checkpoint saved after ${section.key}`);
}

function applyToJson(filePath, obtainMap, isWeapon = false) {
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let updated = 0;
  let multiCount = 0;

  for (const item of data) {
    const found = obtainMap[item.id];
    if (found && found.length > 0) {
      const methods = sortMethods(found).map((m) => {
        if (m.type === 'market' && item.marketPriceAC > 0) {
          return { ...m, detail: `${item.marketPriceAC.toLocaleString('en-US')} AC` };
        }
        return m;
      });
      item.howToObtain = methods;
      updated++;
      if (methods.length > 1) multiCount++;
    } else if (isWeapon && item.isLockedExclusive && !item.howToObtain) {
      item.howToObtain = [{ type: 'ship_stock', label: 'Ship Stock (Locked)' }];
    }
  }

  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  console.log(
    `[APPLY] ${path.basename(filePath)}: updated ${updated}/${data.length} items (${multiCount} with 2+ obtain sources)`
  );
}

async function main() {
  const cache = readCache();

  if (!APPLY_ONLY) {
    const sections = LIST_SECTIONS.filter((s) => {
      if (SHIPS_ONLY && s.kind !== 'ship') return false;
      if (WEAPONS_ONLY && s.kind !== 'weapon') return false;
      return true;
    });

    for (const section of sections) {
      if (cache.doneSections.includes(section.key)) {
        console.log(`[SKIP] ${section.key} already completed in cache`);
        continue;
      }
      await fetchSection(section, cache);
    }
  }

  if (!WEAPONS_ONLY) {
    applyToJson(SHIPS_PATH, cache.ships, false);
  }
  if (!SHIPS_ONLY) {
    applyToJson(WEAPONS_PATH, cache.weapons, true);
  }

  console.log('\nDone!');
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
