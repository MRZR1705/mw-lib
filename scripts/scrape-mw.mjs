#!/usr/bin/env node
/**
 * MW Command Hub — Ethical Sequential Scraper for mwstats.info
 *
 * Rules enforced:
 *  - Concurrency = 1 (strictly sequential HTTP requests)
 *  - Random delay 1–5 seconds after every page request
 *  - Latest Windows Chrome User-Agent header
 *  - Checkpoint & Resume every 5 items to scripts/cache-ships.json & scripts/cache-weapons.json
 *  - Auto-Pause 60 seconds on HTTP 429 or 503 before retrying
 *
 * Usage:
 *   node scripts/scrape-mw.mjs --test   (scrapes 5 ships + 5 weapons and prints JSON)
 *   node scripts/scrape-mw.mjs          (scrapes full catalog with checkpoint/resume)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_URL = 'https://mwstats.info';
const SHIPS_CACHE_PATH = path.join(__dirname, 'cache-ships.json');
const WEAPONS_CACHE_PATH = path.join(__dirname, 'cache-weapons.json');
const DATA_DIR = path.resolve(__dirname, '..', 'src', 'data');
const SHIPS_DATA_PATH = path.join(DATA_DIR, 'ships.json');
const WEAPONS_DATA_PATH = path.join(DATA_DIR, 'weapons.json');

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const IS_TEST = process.argv.includes('--test');

const MODULE_CATEGORIES = [
  { path: '/modules/missile-battery', category: 'Missile' },
  { path: '/modules/cannon', category: 'Cannon' },
  { path: '/modules/autocannon', category: 'Autocannon' },
  { path: '/modules/grenade-launcher', category: 'Grenade Launcher' },
  { path: '/modules/torpedo', category: 'Torpedo' },
  { path: '/modules/air-defence', category: 'Air Defense' },
  { path: '/aircraft/helicopter', category: 'Helicopter' },
  { path: '/aircraft/strike-fighter', category: 'Strike Fighter' },
  { path: '/aircraft/fighter', category: 'Fighter' },
  { path: '/aircraft/bomber', category: 'Bomber' },
  { path: '/aircraft/drone', category: 'Drone' },
  { path: '/uuvs', category: 'Unmanned Vessel' },
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomDelayMs() {
  return Math.floor(1000 + Math.random() * 4000); // 1000ms - 5000ms
}

async function fetchWithRetry(url, maxRetries = 4) {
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
        console.warn(
          `[RATE LIMIT] HTTP ${res.status} on ${url}. Auto-pausing for 60s (attempt ${attempt}/${maxRetries})...`
        );
        await sleep(60_000);
        continue;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status} fetching ${url}`);
      }

      const html = await res.text();
      const delay = randomDelayMs();
      console.log(`[OK] ${url} -> waiting ${(delay / 1000).toFixed(2)}s`);
      await sleep(delay);
      return html;
    } catch (err) {
      if (attempt === maxRetries) throw err;
      console.warn(
        `[NETWORK] ${err.message} on ${url}. Waiting 15s before retry (${attempt}/${maxRetries})...`
      );
      await sleep(15_000);
    }
  }

  throw new Error(`Failed after ${maxRetries} retries: ${url}`);
}

function readCache(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCache(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function parseTier(str) {
  const s = (str || '').trim().toUpperCase();
  if (s === 'III' || s === '3') return 3;
  if (s === 'II' || s === '2') return 2;
  return 1;
}

function parseRarity(str) {
  const s = (str || '').trim().toLowerCase();
  if (s.includes('legendary')) return 'Legendary';
  if (s.includes('epic')) return 'Epic';
  if (s.includes('rare')) return 'Rare';
  return 'Common';
}

function parseShipClass(str) {
  const s = (str || '').trim().toLowerCase();
  if (s.includes('assault landing')) return 'Assault Landing Ship';
  if (s.includes('assault carrier')) return 'Assault Carrier';
  if (s.includes('carrier')) return 'Aircraft Carrier';
  if (s.includes('battleship')) return 'Battleship';
  if (s.includes('cruiser')) return 'Cruiser';
  if (s.includes('frigate')) return 'Frigate';
  if (s.includes('corvette')) return 'Corvette';
  if (s.includes('submarine')) return 'Submarine';
  if (s.includes('ekranoplan')) return 'Ekranoplan';
  if (s.includes('hovercraft')) return 'Hovercraft';
  return 'Destroyer';
}

function parseSource(str, fallback = 'Shop') {
  const s = (str || '').toLowerCase();
  if (s.includes('market')) return 'Market';
  if (s.includes('battle pass') || s.includes('bp')) return 'Battle Pass';
  if (s.includes('gacha')) return 'Gacha';
  if (s.includes('bundle')) return 'Bundle';
  if (s.includes('shop')) return 'Shop';
  return fallback;
}

function inferObtainType(raw) {
  const s = (raw || '').trim().toLowerCase();
  if (/\bvault\b/.test(s)) return 'vault';
  if (/\branked\b|\bleague\b|\bleaderboard\b/.test(s)) return 'ranked';
  if (/\bship\s*stock\b|\blocked\b|\bbuilt[-\s]?in\b|\bexclusive\b/.test(s)) return 'ship_stock';
  if (/\bmarket\b|\bartcoin\b/.test(s)) return 'market';
  if (/\bbattle\s*pass\b|\bvip\s*pass\b|\bbp\b/.test(s)) return 'battle_pass';
  if (/\bloot\s*box\b|\bcrate\b|\bcontainer\b|\bbox\b/.test(s)) return 'crate';
  if (/\bgacha\b|\blottery\b|\bspin\b/.test(s)) return 'gacha';
  if (/\bbundle\b|\boffer\b|\bpack\b/.test(s)) return 'bundle';
  if (/\bevent\b|\btournament\b|\bchallenge\b|\badvent\b|\bcalendar\b|\bcommunity\s*goal\b/.test(s)) return 'event';
  if (/\bgold\b/.test(s)) return 'shop_gold';
  if (/\bdollar\b|\bcash\b|\bshop\b|\$/.test(s)) return 'shop_dollar';
  return 'other';
}

function parseHowToObtain($, fallbackText = '', marketPriceAC = 0, isLockedExclusive = false) {
  const results = [];
  const seen = new Set();

  const pushEntry = (label, detail) => {
    const cleanLabel = (label || '').replace(/\s+/g, ' ').trim();
    const cleanDetail = (detail || '').replace(/\s+/g, ' ').trim() || undefined;
    if (!cleanLabel) return;
    const type = inferObtainType(`${cleanLabel} ${cleanDetail || ''}`);
    const key = `${type}|${cleanLabel.toLowerCase()}|${(cleanDetail || '').toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    results.push(cleanDetail ? { type, label: cleanLabel, detail: cleanDetail } : { type, label: cleanLabel });
  };

  // Primary selector matching mwstats.info actual DOM: .obtain-via-icons .obtain-via-icon[data-tippy-content]
  $('.obtain-via-icons .obtain-via-icon').each((_, el) => {
    const $el = $(el);
    const tippy = ($el.attr('data-tippy-content') || $el.attr('title') || '').replace(/\s+/g, ' ').trim();
    const srText = $el.find('.sr-only').text().replace(/\s+/g, ' ').trim();
    const label = tippy || srText || $el.text().replace(/\s+/g, ' ').trim();
    if (label) {
      pushEntry(label);
    }
  });

  if (results.length === 0) {
    $('table tr').each((_, tr) => {
      const cells = $(tr).find('th, td');
      if (cells.length < 2) return;
      const header = $(cells[0]).text().replace(/\s+/g, ' ').trim().toLowerCase();
      if (!header.includes('how to obtain')) return;

      const valCell = $(cells[1]);
      const items = valCell.find('a, li, button, [data-tippy-content], [title], img[alt]');
      if (items.length > 0) {
        items.each((__, el) => {
          const $el = $(el);
          const tippy = ($el.attr('data-tippy-content') || $el.attr('title') || $el.attr('alt') || '')
            .replace(/\s+/g, ' ')
            .trim();
          const text = $el.text().replace(/\s+/g, ' ').trim();
          if (tippy && text && tippy.toLowerCase() !== text.toLowerCase()) {
            pushEntry(text, tippy);
          } else if (tippy || text) {
            pushEntry(tippy || text);
          }
        });
      }

      if (results.length === 0) {
        const cellText = valCell.text().replace(/\s+/g, ' ').trim();
        for (const part of cellText.split(/[,;|\n•]+/)) {
          pushEntry(part);
        }
      }
    });
  }

  if (results.length === 0 && fallbackText) {
    for (const part of fallbackText.split(/[,;|\n•]+/)) {
      pushEntry(part);
    }
  }

  if (marketPriceAC > 0) {
    const existingMarket = results.find((r) => r.type === 'market');
    const priceDetail = `${marketPriceAC.toLocaleString('en-US')} AC`;
    if (existingMarket) {
      if (!existingMarket.detail) existingMarket.detail = priceDetail;
    } else {
      pushEntry('Market', priceDetail);
    }
  }

  if (results.length === 0 && isLockedExclusive) {
    pushEntry('Ship Stock (Locked)');
  }

  return results;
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

function parseTableMeta($) {
  const meta = {};
  $('table tr').each((_, tr) => {
    const cells = $(tr)
      .find('th, td')
      .map((__, td) => $(td).text().replace(/\s+/g, ' ').trim())
      .get();
    if (cells.length >= 2) {
      meta[cells[0].toLowerCase()] = cells[1];
    }
  });
  return meta;
}

function parseShipPage(html, url) {
  const $ = load(html);
  const id = parseSlug(url);
  const fullTitle = $('h1').first().text().replace(/\s+/g, ' ').trim();
  const hullMatch = fullTitle.match(/\(([^)]+)\)\s*$/);
  const hullCode = hullMatch ? hullMatch[1].trim() : id.toUpperCase().slice(0, 8);
  const name = hullMatch ? fullTitle.replace(/\s*\([^)]+\)\s*$/, '').trim() : fullTitle;

  const meta = parseTableMeta($);
  const imageUrl =
    $('img')
      .map((_, el) => $(el).attr('src'))
      .get()
      .find((src) => src && !src.startsWith('data:') && src.includes('ship-composite')) ||
    undefined;

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    `${name} (${hullCode}) warship telemetry from MW Stats.`;

  // Extract base & max stats from <ship-statistics v-bind:context="...">
  let rawStats = {};
  const statEl = $('[v-bind\\:context]')
    .filter((_, el) => $(el).attr('v-bind:context')?.includes('"stats"'))
    .first();
  if (statEl.length) {
    try {
      const ctx = JSON.parse(statEl.attr('v-bind:context'));
      rawStats = ctx?.stats || {};
    } catch {
      rawStats = {};
    }
  }

  const getStat = (key, mode, decimals = 0) => {
    const val = rawStats?.[key]?.[mode]?.raw;
    if (typeof val !== 'number' || Number.isNaN(val)) return 0;
    return decimals > 0 ? Number(val.toFixed(decimals)) : Math.round(val);
  };

  // Extract weapon slots in exact order without merging
  const slots = [];
  const seenSlotElements = new Set();
  $('a[href*="/modules/"], a[href*="/aircraft/"], a[href*="/uuvs/"]').each((_, el) => {
    const href = $(el).attr('href') || '';
    const category = mapUrlToCategory(href);
    if (!category) return;

    const text = $(el).text().replace(/\s+/g, ' ').trim();
    const countMatch = text.match(/^(\d+)\s*X\b/i);
    if (!countMatch) return; // skip "View" or title-only links

    const slotKey = `${href}-${text}-${slots.length}`;
    if (seenSlotElements.has(slotKey)) return;
    seenSlotElements.add(slotKey);

    slots.push({
      id: `${id}-slot-${slots.length + 1}`,
      category,
      count: Number(countMatch[1]),
      locked: /\blocked\b/i.test(text),
      defaultWeaponId: parseSlug(href),
    });
  });

  const marketMatch = (meta['price'] || meta['market price'] || meta['buy price'] || '').match(/([\d\s\u2009\u00a0]+)\s*Artcoin/i);
  const marketPriceAC = marketMatch ? Number(marketMatch[1].replace(/[\s\u2009\u00a0]+/g, '')) : 0;

  const buildShipStats = (m) => ({
    hp: getStat('health', m),
    speed: getStat('speed', m, 2),
    maneuverability: getStat('maneuveringAbility', m, 1),
    radarRange: getStat('viewRange', m, 2),
    sonarRange: getStat('underwaterVisibility', m, 2),
    stealth: getStat('stealth', m),
    hasStealth: Boolean(rawStats?.hasStealth?.[m]?.raw),
    stealthRate: getStat('stealthRate', m, 2),
    oxygenCapacity: getStat('oxygenCapacity', m),
    carrierDeckResources: getStat('carrierDeckResources', m),
    surfaceVisibility: getStat('surfaceVisibility', m, 2),
    aerialVisibility: getStat('aerialVisibility', m, 2),
    underwaterVisibility: getStat('underwaterVisibility', m, 2),
    reconData: getStat('reconData', m, 1),
    movementPenalty: getStat('movementPenalty', m, 1),
    totalDpm: getStat('totalDpm', m),
    totalDpmSurface: getStat('totalDpmSurface', m),
    totalDpmAir: getStat('totalDpmAir', m),
    totalDpmUnderwater: getStat('totalDpmUnderwater', m),
    consumables: {
      damageControl: getStat('consumableDamageControl', m),
      countermeasures: getStat('consumableCountermeasures', m),
      ammoReserve: getStat('consumableAmmoReserve', m),
      smoke: getStat('consumableSmoke', m),
      electronicWarfare: getStat('consumableElectronicWarfare', m),
      engineBoost: getStat('consumableEngineBoost', m),
      torpedoCountermeasures: getStat('consumableTorpedoCountermeasures', m),
      oxygenReserve: getStat('consumableOxygenReserve', m),
    },
  });

  return {
    id,
    name,
    hullCode,
    shipClass: parseShipClass(meta['type']),
    tier: parseTier(meta['tier']),
    rarity: parseRarity(meta['rarity']),
    nation: meta['country'] || 'International',
    description,
    marketPriceAC,
    imageUrl,
    source: parseSource(meta['how to obtain'], 'Shop'),
    howToObtain: parseHowToObtain($, meta['how to obtain'], marketPriceAC, false),
    stats: {
      base: buildShipStats('base'),
      max: buildShipStats('max'),
    },
    slots,
  };
}

function parseWeaponPage(html, url, category) {
  const $ = load(html);
  const id = parseSlug(url);
  const name = $('h1').first().text().replace(/\s+/g, ' ').trim();
  const meta = parseTableMeta($);

  const imageUrl =
    $('img')
      .map((_, el) => $(el).attr('src'))
      .get()
      .find(
        (src) =>
          src &&
          !src.startsWith('data:') &&
          (src.includes('subsystem-composite') || src.includes('aircraft-composite'))
      ) || undefined;

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    `${name} (${category}) weapon telemetry from MW Stats.`;

  const isLockedExclusive =
    /exclusive|built-in|locked/i.test(meta['how to obtain'] || '') ||
    !meta['how to obtain'];

  const marketMatch = (meta['price'] || meta['market price'] || meta['buy price'] || '').match(/([\d\s\u2009\u00a0]+)\s*Artcoin/i);
  const marketPriceAC = marketMatch ? Number(marketMatch[1].replace(/[\s\u2009\u00a0]+/g, '')) : 0;

  const isAircraftOrUuv = [
    'Helicopter',
    'Strike Fighter',
    'Fighter',
    'Bomber',
    'Drone',
    'Unmanned Vessel',
  ].includes(category);

  let baseStats;
  let maxStats;
  let subWeapons;

  if (isAircraftOrUuv) {
    let rawStats = {};
    const statEl = $('[v-bind\\:context]')
      .filter((_, el) => $(el).attr('v-bind:context')?.includes('"stats"'))
      .first();
    if (statEl.length) {
      try {
        rawStats = JSON.parse(statEl.attr('v-bind:context'))?.stats || {};
      } catch {
        rawStats = {};
      }
    }
    const getH = (k, m, dec = 0) => {
      const v = rawStats?.[k]?.[m]?.raw;
      if (typeof v !== 'number' || Number.isNaN(v)) return 0;
      return dec > 0 ? Number(v.toFixed(dec)) : Math.round(v);
    };
    const buildAirMode = (m) => ({
      damage: getH('burstDamageBaseSurface', m) || getH('totalBurstDamage', m) || getH('health', m),
      burstDamage: getH('totalBurstDamage', m),
      dpm: getH('totalDpm', m),
      reload: getH('cooldown', m, 2) || 30,
      range: getH('viewRange', m, 2),
      projectileSpeed: getH('speedMax', m) || getH('speed', m),
      projectilesPerSalvo: Math.max(1, getH('squadronSize', m)),
      totalDamage: getH('totalDamage', m),
      unitHp: getH('health', m),
      afterburnerSpeed: getH('speedAfterburner', m),
      minSpeed: getH('speedMin', m),
      maneuverability: getH('maneuveringAbility', m, 1),
      squadronSize: getH('squadronSize', m),
      aviationReserve: getH('aviationReserve', m),
    });
    baseStats = buildAirMode('base');
    maxStats = buildAirMode('max');
  } else {
    let weaponsArr = [];
    const subEl = $('subsystem-statistics').first();
    if (subEl.length) {
      try {
        const ctx = JSON.parse(subEl.attr('v-bind:context'));
        weaponsArr = Array.isArray(ctx?.weapons) && ctx.weapons.length ? ctx.weapons : [{}];
      } catch {
        weaponsArr = [{}];
      }
    } else {
      weaponsArr = [{}];
    }

    const buildSubMode = (wObj, m) => {
      const getW = (k, dec = 0) => {
        const v = wObj?.[k]?.[m]?.raw;
        if (typeof v !== 'number' || Number.isNaN(v)) return 0;
        return dec > 0 ? Number(v.toFixed(dec)) : Math.round(v);
      };
      const getBool = (k) => Boolean(wObj?.[k]?.[m]?.raw);
      return {
        damage: getW('projectileDamage'),
        burstDamage: getW('burstDamage'),
        dpm: getW('dpm'),
        reload: getW('weaponReload', 2),
        range: getW('weaponFireRange', 2),
        projectileSpeed: getW('projectileSpeed'),
        projectilesPerSalvo: Math.max(
          1,
          (getW('weaponFireCount') || 1) * (getW('weaponLaunchCount') || 1)
        ),
        projectileStartSpeed: getW('projectileStartSpeed'),
        projectileAcceleration: getW('projectileAcceleration'),
        projectileHealth: getW('projectileHealth'),
        lockTime: getW('lockTimeMax', 2),
        ammoCount: getW('ammoCount'),
        clipSize: getW('weaponClipSize'),
        totalDamage: getW('totalDamage'),
        aoeDamage: getW('aoeDamage'),
        aoeRadius: getW('aoeDamageRadius', 2),
        criticalChance: getW('criticalDamageChance', 1),
        susceptibleToCountermeasures: getBool('susceptibleToCountermeasures'),
        guided: getBool('bulletGuidance'),
        minRange: getW('weaponMinFireRange', 2),
        recoil: getW('recoil', 2),
        accuracy: getW('accuracy', 2),
        projectileSpread: getW('projectileSpread', 2),
        fireRate: getW('weaponFireRate', 2),
        shotsInVolley: getW('weaponFireCount'),
        projectilesPerShot: getW('weaponLaunchCount'),
        launchDelay: getW('weaponLaunchDelayMax', 2),
        prepDelay: getW('weaponPreparingToFireDelayMax', 2),
        burstLength: getW('burstLength', 2),
        attackLength: getW('attackLength', 2),
        flightAltitude: getW('flightAltitude'),
        ricochet: getBool('projectileRicochet'),
        damageWithCrit: getW('projectileDamageWithCriticalDamage'),
      };
    };

    if (weaponsArr.length > 1) {
      subWeapons = weaponsArr.map((wObj, idx) => ({
        label: `Mode ${idx + 1}`,
        base: buildSubMode(wObj, 'base'),
        max: buildSubMode(wObj, 'max'),
      }));
      const primaryBase = subWeapons[0].base;
      const primaryMax = subWeapons[0].max;
      baseStats = {
        ...primaryBase,
        burstDamage: subWeapons.reduce((sum, sw) => sum + sw.base.burstDamage, 0),
        dpm: subWeapons.reduce((sum, sw) => sum + sw.base.dpm, 0),
        totalDamage: subWeapons.reduce((sum, sw) => sum + (sw.base.totalDamage || 0), 0),
      };
      maxStats = {
        ...primaryMax,
        burstDamage: subWeapons.reduce((sum, sw) => sum + sw.max.burstDamage, 0),
        dpm: subWeapons.reduce((sum, sw) => sum + sw.max.dpm, 0),
        totalDamage: subWeapons.reduce((sum, sw) => sum + (sw.max.totalDamage || 0), 0),
      };
    } else {
      baseStats = buildSubMode(weaponsArr[0], 'base');
      maxStats = buildSubMode(weaponsArr[0], 'max');
    }
  }

  return {
    id,
    name,
    category,
    tier: parseTier(meta['tier']),
    rarity: parseRarity(meta['rarity']),
    nation: meta['country'] || 'International',
    isLockedExclusive,
    description,
    marketPriceAC,
    imageUrl,
    source: isLockedExclusive ? 'Ship Stock' : parseSource(meta['how to obtain'], 'Shop'),
    howToObtain: parseHowToObtain($, meta['how to obtain'], marketPriceAC, isLockedExclusive),
    stats: {
      base: baseStats,
      max: maxStats,
    },
    ...(subWeapons ? { subWeapons } : {}),
  };
}

async function fetchSitemapUrls() {
  const xml = await fetchWithRetry(`${BASE_URL}/sitemap.xml`);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1].trim())
    .filter((u) => !u.includes('?'));
  return [...new Set(locs)];
}

async function collectShipUrls(limit, sitemapUrls) {
  const list = sitemapUrls.filter((u) => /^https:\/\/mwstats\.info\/ships\/[^/]+$/.test(u));
  return limit ? list.slice(0, limit) : list;
}

const CATEGORY_TO_PATH = Object.fromEntries(
  MODULE_CATEGORIES.map((m) => [m.category, m.path])
);

async function collectWeaponEntries(limitPerRun, ships = [], sitemapUrls = []) {
  const entries = [];
  const seen = new Set();

  for (const href of sitemapUrls) {
    const category = mapUrlToCategory(href);
    if (!category) continue;
    // Ensure it's a detail page (not the category index itself)
    const slug = parseSlug(href);
    if (!slug || href.endsWith('/uuvs')) continue;
    if (!seen.has(href)) {
      seen.add(href);
      entries.push({ url: href, category });
      if (limitPerRun && entries.length >= limitPerRun) {
        return entries;
      }
    }
  }

  // Also include any ship-slot weapons just in case any aren't in sitemap
  if (!limitPerRun) {
    for (const ship of ships) {
      for (const slot of ship.slots || []) {
        const modPath = CATEGORY_TO_PATH[slot.category];
        if (!modPath || !slot.defaultWeaponId) continue;
        const href = `${BASE_URL}${modPath}/${slot.defaultWeaponId}`;
        if (!seen.has(href)) {
          seen.add(href);
          entries.push({ url: href, category: slot.category });
        }
      }
    }
  }

  return entries;
}

async function main() {
  console.log(`=== MW Command Hub Scraper (${IS_TEST ? 'TEST MODE: 5 ships + 5 weapons' : 'FULL MODE'}) ===`);

  // 1. Load existing caches
  const cachedShips = readCache(SHIPS_CACHE_PATH);
  const shipMap = new Map(cachedShips.map((s) => [s.id, s]));
  console.log(`Loaded ${shipMap.size} cached ships.`);

  const cachedWeapons = readCache(WEAPONS_CACHE_PATH);
  const weaponMap = new Map(cachedWeapons.map((w) => [w.id, w]));
  console.log(`Loaded ${weaponMap.size} cached weapons.`);

  const sitemapUrls = await fetchSitemapUrls();
  console.log(`Loaded ${sitemapUrls.length} canonical URLs from sitemap.xml.`);

  // 2. Scrape Ships sequentially
  const shipUrls = await collectShipUrls(IS_TEST ? 5 : null, sitemapUrls);
  console.log(`Discovered ${shipUrls.length} ship URLs to process.`);

  let shipCounter = 0;
  for (const url of shipUrls) {
    const slug = parseSlug(url);
    if (!IS_TEST && shipMap.has(slug)) {
      console.log(`[SKIP] Ship already in cache: ${slug}`);
      continue;
    }

    const html = await fetchWithRetry(url);
    const shipObj = parseShipPage(html, url);
    shipMap.set(shipObj.id, shipObj);
    shipCounter++;

    if (shipCounter % 5 === 0) {
      writeCache(SHIPS_CACHE_PATH, [...shipMap.values()]);
      console.log(`[CHECKPOINT] Saved ${shipMap.size} ships to cache-ships.json`);
    }
  }
  writeCache(SHIPS_CACHE_PATH, [...shipMap.values()]);

  // 3. Scrape Weapons sequentially (sitemap + all ship-slot weapons)
  const weaponEntries = await collectWeaponEntries(IS_TEST ? 5 : null, [...shipMap.values()], sitemapUrls);
  console.log(`Discovered ${weaponEntries.length} weapon URLs to process.`);

  let weaponCounter = 0;
  for (const entry of weaponEntries) {
    const slug = parseSlug(entry.url);
    if (!IS_TEST && weaponMap.has(slug)) {
      console.log(`[SKIP] Weapon already in cache: ${slug}`);
      continue;
    }

    const html = await fetchWithRetry(entry.url);
    const weaponObj = parseWeaponPage(html, entry.url, entry.category);
    weaponMap.set(weaponObj.id, weaponObj);
    weaponCounter++;

    if (weaponCounter % 5 === 0) {
      writeCache(WEAPONS_CACHE_PATH, [...weaponMap.values()]);
      console.log(`[CHECKPOINT] Saved ${weaponMap.size} weapons to cache-weapons.json`);
    }
  }
  writeCache(WEAPONS_CACHE_PATH, [...weaponMap.values()]);

  if (IS_TEST) {
    const testShips = [...shipMap.values()].slice(0, 5);
    const testWeapons = [...weaponMap.values()].slice(0, 5);
    console.log('\n================ TEST OUTPUT: 5 SHIPS ================');
    console.log(JSON.stringify(testShips, null, 2));
    console.log('\n================ TEST OUTPUT: 5 WEAPONS ================');
    console.log(JSON.stringify(testWeapons, null, 2));
  } else {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    writeCache(SHIPS_DATA_PATH, [...shipMap.values()]);
    writeCache(WEAPONS_DATA_PATH, [...weaponMap.values()]);
    console.log(
      `\nDone! Total cached & exported to src/data/: ${shipMap.size} ships, ${weaponMap.size} weapons.`
    );
  }
}

main().catch((err) => {
  console.error('Scraper error:', err);
  process.exit(1);
});
