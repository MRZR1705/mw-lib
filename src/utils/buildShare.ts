import { SHIPS } from '../data/ships';
import { WEAPONS } from '../data/weapons';
import type {
  LoadoutSelection,
  Ship,
  SpecializationDefinition,
  SpecializationSelection,
  StatMode,
} from '../types/mw';
import { getDefaultLoadout } from './calculations';
import { encodeSpecSelection } from './savedBuilds';
import { findShipSpecialization, findWeaponSpecialization } from './specializations';

export interface BuildSharePayload {
  /** Only slots whose weapon differs from the ship's default/stock weapon */
  w?: Record<string, string>;
  /** Active ship specialization indices (omitted when empty) */
  ss?: number[];
  /** Active weapon specialization indices per slot (omitted when empty) */
  ws?: Record<string, number[]>;
}

export interface CreateBuildSharePayloadInput {
  ship: Ship;
  slots: LoadoutSelection;
  shipSpec?: SpecializationSelection;
  weaponSpecs?: Record<string, SpecializationSelection>;
  shipSpecsEncoded?: number[];
  weaponSpecsEncoded?: Record<string, number[]>;
}

export interface BuildShareUrlInput {
  shipId: string;
  statMode: StatMode;
  payload?: BuildSharePayload;
}

export interface ParsedCompactShare {
  statMode: StatMode;
  shipId: string;
  payload: BuildSharePayload;
}

/* -------------------------------------------------------------------------- */
/*  Deterministic FNV-1a 32-bit -> Base36 short hash + auto collision guard   */
/* -------------------------------------------------------------------------- */

function fnv1a32(str: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function hashToBase36(str: string, length: number): string {
  return fnv1a32(str).toString(36).padStart(length, '0').slice(-length);
}

function buildShortCodeTables(ids: string[]): {
  toCode: Map<string, string>;
  fromCode: Map<string, string>;
  codeLength: number;
} {
  for (const length of [4, 5, 6]) {
    const toCode = new Map<string, string>();
    const fromCode = new Map<string, string>();
    let collision = false;

    for (const id of ids) {
      const code = hashToBase36(id, length);
      if (fromCode.has(code) && fromCode.get(code) !== id) {
        collision = true;
        break;
      }
      toCode.set(id, code);
      fromCode.set(code, id);
    }

    if (!collision) {
      return { toCode, fromCode, codeLength: length };
    }
  }

  // Ultimate fallback (should never happen for this dataset)
  const toCode = new Map<string, string>();
  const fromCode = new Map<string, string>();
  for (const id of ids) {
    const code = hashToBase36(id, 7);
    toCode.set(id, code);
    fromCode.set(code, id);
  }
  return { toCode, fromCode, codeLength: 7 };
}

const SHIP_CODES = buildShortCodeTables(SHIPS.map((s) => s.id));
const WEAPON_CODES = buildShortCodeTables(WEAPONS.map((w) => w.id));
const VALID_WEAPON_IDS = new Set(WEAPONS.map((w) => w.id));
const WEAPON_BY_ID = new Map(WEAPONS.map((w) => [w.id, w]));

export function getShipCode(shipId: string): string {
  return SHIP_CODES.toCode.get(shipId) ?? hashToBase36(shipId, SHIP_CODES.codeLength);
}

export function resolveShipIdFromCode(code: string): string | null {
  return SHIP_CODES.fromCode.get(code) ?? null;
}

export function getWeaponCode(weaponId: string): string {
  return WEAPON_CODES.toCode.get(weaponId) ?? hashToBase36(weaponId, WEAPON_CODES.codeLength);
}

export function resolveWeaponIdFromCode(code: string): string | null {
  return WEAPON_CODES.fromCode.get(code) ?? null;
}

/* -------------------------------------------------------------------------- */
/*  Bitmask <-> specialization index array (Base36)                           */
/* -------------------------------------------------------------------------- */

export function encodeSpecMask(indices?: number[]): string {
  if (!Array.isArray(indices) || indices.length === 0) return '';
  let mask = 0;
  for (const idx of indices) {
    if (typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 31) {
      mask |= 1 << idx;
    }
  }
  return mask > 0 ? mask.toString(36) : '';
}

export function decodeSpecMask(
  maskStr: string | undefined,
  def: SpecializationDefinition | null
): number[] {
  if (!maskStr || !/^[0-9a-z]+$/i.test(maskStr)) return [];
  const mask = Number.parseInt(maskStr, 36);
  if (!Number.isFinite(mask) || mask <= 0) return [];
  const maxCode = def ? def.branches.length * 3 - 1 : 11;
  const result: number[] = [];
  for (let i = 0; i <= maxCode && i < 31; i++) {
    if ((mask & (1 << i)) !== 0) {
      result.push(i);
    }
  }
  return result;
}

/* -------------------------------------------------------------------------- */
/*  Legacy Base64URL helpers (backward compatibility for #builder?...&b=...)  */
/* -------------------------------------------------------------------------- */

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string | null {
  try {
    const cleaned = encoded.trim();
    if (!cleaned || !/^[A-Za-z0-9\-_]+$/.test(cleaned)) return null;
    const padded = cleaned.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

function filterValidSpecCodes(
  codes: unknown,
  def: SpecializationDefinition | null
): number[] {
  if (!Array.isArray(codes)) return [];
  const maxCode = def ? def.branches.length * 3 - 1 : 11;
  const result: number[] = [];
  for (const item of codes) {
    if (
      typeof item === 'number' &&
      Number.isInteger(item) &&
      item >= 0 &&
      item <= maxCode &&
      !result.includes(item)
    ) {
      result.push(item);
    }
  }
  return result.sort((a, b) => a - b);
}

/* -------------------------------------------------------------------------- */
/*  Diff payload builder                                                      */
/* -------------------------------------------------------------------------- */

export function createBuildSharePayload({
  ship,
  slots,
  shipSpec,
  weaponSpecs,
  shipSpecsEncoded,
  weaponSpecsEncoded,
}: CreateBuildSharePayloadInput): BuildSharePayload {
  const defaults = getDefaultLoadout(ship);
  const wDiff: Record<string, string> = {};

  for (const slot of ship.slots) {
    if (slot.locked) continue;
    const picked = slots[slot.id];
    if (picked && picked !== defaults[slot.id]) {
      wDiff[slot.id] = picked;
    }
  }

  const ss = (shipSpecsEncoded ?? encodeSpecSelection(shipSpec)).filter(
    (n) => Number.isInteger(n) && n >= 0
  );

  const ws: Record<string, number[]> = {};
  if (weaponSpecsEncoded) {
    for (const [slotId, codes] of Object.entries(weaponSpecsEncoded)) {
      if (Array.isArray(codes) && codes.length > 0) {
        ws[slotId] = Array.from(new Set(codes)).sort((a, b) => a - b);
      }
    }
  } else if (weaponSpecs) {
    for (const [slotId, sel] of Object.entries(weaponSpecs)) {
      const codes = encodeSpecSelection(sel);
      if (codes.length > 0) {
        ws[slotId] = codes;
      }
    }
  }

  const payload: BuildSharePayload = {};
  if (Object.keys(wDiff).length > 0) payload.w = wDiff;
  if (ss.length > 0) payload.ss = Array.from(new Set(ss)).sort((a, b) => a - b);
  if (Object.keys(ws).length > 0) payload.ws = ws;
  return payload;
}

export function isBuildPayloadEmpty(payload?: BuildSharePayload | null): boolean {
  if (!payload) return true;
  const hasW = Boolean(payload.w && Object.keys(payload.w).length > 0);
  const hasSs = Boolean(payload.ss && payload.ss.length > 0);
  const hasWs = Boolean(payload.ws && Object.keys(payload.ws).length > 0);
  return !hasW && !hasSs && !hasWs;
}

export function encodeBuildPayload(payload: BuildSharePayload): string {
  if (isBuildPayloadEmpty(payload)) return '';
  try {
    return toBase64Url(JSON.stringify(payload));
  } catch {
    return '';
  }
}

export function decodeBuildPayload(
  encoded: string | null | undefined,
  shipId?: string
): BuildSharePayload {
  if (!encoded) return {};
  const jsonText = fromBase64Url(encoded);
  if (!jsonText) return {};

  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    return {};
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const obj = raw as Record<string, unknown>;
  const ship = shipId ? SHIPS.find((s) => s.id === shipId) : undefined;
  const slotMap = ship ? new Map(ship.slots.map((sl) => [sl.id, sl])) : null;
  const payload: BuildSharePayload = {};

  if (obj.w && typeof obj.w === 'object' && !Array.isArray(obj.w)) {
    const validW: Record<string, string> = {};
    for (const [slotId, weaponId] of Object.entries(obj.w as Record<string, unknown>)) {
      if (typeof weaponId !== 'string' || !VALID_WEAPON_IDS.has(weaponId)) continue;
      if (slotMap) {
        const slot = slotMap.get(slotId);
        if (!slot || slot.locked) continue;
        const weapon = WEAPON_BY_ID.get(weaponId);
        if (!weapon || weapon.category !== slot.category) continue;
      }
      validW[slotId] = weaponId;
    }
    if (Object.keys(validW).length > 0) payload.w = validW;
  }

  if (Array.isArray(obj.ss)) {
    const shipSpecDef = ship
      ? findShipSpecialization(ship.id, ship.name, ship.shipClass)
      : null;
    const validSs = filterValidSpecCodes(obj.ss, shipSpecDef);
    if (validSs.length > 0) payload.ss = validSs;
  }

  if (obj.ws && typeof obj.ws === 'object' && !Array.isArray(obj.ws)) {
    const validWs: Record<string, number[]> = {};
    for (const [slotId, codes] of Object.entries(obj.ws as Record<string, unknown>)) {
      let weaponSpecDef: SpecializationDefinition | null = null;
      if (slotMap) {
        const slot = slotMap.get(slotId);
        if (!slot) continue;
        const activeWeaponId = payload.w?.[slotId] ?? slot.defaultWeaponId;
        const weapon = WEAPON_BY_ID.get(activeWeaponId);
        weaponSpecDef = weapon
          ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category)
          : null;
      }
      const validCodes = filterValidSpecCodes(codes, weaponSpecDef);
      if (validCodes.length > 0) validWs[slotId] = validCodes;
    }
    if (Object.keys(validWs).length > 0) payload.ws = validWs;
  }

  return payload;
}

/* -------------------------------------------------------------------------- */
/*  Compact #b/ format encoder & decoder                                      */
/*  #b/<stat>.<shipCode>[.<shipSpecMask>][/<slotEntry>,<slotEntry>,...]       */
/* -------------------------------------------------------------------------- */

export function buildCompactShareHash({
  shipId,
  statMode,
  payload,
}: BuildShareUrlInput): string {
  const ship = SHIPS.find((s) => s.id === shipId);
  const statChar = statMode === 'base' ? 'b' : 'm';
  const shipCode = getShipCode(shipId);
  const shipSpecMask = encodeSpecMask(payload?.ss);

  let header = `${statChar}.${shipCode}`;
  if (shipSpecMask) header += `.${shipSpecMask}`;

  const slotEntries: string[] = [];
  if (ship && payload) {
    ship.slots.forEach((slot, idx) => {
      const changedWeaponId = !slot.locked ? payload.w?.[slot.id] : undefined;
      const specMask = encodeSpecMask(payload.ws?.[slot.id]);
      if (!changedWeaponId && !specMask) return;

      const weaponCode = changedWeaponId ? getWeaponCode(changedWeaponId) : '';
      if (weaponCode && specMask) {
        slotEntries.push(`${idx}:${weaponCode}.${specMask}`);
      } else if (weaponCode) {
        slotEntries.push(`${idx}:${weaponCode}`);
      } else if (specMask) {
        slotEntries.push(`${idx}:.${specMask}`);
      }
    });
  }

  return slotEntries.length > 0 ? `#b/${header}/${slotEntries.join(',')}` : `#b/${header}`;
}

export function buildShareUrl(input: BuildShareUrlInput): string {
  const hash = buildCompactShareHash(input);
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';
  return `${base}${hash}`;
}

export function isCompactShareHash(hash: string): boolean {
  return hash.replace(/^#/, '').startsWith('b/');
}

export function parseCompactShareHash(hash: string): ParsedCompactShare | null {
  try {
    const raw = hash.replace(/^#/, '');
    if (!raw.startsWith('b/')) return null;

    const rest = raw.slice(2);
    if (!rest) return null;

    const slashIdx = rest.indexOf('/');
    const headerPart = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
    const slotsPart = slashIdx >= 0 ? rest.slice(slashIdx + 1) : '';

    const headerSegments = headerPart.split('.');
    if (headerSegments.length < 2) return null;

    const [statChar, shipCode, shipSpecMaskStr] = headerSegments;
    const statMode: StatMode = statChar === 'b' ? 'base' : 'max';
    const shipId = resolveShipIdFromCode(shipCode);
    if (!shipId) return null;

    const ship = SHIPS.find((s) => s.id === shipId);
    if (!ship) return null;

    const payload: BuildSharePayload = {};

    // Decode ship specialization bitmask
    if (shipSpecMaskStr) {
      const shipSpecDef = findShipSpecialization(ship.id, ship.name, ship.shipClass);
      const ss = decodeSpecMask(shipSpecMaskStr, shipSpecDef);
      if (ss.length > 0) payload.ss = ss;
    }

    // Decode slot entries: <idx>:<weaponCode>[.<mask>] or <idx>:.<mask>
    if (slotsPart) {
      const validW: Record<string, string> = {};
      const validWs: Record<string, number[]> = {};

      for (const entry of slotsPart.split(',')) {
        if (!entry) continue;
        const colonIdx = entry.indexOf(':');
        if (colonIdx <= 0) continue;

        const idxStr = entry.slice(0, colonIdx);
        if (!/^\d+$/.test(idxStr)) continue;
        const slotIdx = Number(idxStr);
        const slot = ship.slots[slotIdx];
        if (!slot) continue;

        const valPart = entry.slice(colonIdx + 1);
        if (!valPart) continue;

        const dotIdx = valPart.indexOf('.');
        const weaponCode = dotIdx >= 0 ? valPart.slice(0, dotIdx) : valPart;
        const weaponMaskStr = dotIdx >= 0 ? valPart.slice(dotIdx + 1) : '';

        if (weaponCode && !slot.locked) {
          const weaponId = resolveWeaponIdFromCode(weaponCode);
          if (weaponId) {
            const weapon = WEAPON_BY_ID.get(weaponId);
            if (weapon && weapon.category === slot.category) {
              validW[slot.id] = weaponId;
            }
          }
        }

        if (weaponMaskStr) {
          const activeWeaponId = validW[slot.id] ?? slot.defaultWeaponId;
          const weapon = WEAPON_BY_ID.get(activeWeaponId);
          const weaponSpecDef = weapon
            ? findWeaponSpecialization(weapon.id, weapon.name, weapon.category)
            : null;
          const ws = decodeSpecMask(weaponMaskStr, weaponSpecDef);
          if (ws.length > 0) {
            validWs[slot.id] = ws;
          }
        }
      }

      if (Object.keys(validW).length > 0) payload.w = validW;
      if (Object.keys(validWs).length > 0) payload.ws = validWs;
    }

    return { statMode, shipId, payload };
  } catch {
    return null;
  }
}
