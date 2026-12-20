import type { SpecializationSelection } from '../types/mw';

export const SAVED_BUILDS_STORAGE_KEY = 'mw-saved-builds-v1';

export interface SavedBuild {
  id: string;
  name: string;
  shipId: string;
  slots: Record<string, string>;
  shipSpecs: number[];
  weaponSpecs: Record<string, number[]>;
  updatedAt: number;
}

const TIERS = ['t1', 't2', 't3'] as const;

export function encodeSpecSelection(selection?: SpecializationSelection): number[] {
  if (!selection || !Array.isArray(selection.skills)) return [];
  const encoded: number[] = [];
  for (const key of selection.skills) {
    const [bStr, tier] = key.split('-');
    const bIdx = Number(bStr);
    const tIdx = TIERS.indexOf(tier as (typeof TIERS)[number]);
    if (Number.isInteger(bIdx) && bIdx >= 0 && tIdx >= 0) {
      encoded.push(bIdx * 3 + tIdx);
    }
  }
  return Array.from(new Set(encoded)).sort((a, b) => a - b);
}

export function decodeSpecSelection(codes?: number[]): SpecializationSelection {
  if (!Array.isArray(codes) || codes.length === 0) {
    return { skills: [], roles: [] };
  }
  const skills: string[] = [];
  for (const code of codes) {
    if (!Number.isInteger(code) || code < 0) continue;
    const bIdx = Math.floor(code / 3);
    const tier = TIERS[code % 3];
    if (tier) {
      const key = `${bIdx}-${tier}`;
      if (!skills.includes(key)) skills.push(key);
    }
  }
  return { skills, roles: [] };
}

function isValidSavedBuild(value: unknown): value is SavedBuild {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.shipId === 'string' &&
    Boolean(v.slots && typeof v.slots === 'object' && !Array.isArray(v.slots)) &&
    Array.isArray(v.shipSpecs) &&
    Boolean(v.weaponSpecs && typeof v.weaponSpecs === 'object' && !Array.isArray(v.weaponSpecs)) &&
    typeof v.updatedAt === 'number'
  );
}

function readStorage(): SavedBuild[] {
  try {
    const raw = window.localStorage.getItem(SAVED_BUILDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidSavedBuild);
  } catch {
    return [];
  }
}

function writeStorage(builds: SavedBuild[]): void {
  try {
    window.localStorage.setItem(SAVED_BUILDS_STORAGE_KEY, JSON.stringify(builds));
  } catch {
    // Ignore quota or storage access errors
  }
}

export function generateBuildId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `build-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function getSavedBuilds(): SavedBuild[] {
  return readStorage().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveBuild(build: SavedBuild): SavedBuild[] {
  const existing = readStorage();
  const nextBuild: SavedBuild = {
    ...build,
    updatedAt: build.updatedAt || Date.now(),
  };
  const idx = existing.findIndex((b) => b.id === nextBuild.id);
  const updated =
    idx >= 0
      ? existing.map((b, i) => (i === idx ? nextBuild : b))
      : [nextBuild, ...existing];
  updated.sort((a, b) => b.updatedAt - a.updatedAt);
  writeStorage(updated);
  return updated;
}

export function deleteBuild(id: string): SavedBuild[] {
  const updated = readStorage()
    .filter((b) => b.id !== id)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  writeStorage(updated);
  return updated;
}
