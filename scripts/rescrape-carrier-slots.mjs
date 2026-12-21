#!/usr/bin/env node
/**
 * Targeted slot re-scraper for the 42 affected ships:
 *   - Aircraft Carrier (26)
 *   - Assault Carrier (8)
 *   - Assault Landing Ship (8)
 *
 * Updates ONLY `slots` on those ships in scripts/cache-ships.json and
 * src/data/ships.json so manual shipClass fixes & stats are preserved.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://mwstats.info';
const SHIPS_CACHE_PATH = path.join(__dirname, 'cache-ships.json');
const SHIPS_DATA_PATH = path.resolve(__dirname, '..', 'src', 'data', 'ships.json');
const WEAPONS_DATA_PATH = path.resolve(__dirname, '..', 'src', 'data', 'weapons.json');

const TARGET_CLASSES = new Set([
  'Aircraft Carrier',
  'Assault Carrier',
  'Assault Landing Ship',
]);

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseSlug(url) {
  const clean = url.split('?')[0].replace(/\/+$/, '');
  return clean.split('/').pop() || clean;
}

function mapUrlToCategory(href) {
  if (href.includes('/missile-battery/')) return 'Missile';
  if (href.includes('/cannon/')) return 'Cannon';
  if (href.includes('/autocannon/')) return 'Autocannon';
  if (href.includes('/grenade-launcher/')) return 'Grenade Launcher';
  if (href.includes('/torpedo/')) return 'Torpedo';
  if (href.includes('/air-defence/')) return 'Air Defense';
  if (href.includes('/aircraft/helicopter/')) return 'Helicopter';
  if (href.includes('/aircraft/strike-fighter/')) return 'Strike Fighter';
  if (href.includes('/aircraft/fighter/')) return 'Fighter';
  if (href.includes('/aircraft/bomber/')) return 'Bomber';
  if (href.includes('/aircraft/drone/')) return 'Drone';
  if (href.includes('/uuvs/')) return 'Unmanned Vessel';
  return null;
}

function extractSlots(html, shipId) {
  const $ = load(html);
  const slots = [];
  const seen = new Set();

  $('a[href*="/modules/"], a[href*="/aircraft/"], a[href*="/uuvs/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const category = mapUrlToCategory(href);
    if (!category) return;

    const text = $(el).text().replace(/\s+/g, ' ').trim();
    const countMatch = text.match(/^(\d+)\s*X\b/i);
    if (!countMatch) return;

    const slotKey = `${href}-${text}-${slots.length}`;
    if (seen.has(slotKey)) return;
    seen.add(slotKey);

    slots.push({
      id: `${shipId}-slot-${slots.length + 1}`,
      category,
      count: Number(countMatch[1]),
      locked: /\blocked\b/i.test(text),
      defaultWeaponId: parseSlug(href),
    });
  });

  return slots;
}

async function fetchHtml(url, maxRetries = 4) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (res.status === 429 || res.status === 503) {
        console.warn(`[${res.status}] Rate-limited on ${url}, pausing 60s (attempt ${attempt})...`);
        await sleep(60000);
        continue;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await res.text();
    } catch (err) {
      if (attempt === maxRetries) throw err;
      const wait = 2000 * attempt;
      console.warn(`Retry ${attempt}/${maxRetries} for ${url}: ${err.message} (waiting ${wait}ms)`);
      await sleep(wait);
    }
  }
  throw new Error(`Failed after ${maxRetries} retries: ${url}`);
}

const ships = JSON.parse(fs.readFileSync(SHIPS_DATA_PATH, 'utf8'));
const cacheShips = JSON.parse(fs.readFileSync(SHIPS_CACHE_PATH, 'utf8'));
const weapons = JSON.parse(fs.readFileSync(WEAPONS_DATA_PATH, 'utf8'));
const weaponIds = new Set(weapons.map((w) => w.id));

const targets = ships.filter((s) => TARGET_CLASSES.has(s.shipClass));
console.log(`Re-scraping slots for ${targets.length} ships...`);

const updatedSlotsById = new Map();
const missingWeapons = [];
let failed = 0;

for (let i = 0; i < targets.length; i++) {
  const ship = targets[i];
  const url = `${BASE_URL}/ships/${ship.id}`;
  try {
    const html = await fetchHtml(url);
    const slots = extractSlots(html, ship.id);
    if (slots.length === 0) {
      console.warn(`[${i + 1}/${targets.length}] ${ship.name}: 0 slots extracted, keeping existing`);
    } else {
      updatedSlotsById.set(ship.id, slots);
      const newCount = slots.filter((sl) =>
        ['Strike Fighter', 'Fighter', 'Bomber', 'Drone', 'Unmanned Vessel'].includes(sl.category)
      ).length;
      for (const sl of slots) {
        if (!weaponIds.has(sl.defaultWeaponId)) {
          missingWeapons.push({ ship: ship.name, slot: sl });
        }
      }
      console.log(
        `[${i + 1}/${targets.length}] ${ship.name} (${ship.shipClass}): ${slots.length} slots (${newCount} aviation/UUV)`
      );
    }
  } catch (err) {
    failed++;
    console.error(`[${i + 1}/${targets.length}] FAILED ${ship.name} (${ship.id}): ${err.message}`);
  }

  if (i < targets.length - 1) {
    await sleep(600 + Math.floor(Math.random() * 600));
  }
}

// Apply updates cleanly to both ships.json and cache-ships.json
let shipsUpdated = 0;
for (const s of ships) {
  const next = updatedSlotsById.get(s.id);
  if (next) {
    s.slots = next;
    shipsUpdated++;
  }
}

let cacheUpdated = 0;
for (const s of cacheShips) {
  const next = updatedSlotsById.get(s.id);
  if (next) {
    s.slots = next;
    cacheUpdated++;
  }
}

fs.writeFileSync(SHIPS_DATA_PATH, JSON.stringify(ships, null, 2), 'utf8');
fs.writeFileSync(SHIPS_CACHE_PATH, JSON.stringify(cacheShips, null, 2), 'utf8');

console.log(`\nDone! Updated ${shipsUpdated} ships in ships.json and ${cacheUpdated} in cache-ships.json. Failed: ${failed}`);
if (missingWeapons.length > 0) {
  console.warn(`WARNING: ${missingWeapons.length} slots have defaultWeaponId not found in weapons.json:`);
  console.warn(JSON.stringify(missingWeapons, null, 2));
} else {
  console.log('All defaultWeaponId values exist in src/data/weapons.json.');
}

// Summary counts per category across all ships
const catCounts = {};
for (const s of ships) {
  for (const sl of s.slots || []) {
    catCounts[sl.category] = (catCounts[sl.category] || 0) + 1;
  }
}
console.log('Slot counts per category in src/data/ships.json:', JSON.stringify(catCounts, null, 2));
