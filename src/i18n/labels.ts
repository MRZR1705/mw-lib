import type { Lang } from './LanguageContext';

const SHIP_CLASS_ID: Record<string, string> = {
  'Aircraft Carrier': 'Kapal Induk',
  'Assault Carrier': 'Kapal Induk Serbu',
  'Assault Landing Ship': 'Kapal Serbu Amfibi',
  Battleship: 'Kapal Tempur',
  Corvette: 'Korvet',
  Cruiser: 'Kapal Penjelajah',
  Destroyer: 'Kapal Perusak',
  Ekranoplan: 'Ekranoplan',
  Frigate: 'Fregat',
  Hovercraft: 'Hovercraft',
  Submarine: 'Kapal Selam',
};

const NATION_ID: Record<string, string> = {
  Australia: 'Australia',
  Austria: 'Austria',
  Brazil: 'Brasil',
  China: 'Tiongkok',
  'Czech Republic': 'Ceko',
  DPRK: 'Korea Utara',
  EU: 'Uni Eropa',
  Egypt: 'Mesir',
  France: 'Prancis',
  Germany: 'Jerman',
  India: 'India',
  Indonesia: 'Indonesia',
  Iran: 'Iran',
  Israel: 'Israel',
  Italy: 'Italia',
  Japan: 'Jepang',
  Mexico: 'Meksiko',
  Netherlands: 'Belanda',
  Norway: 'Norwegia',
  Pakistan: 'Pakistan',
  'Pan Spatial': 'Pan Spatial',
  Peru: 'Peru',
  Philippines: 'Filipina',
  Poland: 'Polandia',
  'Rodrigo Avella': 'Rodrigo Avella',
  Russia: 'Rusia',
  Slovakia: 'Slowakia',
  'South Africa': 'Afrika Selatan',
  'South Korea': 'Korea Selatan',
  Spain: 'Spanyol',
  Sweden: 'Swedia',
  Switzerland: 'Swiss',
  Thailand: 'Thailand',
  'Türkiye': 'Turki',
  UAE: 'UEA',
  USA: 'AS',
  'United Kingdom': 'Inggris',
  UK: 'Inggris',
};

const OBTAIN_LABEL_ID: Record<string, string> = {
  Shop: 'Toko',
  'Shop (Dollars)': 'Toko (Dolar)',
  'Shop (Gold)': 'Toko (Gold)',
  'Equipment Shop (Dollars)': 'Toko Equipment (Dolar)',
  'Equipment Shop (Gold)': 'Toko Equipment (Gold)',
  Market: 'Market',
  'Market (Artcoin)': 'Market (Artcoin)',
  'Battle Pass': 'Battle Pass',
  'Battle Pass Vault': 'Vault Battle Pass',
  Bundle: 'Bundle',
  'Bundle / Special Offer': 'Bundle / Promo Khusus',
  Gacha: 'Gacha',
  'Loot box': 'Loot Box',
  'Crate / Container': 'Crate / Kontainer',
  Event: 'Event',
  'Event Pass': 'Event Pass',
  'Time Limited Event': 'Event Terbatas',
  'Advent calendar': 'Kalender Advent',
  'Community Goal': 'Target Komunitas',
  Ranked: 'Ranked',
  'Ranked Store': 'Toko Ranked',
  Leaderboard: 'Papan Peringkat',
  'Ship Stock': 'Bawaan Kapal',
  'Ship Stock (Locked)': 'Bawaan Kapal (Terkunci)',
  'Other Source': 'Sumber Lain',
};

const WEAPON_CATEGORY_ID: Record<string, string> = {
  Missile: 'Rudal',
  Cannon: 'Meriam',
  Autocannon: 'Meriam Otomatis',
  'Grenade Launcher': 'Peluncur Granat',
  Torpedo: 'Torpedo',
  'Air Defense': 'Pertahanan Udara',
  Helicopter: 'Helikopter',
  'Strike Fighter': 'Pesawat Serbu',
  Fighter: 'Pesawat Tempur',
  Bomber: 'Pengebom',
  Drone: 'Drone',
  'Unmanned Vessel': 'Kapal Nirawak',
  Railgun: 'Railgun',
};

const TARGET_TYPE_ID: Record<string, string> = {
  Surface: 'Permukaan',
  Air: 'Udara',
  Aerial: 'Udara',
  Underwater: 'Bawah Air',
  Submarine: 'Kapal Selam',
  Ship: 'Kapal',
  Aircraft: 'Pesawat',
};

export function translateShipClass(shipClass: string, lang: Lang): string {
  if (lang !== 'id') return shipClass;
  return SHIP_CLASS_ID[shipClass] ?? shipClass;
}

export function translateNation(nation: string, lang: Lang): string {
  if (lang !== 'id') return nation;
  return NATION_ID[nation] ?? nation;
}

export function translateObtainLabel(label: string, lang: Lang): string {
  if (lang !== 'id') return label;
  return OBTAIN_LABEL_ID[label] ?? label;
}

export function translateWeaponCategory(category: string, lang: Lang): string {
  if (lang !== 'id') return category;
  return WEAPON_CATEGORY_ID[category] ?? category;
}

const SPEC_SUBTITLE_ID: Record<string, string> = {
  'Active target pursuit with enhanced detection range and survivability.':
    'Pengejaran target aktif dengan jangkauan deteksi dan ketahanan lebih tinggi.',
  'Devastating strikes that break through enemy defenses.':
    'Serangan mematikan yang menembus pertahanan musuh.',
  'Enhanced recovery of survivability in battle.':
    'Pemulihan ketahanan lebih baik saat pertempuran.',
  'Enhanced underwater endurance and improved survivability.':
    'Daya tahan bawah air dan ketahanan lebih tinggi.',
  'Improved mobility and combat survivability.':
    'Mobilitas dan ketahanan tempur lebih baik.',
  'Improved mobility, continuous air support, and enhanced survivability.':
    'Mobilitas tinggi, dukungan udara berkelanjutan, dan ketahanan lebih baik.',
  'Improved situational awareness and reduced risk of detection.':
    'Kesadaran situasi lebih baik dan risiko terdeteksi lebih rendah.',
  'Increased survivability under enemy fire.':
    'Ketahanan lebih tinggi di bawah gempuran musuh.',
  'Rapid strikes at maximum range.':
    'Serangan cepat dari jarak maksimum.',
  'Stealthy movement and continuous air support.':
    'Pergerakan senyap dengan dukungan udara berkelanjutan.',
  'Stealthy movement and high mobility in battle.':
    'Pergerakan senyap dengan mobilitas tinggi di pertempuran.',
  'Stealthy movement in battle with improved situational awareness.':
    'Pergerakan senyap dengan kesadaran situasi lebih baik.',
  'Stealthy target pursuit and improved mobility.':
    'Pengejaran target secara senyap dengan mobilitas lebih baik.',
  'Sudden attacks and rapid repositioning.':
    'Serangan mendadak dan reposisi cepat.',
  'Sudden strikes and relentless pressure on the enemy.':
    'Serangan tiba-tiba dan tekanan tanpa henti ke musuh.',
};

const SPEC_PHRASE_ID: Record<string, string> = {
  'Ammunition Reserve Capacity': 'Kapasitas Cadangan Amunisi',
  'Electronic Warfare Capacity': 'Kapasitas Electronic Warfare',
  'Engine Boost Capacity': 'Kapasitas Engine Boost',
  'Missile Decoy Capacity': 'Kapasitas Decoy Rudal (Flare)',
  'Oxygen Reserve Capacity': 'Kapasitas Cadangan Oksigen',
  'Oxygen Capacity': 'Kapasitas Oksigen',
  'Repair Kit Capacity': 'Kapasitas Repair Kit',
  'Smoke Bomb Capacity': 'Kapasitas Bom Asap',
  'Torpedo Decoy Capacity': 'Kapasitas Penangkal Torpedo',
  'Target Acquisition Time': 'Waktu Kunci Target',
  'Durability Recovery Time': 'Waktu Pemulihan HP',
  'Durability Recovery': 'Pemulihan HP',
  'Acceleration Time': 'Waktu Akselerasi',
  'Underwater Visibility': 'Visibilitas Bawah Air',
  'Surface Visibility': 'Visibilitas Permukaan',
  'Aerial Visibility': 'Visibilitas Udara',
  'Movement Penalty': 'Penalti Gerak',
  'Firing Penalty': 'Penalti Tembak',
  'Reloading Point': 'Poin Isi Ulang',
  'Maximum Speed': 'Kecepatan Maks',
  'Initial Speed': 'Kecepatan Awal',
  'Recon Data': 'Data Intai (Recon)',
  'View Range': 'Jarak Pandang',
  Maneuverability: 'Manuver',
  Ammunition: 'Amunisi',
  Durability: 'HP (Durability)',
  Damage: 'Damage',
  Reload: 'Waktu Reload',
  Range: 'Jarak',
  Speed: 'Kecepatan',
};

export function translateSpecSubtitle(subtitle: string, lang: Lang): string {
  if (lang !== 'id') return subtitle;
  return SPEC_SUBTITLE_ID[subtitle] ?? subtitle;
}

export function translateSpecEffect(desc: string, lang: Lang): string {
  if (lang !== 'id' || !desc) return desc;
  return desc
    .split(',')
    .map((part) => {
      const trimmed = part.trim();
      const match = trimmed.match(/^([+-]?\d+(?:\.\d+)?%?\s+)(.+)$/);
      if (!match) return SPEC_PHRASE_ID[trimmed] ?? trimmed;
      const [, prefix, phrase] = match;
      return `${prefix}${SPEC_PHRASE_ID[phrase.trim()] ?? phrase.trim()}`;
    })
    .join(', ');
}

export function translateTargetType(target: string, lang: Lang): string {
  if (lang !== 'id') return target;
  return TARGET_TYPE_ID[target] ?? target;
}
