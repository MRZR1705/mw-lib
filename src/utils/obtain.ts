import type { ObtainMethod, ObtainSourceInput, ObtainSourceType } from '../types/mw';
import { formatNumber } from './calculations';

export interface ObtainSourceMeta {
  type: ObtainSourceType;
  defaultLabel: string;
  shortLabel: string;
}

export const OBTAIN_SOURCE_META: Record<ObtainSourceType, ObtainSourceMeta> = {
  shop_dollar: {
    type: 'shop_dollar',
    defaultLabel: 'Equipment Shop (Dollars)',
    shortLabel: 'Shop ($)',
  },
  shop_gold: {
    type: 'shop_gold',
    defaultLabel: 'Equipment Shop (Gold)',
    shortLabel: 'Shop (Gold)',
  },
  market: {
    type: 'market',
    defaultLabel: 'Market (Artcoin)',
    shortLabel: 'Market',
  },
  battle_pass: {
    type: 'battle_pass',
    defaultLabel: 'Battle Pass',
    shortLabel: 'Battle Pass',
  },
  vault: {
    type: 'vault',
    defaultLabel: 'Battle Pass Vault',
    shortLabel: 'Vault',
  },
  gacha: {
    type: 'gacha',
    defaultLabel: 'Gacha',
    shortLabel: 'Gacha',
  },
  crate: {
    type: 'crate',
    defaultLabel: 'Crate / Container',
    shortLabel: 'Crate',
  },
  bundle: {
    type: 'bundle',
    defaultLabel: 'Bundle / Special Offer',
    shortLabel: 'Bundle',
  },
  event: {
    type: 'event',
    defaultLabel: 'Event',
    shortLabel: 'Event',
  },
  ranked: {
    type: 'ranked',
    defaultLabel: 'Ranked Store',
    shortLabel: 'Ranked',
  },
  ship_stock: {
    type: 'ship_stock',
    defaultLabel: 'Ship Stock (Locked)',
    shortLabel: 'Ship Stock',
  },
  other: {
    type: 'other',
    defaultLabel: 'Other Source',
    shortLabel: 'Other',
  },
};

const VALID_TYPES = new Set<ObtainSourceType>(
  Object.keys(OBTAIN_SOURCE_META) as ObtainSourceType[]
);

/**
 * Maps arbitrary type strings or legacy source labels to a canonical ObtainSourceType.
 * Order of checks matters (e.g. "Battle Pass Vault" -> vault, "Ranked Store" -> ranked,
 * "Gold Shop" -> shop_gold).
 */
export function inferObtainType(raw: string): ObtainSourceType {
  const s = raw.trim().toLowerCase();
  if (!s) return 'other';

  if (VALID_TYPES.has(s as ObtainSourceType)) {
    return s as ObtainSourceType;
  }

  // Specific compound sources first
  if (/\bvault\b/.test(s)) return 'vault';
  if (/\branked\b|\bleague\b|\bleaderboard\b/.test(s)) return 'ranked';
  if (/\bship\s*stock\b|\bstock\b|\blocked\b|\bbuilt[-\s]?in\b|\bexclusive\b/.test(s)) {
    return 'ship_stock';
  }
  if (/\bmarket\b|\bartcoin\b|\bac\b/.test(s)) return 'market';
  if (/\bbattle\s*pass\b|\bvip\s*pass\b|\bpremium\s*pass\b|\bbp\b/.test(s)) {
    return 'battle_pass';
  }
  if (/\bloot\s*box\b|\bcrate\b|\bcontainer\b|\bbox\b|\bchest\b/.test(s)) return 'crate';
  if (/\bgacha\b|\blottery\b|\bspin\b|\bdraw\b/.test(s)) return 'gacha';
  if (/\bbundle\b|\boffer\b|\bpack\b|\bstore\s*pack\b|\bweb\s*shop\b/.test(s)) {
    return 'bundle';
  }
  if (
    /\bevent\b|\btournament\b|\bactivity\b|\blogin\b|\bchallenge\b|\breward\b|\badvent\b|\bcalendar\b|\bcommunity\s*goal\b/.test(
      s
    )
  ) {
    return 'event';
  }
  if (/\bgold\b/.test(s)) return 'shop_gold';
  if (/\bdollar\b|\bcash\b|\bshop\b|\bstore\b|\$/.test(s)) return 'shop_dollar';

  return 'other';
}

function normalizeStringEntry(raw: string): ObtainMethod | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const type = inferObtainType(trimmed);
  const meta = OBTAIN_SOURCE_META[type];

  // Extract optional parenthetical detail, e.g. "Event (Lunar New Year)" or "Shop ($15,000,000)"
  const parenMatch = trimmed.match(/^([^(]+)\(([^)]+)\)\s*$/);
  if (parenMatch) {
    const basePart = parenMatch[1].trim();
    const detailPart = parenMatch[2].trim();
    const label = basePart.length > 0 ? basePart : meta.defaultLabel;
    return {
      type,
      label,
      detail: detailPart || undefined,
    };
  }

  // If the string is just a generic keyword like "Shop" or "Market", use the clearer default label
  const isGenericKey =
    trimmed.toLowerCase() === type ||
    trimmed.toLowerCase() === meta.shortLabel.toLowerCase() ||
    trimmed.toLowerCase() === 'shop';

  return {
    type,
    label: isGenericKey ? meta.defaultLabel : trimmed,
  };
}

function normalizeObjectEntry(entry: Partial<ObtainMethod> & { type?: string }): ObtainMethod | null {
  const rawType = typeof entry.type === 'string' ? entry.type : '';
  const rawLabel = typeof entry.label === 'string' ? entry.label.trim() : '';
  const rawDetail = typeof entry.detail === 'string' ? entry.detail.trim() : undefined;

  if (!rawType && !rawLabel) return null;

  const type = rawType ? inferObtainType(rawType) : inferObtainType(rawLabel);
  const label = rawLabel || OBTAIN_SOURCE_META[type].defaultLabel;

  return {
    type,
    label,
    detail: rawDetail || undefined,
  };
}

export interface NormalizeObtainOptions {
  fallbackSource?: string;
  marketPriceAC?: number;
  isLockedExclusive?: boolean;
}

/**
 * Normalizes single-string legacy obtain values, single objects, or multi-source arrays
 * into a deduplicated ObtainMethod[] array.
 */
export function normalizeObtainMethods(
  input?: ObtainSourceInput | null,
  options?: NormalizeObtainOptions
): ObtainMethod[] {
  const rawList: Array<string | ObtainMethod> = [];

  if (Array.isArray(input)) {
    rawList.push(...input);
  } else if (typeof input === 'string') {
    const parts = input
      .split(/[,;|\n•]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    rawList.push(...parts);
  } else if (input && typeof input === 'object') {
    rawList.push(input);
  }

  // Fallback to legacy `source` string if structured field is absent/empty
  if (rawList.length === 0 && options?.fallbackSource) {
    const parts = options.fallbackSource
      .split(/[,;|\n•]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    rawList.push(...parts);
  }

  const normalized: ObtainMethod[] = [];
  const seen = new Set<string>();

  for (const item of rawList) {
    const method =
      typeof item === 'string'
        ? normalizeStringEntry(item)
        : normalizeObjectEntry(item);
    if (!method) continue;

    const dedupeKey = `${method.type}|${method.label.toLowerCase()}|${(method.detail ?? '').toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    normalized.push(method);
  }

  // Enrich with marketPriceAC if available
  const acPrice = options?.marketPriceAC;
  if (typeof acPrice === 'number' && acPrice > 0) {
    const formattedPrice = `${formatNumber(acPrice)} AC`;
    const existingMarket = normalized.find((m) => m.type === 'market');
    if (existingMarket) {
      if (!existingMarket.detail) {
        existingMarket.detail = formattedPrice;
      }
    } else {
      normalized.push({
        type: 'market',
        label: OBTAIN_SOURCE_META.market.defaultLabel,
        detail: formattedPrice,
      });
    }
  }

  // If still empty and marked locked exclusive, default to ship_stock
  if (normalized.length === 0 && options?.isLockedExclusive) {
    normalized.push({
      type: 'ship_stock',
      label: OBTAIN_SOURCE_META.ship_stock.defaultLabel,
    });
  }

  return normalized;
}

export function getItemObtainMethods(item: {
  source?: string;
  howToObtain?: ObtainSourceInput;
  obtain?: ObtainSourceInput;
  marketPriceAC?: number;
  isLockedExclusive?: boolean;
}): ObtainMethod[] {
  return normalizeObtainMethods(item.howToObtain ?? item.obtain, {
    fallbackSource: item.source,
    marketPriceAC: item.marketPriceAC,
    isLockedExclusive: item.isLockedExclusive,
  });
}
