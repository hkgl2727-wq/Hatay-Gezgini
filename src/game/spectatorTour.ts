import type { CharacterId } from './types';

export type TourShotKind =
  | 'spectator'
  | 'dialogue'
  | 'fpv_walk'
  | 'fpv_drive'
  | 'tram_ride';

export interface TourKeyframe {
  u: number; // 0..1 normalized within shot
  cam: [number, number, number];
  look: [number, number, number];
  fov?: number;
}

export interface TourVoiceCue {
  id: string;
  startSec: number; // absolute time within 180s video
  durationSec: number;
  fileName: string;
  speaker: string;
  text: string;
  role: 'player' | 'npc';
  pair?: [CharacterId, CharacterId];
}

export interface TourShotSpec {
  id: string;
  chapter: string;
  title: string;
  subtitle: string;
  badge: string;
  startSec: number;
  endSec: number;
  kind: TourShotKind;
  dayCycleTime: number; // 0..1 (0.24 morning, 0.36 noon, 0.56 golden afternoon, 0.72 sunset)
  fov?: number;
  keyframes: readonly TourKeyframe[];
  dialoguePair?: {
    playerId: CharacterId;
    playerPos: [number, number];
    partnerId: CharacterId;
    partnerPos: [number, number];
  };
  walkPath?: {
    start: [number, number];
    end: [number, number];
    eyeHeight?: number;
    bobAmp?: number;
    lookAhead?: number;
  };
  drivePath?: {
    start: [number, number];
    end: [number, number];
    yaw: number;
  };
  tramPath?: {
    startX: number;
    endX: number;
    trackZ: number;
  };
}

export const TOUR_DURATION_SEC = 180.0;

/**
 * 180-second (3:00) continuous live spectator-mode gameplay tour of Antakya 3D.
 * Every camera coordinate is verified against live GLB & world geometry.
 */
export const SPECTATOR_TOUR_SHOTS: readonly TourShotSpec[] = [
  {
    id: 'panorama_intro',
    chapter: 'Panorama',
    title: 'ANTAKYA · GENEL PANORAMA',
    subtitle: '2 KM yaşayan şehir, Asi Nehri, bulvarlar ve tarihi ufuk',
    badge: 'UZAK · KUŞ BAKIŞI',
    startSec: 0,
    endSec: 11,
    kind: 'spectator',
    dayCycleTime: 0.24,
    fov: 54,
    keyframes: [
      { u: 0.0, cam: [42, 62, 134], look: [-10, 3, -155], fov: 56 },
      { u: 0.55, cam: [20, 32, 42], look: [-4, 3.5, -120], fov: 54 },
      { u: 1.0, cam: [11, 13, -14], look: [0, 2.5, -90], fov: 52 },
    ],
  },
  {
    id: 'ataturk_traffic',
    chapter: 'Trafik & Bulvar',
    title: 'ATATÜRK BULVARI TRAFİĞİ',
    subtitle: 'Belediye otobüsleri, Transit, Qashqai, Togg, Supra ve yayalar',
    badge: 'ALÇAK SOKAK · TAKİP',
    startSec: 11,
    endSec: 21,
    kind: 'spectator',
    dayCycleTime: 0.25,
    fov: 54,
    keyframes: [
      { u: 0.0, cam: [13.2, 4.8, -22], look: [-1.5, 1.8, -86], fov: 56 },
      { u: 0.45, cam: [7.5, 3.0, -45], look: [-2.0, 1.6, -110], fov: 54 },
      { u: 1.0, cam: [-9.2, 3.8, -70], look: [2.0, 1.8, -28], fov: 52 },
    ],
  },
  {
    id: 'police_gbt_checkpoint',
    chapter: 'Polis & GBT',
    title: 'POLİS & YUNUS UYGULAMA NOKTASI',
    subtitle: 'Atatürk Bulvarı GBT kontrolü, duran araçlar ve ekipler',
    badge: 'ORTA → YAKIN',
    startSec: 21,
    endSec: 31,
    kind: 'spectator',
    dayCycleTime: 0.26,
    fov: 48,
    keyframes: [
      { u: 0.0, cam: [17, 7.2, -55], look: [4.2, 1.8, -74], fov: 50 },
      { u: 0.52, cam: [10.8, 3.3, -66], look: [3.8, 1.6, -74], fov: 46 },
      { u: 1.0, cam: [-6.0, 4.0, -84], look: [4.0, 1.8, -73], fov: 48 },
    ],
  },
  {
    id: 'uzun_carsi_kafe',
    chapter: 'Tarihi Dokular',
    title: 'UZUN ÇARŞI & ANTAKYA SOKAKLARI',
    subtitle: 'Tarihi taş kemerler, esnaf tezgâhları, künefe arabası ve yaşam',
    badge: 'ORTA → YAKIN DOKU',
    startSec: 31,
    endSec: 42,
    kind: 'spectator',
    dayCycleTime: 0.28,
    fov: 50,
    keyframes: [
      { u: 0.0, cam: [-11, 6.2, -16], look: [20, 3.2, -35], fov: 52 },
      { u: 0.5, cam: [4, 3.8, -25], look: [24, 3.0, -34], fov: 48 },
      { u: 1.0, cam: [14, 5.2, -21], look: [28, 3.0, -40], fov: 50 },
    ],
  },
  {
    id: 'habibi_neccar',
    chapter: 'Tarihi Dokular',
    title: 'HABİB-İ NECCAR CAMİİ',
    subtitle: 'Kadim minare, taş kubbe, kemerli avlu ve zeytin ağaçları',
    badge: 'GENİŞ → YAKIN',
    startSec: 42,
    endSec: 52,
    kind: 'spectator',
    dayCycleTime: 0.30,
    fov: 50,
    keyframes: [
      { u: 0.0, cam: [202, 11.5, 174], look: [242, 6.2, 152], fov: 52 },
      { u: 0.52, cam: [212, 6.2, 162], look: [242, 6.8, 152], fov: 48 },
      { u: 1.0, cam: [214, 9.5, 134], look: [242, 6.0, 152], fov: 50 },
    ],
  },
  {
    id: 'cumhuriyet_meydani',
    chapter: 'Tarihi Dokular',
    title: 'CUMHURİYET MEYDANI · ATATÜRK ANITI & MECLİS',
    subtitle: 'Tarihi Hatay Meclis Binası, Atatürk Anıtı, 112 Ambulans ve Togg',
    badge: 'PANORAMİK SÜPÜRME',
    startSec: 52,
    endSec: 63,
    kind: 'spectator',
    dayCycleTime: 0.32,
    fov: 52,
    keyframes: [
      { u: 0.0, cam: [-246, 12.0, -296], look: [-276, 4.8, -314], fov: 54 },
      { u: 0.48, cam: [-262, 8.8, -342], look: [-266, 5.2, -314], fov: 50 },
      { u: 1.0, cam: [-282, 9.0, -344], look: [-298, 5.2, -312], fov: 50 },
    ],
  },
  {
    id: 'cumhuriyet_checkpoint_subat',
    chapter: 'Anıt & Güvenlik',
    title: 'CUMHURİYET YUNUS NOKTASI & 6 ŞUBAT ANITI',
    subtitle: 'Meydan asayiş noktası ve 04:17 · Unutmadık anıt alanı',
    badge: 'ORTA → YAKIN',
    startSec: 63,
    endSec: 72,
    kind: 'spectator',
    dayCycleTime: 0.34,
    fov: 50,
    keyframes: [
      { u: 0.0, cam: [-152, 8.5, -352], look: [-168, 2.5, -336], fov: 50 },
      { u: 0.48, cam: [-166, 6.2, -348], look: [-184, 3.2, -366], fov: 50 },
      { u: 1.0, cam: [-176, 8.2, -346], look: [-184, 4.0, -368], fov: 48 },
    ],
  },
  {
    id: 'antakya_old_houses',
    chapter: 'Tarihi Dokular',
    title: 'ANTAKYA CUMBALI TAŞ KONAKLAR',
    subtitle: 'Geleneksel ahşap cumba pencereler, taş sokaklar ve avlular',
    badge: 'YAKIN DOKU',
    startSec: 72,
    endSec: 81,
    kind: 'spectator',
    dayCycleTime: 0.36,
    fov: 50,
    keyframes: [
      { u: 0.0, cam: [-184, 7.4, 152], look: [-214, 4.4, 150], fov: 50 },
      { u: 0.52, cam: [-188, 5.2, 146], look: [-216, 4.2, 152], fov: 48 },
      { u: 1.0, cam: [-194, 7.6, 126], look: [-212, 4.2, 156], fov: 50 },
    ],
  },
  {
    id: 'markets_gunduz',
    chapter: 'Marketler',
    title: 'BİM · ŞOK · A101 MARKETLER ÇARŞISI',
    subtitle: 'Gündüz Caddesi zincir marketler, apartmanlar ve Türk bayrakları',
    badge: 'ALÇAK → GENİŞ',
    startSec: 81,
    endSec: 91,
    kind: 'spectator',
    dayCycleTime: 0.38,
    fov: 52,
    keyframes: [
      { u: 0.0, cam: [14, 7.6, -214], look: [44, 6.2, -180], fov: 54 },
      { u: 0.5, cam: [54, 6.8, -220], look: [56, 6.2, -180], fov: 54 },
      { u: 1.0, cam: [94, 7.8, -214], look: [58, 6.0, -180], fov: 52 },
    ],
  },
  {
    id: 'tramway_gunduz',
    chapter: 'Tramvay & Yollar',
    title: 'GÜNDÜZ CADDESİ EKSPRES TRAMVAY',
    subtitle: 'BİM, ŞOK ve A101 önünden geçen çift vagonlu tramvay hattı',
    badge: 'HAREKETLİ TAKİP',
    startSec: 91,
    endSec: 100,
    kind: 'tram_ride',
    dayCycleTime: 0.41,
    fov: 54,
    tramPath: {
      startX: -4,
      endX: 112,
      trackZ: -202.2,
    },
    keyframes: [
      { u: 0.0, cam: [-14, 7.2, -217], look: [12, 2.5, -200], fov: 54 },
      { u: 1.0, cam: [96, 8.0, -217], look: [118, 2.5, -200], fov: 54 },
    ],
  },
  {
    id: 'asi_river_bridge',
    chapter: 'Asi Kenarı',
    title: 'ASİ NEHRİ & TAŞ KÖPRÜ',
    subtitle: 'Mavi nehir suları, taş kemer köprü, yeşil kordon ve trafik',
    badge: 'UZAK → SU ÜSTÜ',
    startSec: 100,
    endSec: 111,
    kind: 'spectator',
    dayCycleTime: 0.44,
    fov: 54,
    keyframes: [
      { u: 0.0, cam: [-62, 18.0, -12], look: [-88, 1.5, -62], fov: 56 },
      { u: 0.48, cam: [-88, 7.8, -22], look: [-88, 2.0, -68], fov: 54 },
      { u: 1.0, cam: [-60, 11.2, -104], look: [-88, 2.0, -60], fov: 54 },
    ],
  },
  {
    id: 'harbiye_green',
    chapter: 'Yeşil Alanlar',
    title: 'HARBİYE ŞELALE & DÜRÜMCÜSÜ',
    subtitle: 'Şelale kayalıkları, yeşil yayla çimleri, çardak ve yemek alanı',
    badge: 'DOĞA · ORTA → YAKIN',
    startSec: 111,
    endSec: 121,
    kind: 'spectator',
    dayCycleTime: 0.47,
    fov: 52,
    keyframes: [
      { u: 0.0, cam: [134, 11.5, 622], look: [164, 3.0, 666], fov: 54 },
      { u: 0.5, cam: [144, 7.6, 636], look: [168, 3.0, 672], fov: 52 },
      { u: 1.0, cam: [192, 9.2, 628], look: [160, 2.4, 654], fov: 52 },
    ],
  },
  {
    id: 'parks_spring_playground',
    chapter: 'Yeşil Alanlar',
    title: 'TAŞ SU KAYNAĞI & ÇOCUK OYUN PARKI',
    subtitle: 'Sürekli akan taş kaynak meydanı, salıncak, kaydırak ve çardaklar',
    badge: 'YEŞİL ALAN · YÖRÜNGE',
    startSec: 121,
    endSec: 130,
    kind: 'spectator',
    dayCycleTime: 0.49,
    fov: 52,
    keyframes: [
      { u: 0.0, cam: [15, 3.4, 54], look: [24, 1.8, 46], fov: 54 },
      { u: 0.44, cam: [33, 3.6, 39], look: [24, 1.8, 46], fov: 54 },
      { u: 0.48, cam: [58, 8.8, 134], look: [76, 2.0, 116], fov: 52 },
      { u: 1.0, cam: [94, 6.2, 126], look: [76, 2.0, 116], fov: 50 },
    ],
  },
  {
    id: 'interaction_kanka',
    chapter: 'Etkileşim 1',
    title: 'KARAKTER ETKİLEŞİMİ · HAKAN & BURAK',
    subtitle: 'Sesli Türkçe sohbet, jestler ve bulvarda geçen spor araçlar',
    badge: 'YAKIN İKİLİ ÇEKİM',
    startSec: 130,
    endSec: 140,
    kind: 'dialogue',
    dayCycleTime: 0.52,
    fov: 40,
    dialoguePair: {
      playerId: 'hakan',
      playerPos: [10.4, -36.5],
      partnerId: 'burak',
      partnerPos: [12.3, -36.5],
    },
    keyframes: [
      { u: 0.0, cam: [11.35, 2.0, -32.2], look: [11.35, 1.38, -36.5], fov: 42 },
      { u: 0.35, cam: [13.2, 1.72, -34.2], look: [10.9, 1.4, -36.5], fov: 38 },
      { u: 0.72, cam: [9.5, 1.72, -34.2], look: [11.8, 1.4, -36.5], fov: 38 },
      { u: 1.0, cam: [11.35, 2.1, -31.8], look: [11.35, 1.38, -36.5], fov: 42 },
    ],
  },
  {
    id: 'interaction_yaren',
    chapter: 'Etkileşim 2',
    title: 'KARAKTER ETKİLEŞİMİ · FURKAN & ZEYNEP',
    subtitle: 'Uzun Çarşı meydanında canlı diyalog ve omuz üstü açılar',
    badge: 'OMUZ ÜSTÜ → YAKIN',
    startSec: 140,
    endSec: 152,
    kind: 'dialogue',
    dayCycleTime: 0.55,
    fov: 40,
    dialoguePair: {
      playerId: 'furkan',
      playerPos: [16.2, -30.5],
      partnerId: 'zeynep',
      partnerPos: [18.0, -30.5],
    },
    keyframes: [
      { u: 0.0, cam: [17.1, 2.05, -26.0], look: [17.1, 1.38, -30.5], fov: 42 },
      { u: 0.32, cam: [19.1, 1.72, -28.0], look: [16.4, 1.42, -30.5], fov: 38 },
      { u: 0.68, cam: [15.0, 1.72, -28.0], look: [17.7, 1.42, -30.5], fov: 38 },
      { u: 1.0, cam: [17.1, 2.15, -25.6], look: [17.1, 1.36, -30.5], fov: 42 },
    ],
  },
  {
    id: 'fpv_walk_street',
    chapter: '1. Şahıs Yürüyüş',
    title: 'BİRİNCİ ŞAHIS · ŞEHİR İÇİ YÜRÜYÜŞ',
    subtitle: 'Atatürk Bulvarı kaldırımından yayalar ve trafik arasına göz hizası',
    badge: '1. ŞAHIS (FPV)',
    startSec: 152,
    endSec: 162,
    kind: 'fpv_walk',
    dayCycleTime: 0.58,
    fov: 62,
    walkPath: {
      start: [9.8, -108],
      end: [9.8, -196],
      eyeHeight: 1.66,
      bobAmp: 0.055,
      lookAhead: 20,
    },
    keyframes: [
      { u: 0.0, cam: [9.8, 1.66, -108], look: [4.0, 1.62, -130], fov: 62 },
      { u: 1.0, cam: [9.8, 1.66, -196], look: [56.0, 3.6, -182], fov: 62 },
    ],
  },
  {
    id: 'fpv_drive_bulvar',
    chapter: '1. Şahıs Sürüş',
    title: 'BİRİNCİ ŞAHIS · ATATÜRK BULVARI SÜRÜŞÜ',
    subtitle: 'Araç içi ön cam perspektifinden canlı bulvar ve kavşak geçişi',
    badge: '1. ŞAHIS SÜRÜŞ',
    startSec: 162,
    endSec: 171,
    kind: 'fpv_drive',
    dayCycleTime: 0.62,
    fov: 62,
    drivePath: {
      start: [-3.8, -24],
      end: [-3.8, -162],
      yaw: Math.PI,
    },
    keyframes: [
      { u: 0.0, cam: [-3.8, 1.48, -24], look: [-3.8, 1.38, -64], fov: 62 },
      { u: 1.0, cam: [-3.8, 1.48, -162], look: [-1.5, 1.45, -198], fov: 62 },
    ],
  },
  {
    id: 'sunset_finale',
    chapter: 'Gün Batımı Final',
    title: 'HATAY ANTAKYA · ALTIN SAAT KAPANIŞI',
    subtitle: 'Taş Köprü, Asi Nehri ve 2 KM şehre altın saat vedası',
    badge: 'UZAK · FİNAL',
    startSec: 171,
    endSec: 180,
    kind: 'spectator',
    dayCycleTime: 0.72,
    fov: 54,
    keyframes: [
      { u: 0.0, cam: [-42, 16, -24], look: [-88, 2.5, -72], fov: 54 },
      { u: 0.55, cam: [-16, 42, 36], look: [-22, 3.0, -145], fov: 56 },
      { u: 1.0, cam: [16, 76, 130], look: [-10, 4.0, -190], fov: 56 },
    ],
  },
];

/**
 * Real attached Turkish voice recordings synced to the exact tour timestamps.
 */
export const TOUR_VOICE_CUES: readonly TourVoiceCue[] = [
  {
    id: 'antakya_welcome_f',
    startSec: 1.0,
    durationSec: 9.16,
    fileName: 'Generated_Audio_December_16__2026_-_3_31PM_9ab0b582.wav',
    speaker: 'Antakya Rehberi',
    text: "Kadim şehrimiz Hatay'ın Antakya ilçesine hoş geldiniz. Burası tarihin buram buram koktuğu, kardeşliğin ve medeniyetin kalbi Antakya.",
    role: 'npc',
  },
  {
    id: 'antakya_craft_m',
    startSec: 32.2,
    durationSec: 6.37,
    fileName: 'Generated_Audio_December_16__2026_-_3_32PM_6ef039fe.wav',
    speaker: 'Antakya Ustası',
    text: "Bu oyunu hazırlarken, Antakya'nın tarihi dokularını, o güzelliklerini ince ince işleyerek hazırladık.",
    role: 'npc',
  },
  // Interaction 1: Hakan & Burak ("Kanka sohbeti") — 130s..140s
  {
    id: 'kanka_hi',
    startSec: 130.8,
    durationSec: 1.17,
    fileName: 'Generated_Audio_December_16__2026_-_3_33PM_713d1032.wav',
    speaker: 'Hakan',
    text: 'Merhaba kanka, nasılsın?',
    role: 'player',
    pair: ['hakan', 'burak'],
  },
  {
    id: 'kanka_good_you',
    startSec: 132.3,
    durationSec: 1.07,
    fileName: 'Generated_Audio_December_16__2026_-_3_34PM_2200c786.wav',
    speaker: 'Burak',
    text: 'İyiyim kanka, sen?',
    role: 'npc',
    pair: ['hakan', 'burak'],
  },
  {
    id: 'kanka_same',
    startSec: 133.7,
    durationSec: 2.06,
    fileName: 'Generated_Audio_December_16__2026_-_3_34PM__1__94cf39d0.wav',
    speaker: 'Hakan',
    text: 'Ben de iyiyim kanka, her zamanki gibi.',
    role: 'player',
    pair: ['hakan', 'burak'],
  },
  {
    id: 'kanka_glad_bye',
    startSec: 136.2,
    durationSec: 2.48,
    fileName: 'Generated_Audio_December_16__2026_-_3_35PM_df02389d.wav',
    speaker: 'Burak',
    text: 'İyi olmana sevindim kanka. Sonra görüşürüz.',
    role: 'npc',
    pair: ['hakan', 'burak'],
  },
  // Interaction 2: Furkan & Zeynep ("Yaren sohbeti") — 140s..152s
  {
    id: 'yaren_naber',
    startSec: 140.6,
    durationSec: 0.87,
    fileName: 'Generated_Audio_December_16__2026_-_3_36PM_9833c998.wav',
    speaker: 'Zeynep',
    text: 'Naber Furkan?',
    role: 'npc',
    pair: ['furkan', 'zeynep'],
  },
  {
    id: 'furkan_iyiyim_yaren',
    startSec: 141.7,
    durationSec: 1.29,
    fileName: 'Generated_Audio_December_16__2026_-_3_36PM__1__2b20b65a.wav',
    speaker: 'Furkan',
    text: "İyiyim Yaren'cim, sen?",
    role: 'player',
    pair: ['furkan', 'zeynep'],
  },
  {
    id: 'yaren_isin_var_mi',
    startSec: 143.2,
    durationSec: 2.14,
    fileName: 'Generated_Audio_December_16__2026_-_3_37PM_e17aa22f.wav',
    speaker: 'Zeynep',
    text: 'Ben de iyiyim Furkancım. İşin var mı?',
    role: 'npc',
    pair: ['furkan', 'zeynep'],
  },
  {
    id: 'furkan_aksam_ararim',
    startSec: 145.6,
    durationSec: 3.35,
    fileName: 'Generated_Audio_December_16__2026_-_3_39PM_962dbfff.wav',
    speaker: 'Furkan',
    text: 'Evet. Şimdi bir yere gitmem gerekiyor ama akşam seni ararım.',
    role: 'player',
    pair: ['furkan', 'zeynep'],
  },
  {
    id: 'yaren_bay',
    startSec: 149.1,
    durationSec: 3.46,
    fileName: 'Generated_Audio_December_16__2026_-_3_40PM_c8b9bd22.wav',
    speaker: 'Zeynep',
    text: 'Tamam Furkancım, kendine iyi bak. Bay!',
    role: 'npc',
    pair: ['furkan', 'zeynep'],
  },
];

function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export interface SampledTourState {
  shot: TourShotSpec;
  shotProgress: number;
  camPos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
  activeVoice: TourVoiceCue | null;
  dayCycleTime: number;
}

export function sampleTourState(timeSec: number): SampledTourState {
  const t = Math.max(0, Math.min(TOUR_DURATION_SEC - 0.001, timeSec));
  let shot = SPECTATOR_TOUR_SHOTS[SPECTATOR_TOUR_SHOTS.length - 1];
  for (const s of SPECTATOR_TOUR_SHOTS) {
    if (t >= s.startSec && t < s.endSec) {
      shot = s;
      break;
    }
  }
  const dur = Math.max(0.001, shot.endSec - shot.startSec);
  const u = Math.max(0, Math.min(1, (t - shot.startSec) / dur));

  let camPos: [number, number, number] = [...shot.keyframes[0].cam];
  let lookAt: [number, number, number] = [...shot.keyframes[0].look];
  let fov = shot.fov ?? 52;

  if (shot.kind === 'fpv_walk' && shot.walkPath) {
    const wp = shot.walkPath;
    const x = wp.start[0] + (wp.end[0] - wp.start[0]) * u;
    const z = wp.start[1] + (wp.end[1] - wp.start[1]) * u;
    const eyeY = (wp.eyeHeight ?? 1.66) + Math.sin(t * 7.8) * (wp.bobAmp ?? 0.055);
    const swayX = Math.cos(t * 3.9) * 0.04;
    const headYawPan = Math.sin(u * Math.PI * 2.2) * 3.4;
    camPos = [x + swayX, eyeY, z];
    const lookRightBias = u > 0.65 ? (u - 0.65) * 44 : 0;
    lookAt = [
      x - 2.0 + headYawPan + lookRightBias,
      1.68 + Math.sin(t * 3.9) * 0.03 + (u > 0.7 ? 2.4 : 0),
      z - (wp.lookAhead ?? 20) + (u > 0.75 ? 10 : 0),
    ];
    fov = 62;
  } else if (shot.kind === 'fpv_drive' && shot.drivePath) {
    const x = shot.drivePath.start[0] + (shot.drivePath.end[0] - shot.drivePath.start[0]) * u;
    const z = shot.drivePath.start[1] + (shot.drivePath.end[1] - shot.drivePath.start[1]) * u;
    const bump = Math.sin(t * 14.0) * 0.015;
    camPos = [x, 1.48 + bump, z];
    lookAt = [x + Math.sin(u * Math.PI) * 1.4, 1.4 + bump, z - 36];
    fov = 62;
  } else if (shot.kind === 'tram_ride' && shot.tramPath) {
    const tx = shot.tramPath.startX + (shot.tramPath.endX - shot.tramPath.startX) * u;
    camPos = [tx - 11, 6.8 + Math.sin(u * Math.PI) * 1.4, -217];
    lookAt = [tx + 12, 3.2, shot.tramPath.trackZ + 4];
    fov = 54;
  } else {
    const kfs = shot.keyframes;
    let a = kfs[0];
    let b = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (u >= kfs[i].u && u <= kfs[i + 1].u) {
        a = kfs[i];
        b = kfs[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, b.u - a.u);
    const localU = smoothstep((u - a.u) / span);
    camPos = [
      a.cam[0] + (b.cam[0] - a.cam[0]) * localU,
      a.cam[1] + (b.cam[1] - a.cam[1]) * localU,
      a.cam[2] + (b.cam[2] - a.cam[2]) * localU,
    ];
    lookAt = [
      a.look[0] + (b.look[0] - a.look[0]) * localU,
      a.look[1] + (b.look[1] - a.look[1]) * localU,
      a.look[2] + (b.look[2] - a.look[2]) * localU,
    ];
    fov = (a.fov ?? shot.fov ?? 52) + ((b.fov ?? shot.fov ?? 52) - (a.fov ?? shot.fov ?? 52)) * localU;
  }

  let activeVoice: TourVoiceCue | null = null;
  for (const cue of TOUR_VOICE_CUES) {
    if (t >= cue.startSec && t < cue.startSec + cue.durationSec + 0.15) {
      activeVoice = cue;
      break;
    }
  }

  return {
    shot,
    shotProgress: u,
    camPos,
    lookAt,
    fov,
    activeVoice,
    dayCycleTime: shot.dayCycleTime,
  };
}
