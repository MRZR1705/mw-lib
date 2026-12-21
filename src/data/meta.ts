/**
 * Data penanda Meta senjata (read-only, diedit manual tiap musim/patch).
 * Semua ID senjata divalidasi dari src/data/weapons.json.
 */

export const META_SEASON = 'Des 2026';

export const META_TAGS = {
  meta_s_plus: { labelId: 'Meta S+', labelEn: 'Meta S+', tone: 'orange' },
  meta_s: { labelId: 'Meta S', labelEn: 'Meta S', tone: 'amber' },
  recommended: { labelId: 'Rekomendasi', labelEn: 'Recommended', tone: 'yellow' },
  best_f2p: { labelId: 'Best F2P', labelEn: 'Best F2P', tone: 'emerald' },
  anti_flare: { labelId: 'Anti-Flare', labelEn: 'Anti-Flare', tone: 'violet' },
  anti_air: { labelId: 'Anti-Udara', labelEn: 'Anti-Air', tone: 'cyan' },
  anti_sub: { labelId: 'Anti-Sub', labelEn: 'Anti-Sub', tone: 'sky' },
  burst: { labelId: 'Burst Tinggi', labelEn: 'High Burst', tone: 'indigo' },
  fast_reload: { labelId: 'Reload Cepat', labelEn: 'Fast Reload', tone: 'teal' },
} as const;


export type MetaTagId = keyof typeof META_TAGS;
export type MetaTagTone = (typeof META_TAGS)[MetaTagId]['tone'];

export const META_WEAPONS: Record<string, MetaTagId[]> = {
  // =========================================================================
  //#region 1. Rudal (Missiles)
  // =========================================================================
  'df-12-3yejix4m': ['meta_s_plus', 'anti_flare', 'burst'], // DF-12
  'df-21d-14uzzdj7': ['meta_s_plus', 'burst'], // DF-21D
  'mgm-125-serpentfire-dr1f7ds8': ['meta_s', 'burst'], // MGM-125 Serpentfire
  'hcm-427xiraj': ['meta_s', 'anti_flare'], // HCM
  'atmaca-2468u0hc': ['meta_s', 'fast_reload'], // ATMACA
  'gabriel-v-7islu4b3': ['recommended', 'fast_reload'], // Gabriel V
  'scalp-naval-5m3xl1t9': ['best_f2p', 'recommended'], // SCALP Naval
  'brahmos-er-eieljgzn': ['recommended', 'burst'], // BrahMos ER
  'type-07-sum-a1ogg9ug': ['recommended', 'anti_sub'], // Type 07 SUM
  'yj-21e-3h4w8xif': ['best_f2p', 'burst'], // YJ-21E
  //#endregion

  // =========================================================================
  //#region 2. Meriam (Cannons)
  // =========================================================================
  'haiyang-shan-80v92uot': ['meta_s_plus', 'burst'], // Haiyang Shan
  'monarc-155-mm-ankvs2wc': ['meta_s', 'best_f2p', 'burst'], // MONARC (155 mm)
  'koalitsiya-f-152-mm-1tx4ryax': ['recommended', 'fast_reload'], // Koalitsiya-F (152 mm)
  'hpj-99-r-155-mm-5rwzvgrz': ['best_f2p', 'fast_reload'], // HPJ-99-R (155 mm)
  'gauss-cstp-130-mm-6758y3u0': ['meta_s', 'burst'], // Gauss-CSTP (130 mm)
  'a-390-perun-390-mm-d69qhbfl': ['recommended', 'burst'], // A-390 Perun (390 mm)
  //#endregion

  // =========================================================================
  //#region 3. Torpedo
  // =========================================================================
  'dtcn-f17-2f16jsjv': ['meta_s_plus', 'anti_sub', 'burst'], // DTCN F17
  'type-89b-533mm-9hus8z7o': ['meta_s', 'best_f2p', 'anti_sub'], // Type 89B (533mm)
  'uet-1-ichthyosaurus-c0oqgp1c': ['recommended', 'anti_sub'], // UET-1 Ichthyosaurus
  'f21-artemis-e-533-mm-dd7ihdll': ['recommended', 'anti_sub', 'fast_reload'], // F21 Artemis E (533 mm)
  '2m39-poseidon-7ic3tsg3': ['burst', 'anti_sub'], // 2M39 Poseidon
  //#endregion

  // =========================================================================
  //#region 4. Peluncur Granat (Grenade Launchers)
  // =========================================================================
  'rbu-2500-212-mm-5rwijgff': ['meta_s_plus', 'anti_sub', 'fast_reload'], // RBU-2500 (212 mm)
  'rur-5d-asroc-5lfvyth9': ['meta_s', 'anti_sub', 'burst'], // RUR-5D ASROC
  'm-270a2-mlrs-270-mm-4825d72h': ['meta_s', 'burst'], // M-270A2 MLRS (270 mm)
  'sws-mlrs-140-mm-99poiyck': ['recommended', 'fast_reload'], // SWS MLRS (140 mm)
  'b-100-300-mm-r4z2vp8s': ['best_f2p', 'anti_sub'], // B-100 (300 mm)
  //#endregion

  // =========================================================================
  //#region 5. Pertahanan Udara (AA)
  // =========================================================================
  'jrng-6-ciws-97kx4m5d': ['meta_s_plus', 'recommended'], // JRNG-6 CIWS
  'garpun-30mm-eq78clwp': ['meta_s', 'best_f2p'], // Garpun (30mm)
  'rim-162-essm-s-2xm0gbv1': ['meta_s', 'fast_reload'], // RIM-162 ESSM-S
  'aster-30r-1e8p5q56': ['meta_s', 'burst'], // Aster 30R
  'pegasus-4lo1o5l0': ['recommended', 'burst'], // Pegasus
  'hhq-9c-4ezgb6br': ['recommended', 'fast_reload'], // HHQ-9C
  //#endregion

  // =========================================================================
  //#region 6. Meriam Otomatis (Autocannons)
  // =========================================================================
  'rapidfire-40-mm-755d8qq9': ['meta_s_plus', 'best_f2p', 'fast_reload'], // RAPIDFire (40 mm)
  'rapidfire-lmm-ool4lipk': ['meta_s', 'fast_reload'], // RapidFire LMM
  'typhoon-mls-nlos-k4wtop6f': ['meta_s', 'burst'], // Typhoon MLS-NLOS
  'mu90-hard-kill-44z4olau': ['recommended', 'anti_sub'], // MU90 Hard Kill
  'type-12-kai-bh4k3r51': ['recommended', 'burst'], // Type 12 Kai
  //#endregion

  // =========================================================================
  //#region 7. Helikopter
  // =========================================================================
  'z-18f-bnuyggpr': ['meta_s_plus', 'anti_sub'], // Z-18F
  'ch-53e-super-stallion-cx5lbhku': ['meta_s', 'burst'], // CH-53E Super Stallion
  'mi-171shp-8fkmrbib': ['meta_s', 'burst'], // Mi-171ShP
  'fara-ct1c1c0z': ['recommended', 'fast_reload'], // FARA
  //#endregion

  // =========================================================================
  //#region 8. Pesawat & Drone (Strike Fighter / Fighter / Bomber / Drone)
  // =========================================================================
  // Strike Fighter
  'fb-111a-agk0peap': ['meta_s_plus', 'burst'], // FB-111A
  'jas-39-gripen-7280u7yb': ['meta_s', 'fast_reload'], // Jas 39 Gripen
  'su-39-88x0frw6': ['recommended', 'burst'], // Su-39
  'su-35s-flanker-e-bqf4xgpt': ['best_f2p', 'recommended'], // Su-35S Flanker-E
  // Fighter
  'p125-4p3d7x6h': ['meta_s', 'fast_reload'], // P.125
  'f-22-raptor-7k0btghv': ['best_f2p', 'recommended'], // F-22 Raptor
  // Bomber
  'b-2a-spirit-4yv4ga6r': ['meta_s_plus', 'burst'], // B-2A Spirit
  'tu-142m3m-bear-f-719lnke6': ['meta_s', 'anti_sub'], // Tu-142M3M Bear-F
  'xian-h-20-ayad1u0b': ['recommended', 'burst'], // Xian H-20
  // Drone
  'f-50u-3w06svw4': ['meta_s_plus', 'burst'], // F-50U
  'sp-12-sapsan-axk0p7mt': ['meta_s', 'fast_reload'], // SP-12 Sapsan
  'ch-4-rainbow-d66hzg40': ['recommended', 'best_f2p'], // CH-4 Rainbow
  //#endregion
};

export const META_TAG_LIST = Object.entries(META_TAGS) as Array<
  [MetaTagId, (typeof META_TAGS)[MetaTagId]]
>;

export const META_TIER_TAGS: readonly MetaTagId[] = ['meta_s_plus', 'meta_s'];

export function getWeaponMetaTags(weaponId: string): MetaTagId[] {
  return META_WEAPONS[weaponId] ?? [];
}

/**
 * Mengembalikan true hanya jika senjata memiliki tag tier Meta (meta_s_plus / meta_s).
 * Tag pendukung lain (Rekomendasi, Best F2P, Anti-Flare, dll.) tidak dihitung.
 */
export function isWeaponMeta(weaponId: string): boolean {
  const tags = getWeaponMetaTags(weaponId);
  return tags.some((tag) => META_TIER_TAGS.includes(tag));
}
