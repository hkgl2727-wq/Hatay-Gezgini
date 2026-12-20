export type ChainSupermarketBrand = 'bim' | 'sok' | 'a101';
export type MallBrand = 'primemall' | 'palladium';
export type SpecialtyVehicleKind =
  | 'tirbitor_produce'
  | 'produce_truck'
  | 'dump_truck'
  | 'excavator'
  | 'minibus'
  | 'city_bus';

export interface SupermarketSpec {
  id: string;
  brand: ChainSupermarketBrand;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  rotY: number;
  bgHex: string;
  accentHex: string;
  textHex: string;
  bagHex: number;
}

export interface MallStoreSpec {
  title: string;
  subtitle: string;
  category: 'giyim' | 'teknoloji' | 'ayakkabi' | 'kafe' | 'kozmetik' | 'kitap' | 'spor' | 'taki';
  bgHex: string;
  accentHex: string;
}

export interface MallPlacementSpec {
  id: string;
  brand: MallBrand;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  rotY: number;
  accentHex: string;
  bagHex: number;
}

export interface TramStationSpec {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  z: number;
}

export interface BusStopSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  waitSpotX: number;
  waitSpotZ: number;
}

export const CHAIN_SUPERMARKETS: readonly SupermarketSpec[] = [
  {
    id: 'market_bim',
    brand: 'bim',
    title: 'BİM',
    subtitle: 'TOPTAN FİYATINA PERAKENDE SATIŞ',
    x: 32,
    z: -180,
    rotY: Math.PI,
    bgHex: '#dc2626',
    accentHex: '#ffffff',
    textHex: '#ffffff',
    bagHex: 0xef4444,
  },
  {
    id: 'market_sok',
    brand: 'sok',
    title: 'ŞOK MARKET',
    subtitle: 'CEBİNE UYGUN · HER GÜN DÜŞÜK FİYAT',
    x: 58,
    z: -180,
    rotY: Math.PI,
    bgHex: '#facc15',
    accentHex: '#1e293b',
    textHex: '#1e293b',
    bagHex: 0xfacc15,
  },
  {
    id: 'market_a101',
    brand: 'a101',
    title: 'A101',
    subtitle: 'HARCA HARCA BİTMEZ · ANTAKYA',
    x: 84,
    z: -180,
    rotY: Math.PI,
    bgHex: '#0ea5e9',
    accentHex: '#ffffff',
    textHex: '#ffffff',
    bagHex: 0x0ea5e9,
  },
];

export const SHOPPING_MALLS: readonly MallPlacementSpec[] = [
  {
    id: 'avm_primemall',
    brand: 'primemall',
    title: 'PRIMEMALL ANTAKYA AVM',
    subtitle: 'MODA · SİNEMA · KAFE · EĞLENCE MERKEZİ',
    x: -296,
    z: -150,
    rotY: Math.PI,
    accentHex: '#f59e0b',
    bagHex: 0xf59e0b,
  },
  {
    id: 'avm_palladium',
    brand: 'palladium',
    title: 'PALLADIUM AVM ANTAKYA',
    subtitle: 'ALIŞVERİŞ · GASTRONOMİ · YAŞAM MERKEZİ',
    x: 272,
    z: -256,
    rotY: 0,
    accentHex: '#38bdf8',
    bagHex: 0x38bdf8,
  },
];

export const MALL_INTERIOR_STORES: readonly MallStoreSpec[] = [
  {
    title: 'HATAY MODA GİYİM',
    subtitle: 'YENİ SEZON · KETEN & İPEK',
    category: 'giyim',
    bgHex: '#881337',
    accentHex: '#fda4af',
  },
  {
    title: 'AKDENİZ TEKNOLOJİ',
    subtitle: 'TELEFON · BİLGİSAYAR · OYUN',
    category: 'teknoloji',
    bgHex: '#0f172a',
    accentHex: '#38bdf8',
  },
  {
    title: 'ASİ AYAKKABI & ÇANTA',
    subtitle: 'SPOR · DERİ · KOLEKSİYON',
    category: 'ayakkabi',
    bgHex: '#78350f',
    accentHex: '#fcd34d',
  },
  {
    title: 'TERAS KAFE & KÜNEFE',
    subtitle: 'ESPRESSO · TATLI · MOLA',
    category: 'kafe',
    bgHex: '#92400e',
    accentHex: '#fef08a',
  },
  {
    title: 'DEFNE PARFÜMERİ',
    subtitle: 'KOZMETİK · DOĞAL BAKIM',
    category: 'kozmetik',
    bgHex: '#701a75',
    accentHex: '#f5d0fe',
  },
  {
    title: 'ANTAKYA KİTAP & OYUNCAK',
    subtitle: 'ROMAN · ÇOCUK · HEDİYELİK',
    category: 'kitap',
    bgHex: '#312e81',
    accentHex: '#c4b5fd',
  },
  {
    title: 'HATAYSPOR SPOR DÜNYASI',
    subtitle: 'FORMA · KOŞU · FITNESS',
    category: 'spor',
    bgHex: '#7f1d1d',
    accentHex: '#ffffff',
  },
  {
    title: 'ALTIN & SAAT BUTİK',
    subtitle: 'MÜCEVHER · AKSESUAR',
    category: 'taki',
    bgHex: '#1e293b',
    accentHex: '#fbbf24',
  },
];

export const TRAM_CORRIDOR_Z = -200;
export const TRAM_MIN_X = -462;
export const TRAM_MAX_X = 442;
export const TRAM_CRUISE_SPEED = 32.0;
export const TRAM_EXPRESS_PLAYER_SPEED = 48.0;

export const TRAM_STATIONS: readonly TramStationSpec[] = [
  {
    id: 'tram_bati',
    name: 'Yenişehir Son Durak',
    subtitle: 'Batı Ucu · Konut & Bulvar Bağlantısı',
    x: -418,
    z: TRAM_CORRIDOR_Z,
  },
  {
    id: 'tram_primemall',
    name: 'PrimeMall AVM İstasyonu',
    subtitle: 'PrimeMall Antakya Girişi · Batı',
    x: -296,
    z: TRAM_CORRIDOR_Z,
  },
  {
    id: 'tram_gunduz',
    name: 'Gündüz Caddesi Merkez',
    subtitle: 'BİM · ŞOK · A101 & Atatürk Bulvarı',
    x: 56,
    z: TRAM_CORRIDOR_Z,
  },
  {
    id: 'tram_palladium',
    name: 'Palladium AVM İstasyonu',
    subtitle: 'Palladium AVM Önü · Doğu',
    x: 272,
    z: TRAM_CORRIDOR_Z,
  },
  {
    id: 'tram_dogu',
    name: 'Doğu Son Durak · St. Pierre',
    subtitle: 'Şehir Doğu Ucu · Ekspres Hat',
    x: 408,
    z: TRAM_CORRIDOR_Z,
  },
];

export const BUS_STOPS: readonly BusStopSpec[] = [
  {
    id: 'durak_ataturk',
    name: 'Atatürk Bulvarı Durağı',
    x: 9.2,
    z: -48,
    rotY: -Math.PI / 2,
    waitSpotX: 3.8,
    waitSpotZ: -48,
  },
  {
    id: 'durak_uzun_carsi',
    name: 'Uzun Çarşı & Gündüz Durağı',
    x: -9.2,
    z: -146,
    rotY: Math.PI / 2,
    waitSpotX: -3.8,
    waitSpotZ: -146,
  },
  {
    id: 'durak_cumhuriyet',
    name: 'Cumhuriyet Meydanı Durağı',
    x: -252,
    z: -331,
    rotY: Math.PI,
    waitSpotX: -252,
    waitSpotZ: -337,
  },
  {
    id: 'durak_habibi',
    name: 'Habib-i Neccar Durağı',
    x: 215,
    z: 174,
    rotY: Math.PI,
    waitSpotX: 215,
    waitSpotZ: 183,
  },
  {
    id: 'durak_dogu_bulvar',
    name: 'Doğu Bulvarı & AVM Durağı',
    x: 118.2,
    z: -140,
    rotY: -Math.PI / 2,
    waitSpotX: 110,
    waitSpotZ: -140,
  },
  {
    id: 'durak_harbiye',
    name: 'Harbiye Yolu Durağı',
    x: 118.2,
    z: 560,
    rotY: -Math.PI / 2,
    waitSpotX: 110,
    waitSpotZ: 560,
  },
];

export function computeNextTramStationIndex(
  currentIdx: number,
  direction: 1 | -1,
  stationCount = TRAM_STATIONS.length,
): { nextIdx: number; nextDirection: 1 | -1 } {
  if (stationCount <= 1) return { nextIdx: 0, nextDirection: 1 };
  let nextIdx = currentIdx + direction;
  let nextDirection = direction;
  if (nextIdx >= stationCount) {
    nextIdx = stationCount - 2;
    nextDirection = -1;
  } else if (nextIdx < 0) {
    nextIdx = 1;
    nextDirection = 1;
  }
  return { nextIdx, nextDirection };
}

export function findNearestTramStation(
  x: number,
  z: number,
  maxDist = 11.5,
): { station: TramStationSpec; index: number; distance: number } | null {
  let bestIdx = -1;
  let bestDistSq = maxDist * maxDist;
  for (let i = 0; i < TRAM_STATIONS.length; i++) {
    const st = TRAM_STATIONS[i];
    const dx = x - st.x;
    const dz = z - st.z;
    const distSq = dx * dx + dz * dz;
    if (distSq <= bestDistSq) {
      bestDistSq = distSq;
      bestIdx = i;
    }
  }
  if (bestIdx < 0) return null;
  return {
    station: TRAM_STATIONS[bestIdx],
    index: bestIdx,
    distance: Math.sqrt(bestDistSq),
  };
}
