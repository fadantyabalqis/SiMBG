import { handleFirestoreError, OperationType } from './firebase';
import {
  buildSetWrite,
  buildTransformWrite,
  buildUpdateWrite,
  fsCommit,
  fsDeleteDoc,
  fsGetDoc,
  fsRunQuery,
} from './firestoreRest';
import type {
  CommentItem,
  CommentVisibility,
  IncidentCategory,
  IncidentReport,
  IncidentStatus,
  MenuItem,
  ReactionType,
  SppgUnit,
} from '../types/simbg';
import { generateTicketCode, shiftDateStr, getTodayDateStr } from './utils';

export const DEFAULT_SPPG_ID = 'smkn-1-bawang';

export const DEMO_SPPG_UNITS: SppgUnit[] = [
  {
    sppgId: 'smkn-1-bawang',
    slug: 'smkn-1-bawang',
    name: 'SPPG Pucang 2',
    schoolName: 'SMK Negeri 1 Bawang Banjarnegara',
    servedSchools: [
      'SMK Negeri 1 Bawang Banjarnegara',
      'SMP Negeri 2 Bawang',
      'SD Negeri 1 Pucang',
      'SD Negeri 2 Pucang',
    ],
    district: 'Kec. Bawang',
    address: 'Jl. Raya Pucang No. 132, Kec. Bawang, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Budi Hartono',
    picContact: '0812-2654-1102',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-01T08:00:00.000Z',
    requireClassPin: false,
    blacklistWords: ['kasar', 'basi bohong', 'hoax'],
  },
  {
    sppgId: 'smpn-1-banjarnegara',
    slug: 'smpn-1-banjarnegara',
    name: 'SPPG Kutabanjarnegara 01',
    schoolName: 'SMP Negeri 1 Banjarnegara',
    servedSchools: [
      'SMP Negeri 1 Banjarnegara',
      'SD Negeri 1 Kutabanjarnegara',
      'SD Negeri 4 Kutabanjarnegara',
    ],
    district: 'Kec. Banjarnegara',
    address: 'Jl. Dipayuda No. 9, Kel. Kutabanjarnegara, Kec. Banjarnegara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Siti Rahmawati',
    picContact: '0813-9120-3341',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-01T08:15:00.000Z',
    requireClassPin: false,
    blacklistWords: ['kasar', 'hoax', 'spam'],
  },
  {
    sppgId: 'sman-1-bawang',
    slug: 'sman-1-bawang',
    name: 'SPPG Mantrianom 03',
    schoolName: 'SMA Negeri 1 Bawang',
    servedSchools: [
      'SMA Negeri 1 Bawang',
      'SMP Negeri 1 Bawang',
      'SD Negeri 1 Mantrianom',
    ],
    district: 'Kec. Bawang',
    address: 'Jl. Raya Mantrianom Km. 5, Kec. Bawang, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Agus Prasetyo',
    picContact: '0852-2701-4490',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-02T09:00:00.000Z',
    requireClassPin: false,
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'sman-1-banjarnegara',
    slug: 'sman-1-banjarnegara',
    name: 'SPPG Semampir 02',
    schoolName: 'SMA Negeri 1 Banjarnegara',
    servedSchools: [
      'SMA Negeri 1 Banjarnegara',
      'SMP Negeri 2 Banjarnegara',
      'SD Negeri 2 Semampir',
    ],
    district: 'Kec. Banjarnegara',
    address: 'Jl. Letjend Suprapto No. 93A, Kel. Semampir, Kec. Banjarnegara, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Dewi Lestari',
    picContact: '0812-8840-2190',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-02T09:30:00.000Z',
    requireClassPin: false,
    blacklistWords: ['kasar', 'hoax', 'spam'],
  },
  {
    sppgId: 'smpn-1-purwareja-klampok',
    slug: 'smpn-1-purwareja-klampok',
    name: 'SPPG Klampok 01',
    schoolName: 'SMP Negeri 1 Purwareja Klampok',
    servedSchools: [
      'SMP Negeri 1 Purwareja Klampok',
      'SD Negeri 1 Klampok',
      'SD Negeri 2 Kalilandak',
    ],
    district: 'Kec. Purwareja Klampok',
    address: 'Jl. Raya Klampok No. 48, Kec. Purwareja Klampok, Kab. Banjarnegara',
    verificationStatus: 'verified',
    picName: 'Hendra Wijaya',
    picContact: '0856-4712-9032',
    verifiedBy: 'Admin Kab. Banjarnegara',
    verifiedAt: '2026-02-03T07:45:00.000Z',
    requireClassPin: false,
    blacklistWords: ['kasar', 'hoax'],
  },
  {
    sppgId: 'smkn-1-wanayasa',
    slug: 'smkn-1-wanayasa',
    name: 'SPPG Wanayasa 01',
    schoolName: 'SMK Negeri 1 Wanayasa',
    servedSchools: [
      'SMK Negeri 1 Wanayasa',
      'SMP Negeri 1 Wanayasa',
      'SD Negeri 1 Wanayasa',
    ],
    district: 'Kec. Wanayasa',
    address: 'Jl. Raya Wanayasa-Karangkobar Km. 1, Kec. Wanayasa, Kab. Banjarnegara',
    verificationStatus: 'pending',
    picName: 'Dwi Santoso',
    picContact: '0813-2745-8810',
    requireClassPin: false,
    blacklistWords: ['kasar', 'hoax'],
  },
];

export const FALLBACK_SPPG_UNIT: SppgUnit = DEMO_SPPG_UNITS[0];

function toEpochMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string' || typeof ts === 'number') {
    const ms = new Date(ts).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function buildDemoStarterMenus(sppgId: string): Omit<MenuItem, 'createdAt' | 'updatedAt'>[] {
  const today = getTodayDateStr();
  const yesterday = shiftDateStr(today, -1);
  const twoDaysAgo = shiftDateStr(today, -2);
  const tomorrow = shiftDateStr(today, 1);

  if (sppgId === 'smpn-1-banjarnegara') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Telur Balado Ringan & Sayur Sop',
        components: ['Nasi Putih', 'Telur Balado Tidak Pedas', 'Sayur Sop Segar', 'Tahu Goreng', 'Jeruk Kupas'],
        calories: 590,
        proteinGrams: 24,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        notes: 'Sambal balado diolah dengan tomat segar tanpa cabai rawit untuk siswa SMP di Banjarnegara.',
        reactionCounts: { gasabar: 14, enak: 31, porsi_pas: 25, kurang_pas: 2 },
      },
      {
        id: `${sppgId}_${tomorrow}`,
        sppgId,
        date: tomorrow,
        title: 'Paket Ayam Panggang Madu & Capcay Segar',
        components: ['Nasi Putih', 'Ayam Panggang Madu', 'Capcay Wortel Brokoli', 'Tempe Mendoan Hangat', 'Pisang Raja'],
        calories: 635,
        proteinGrams: 28,
        allergens: ['Kedelai'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Jadwal dirilis awal oleh SPPG Kutabanjarnegara 01. Foto asli menyusul saat pengemasan.',
        reactionCounts: { gasabar: 19, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
    ];
  }

  if (sppgId === 'sman-1-bawang') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Bola Daging Saus Tomat & Sup Jagung',
        components: ['Nasi Putih', 'Bola Daging Sapi', 'Sup Jagung Wortel', 'Tempe Bacem', 'Jeruk Manis'],
        calories: 665,
        proteinGrams: 31,
        allergens: ['Kedelai', 'Gandum'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Sedang proses pemasakan di dapur SPPG Mantrianom 03. Foto asli diunggah pukul 10.00 WIB.',
        reactionCounts: { gasabar: 26, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Ikan Fillet Bumbu Kuning & Bayam',
        components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
        calories: 615,
        proteinGrams: 28,
        allergens: ['Ikan', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
        notes: 'Ikan tanpa duri dan bumbu kunyit tidak pedas.',
        reactionCounts: { gasabar: 12, enak: 35, porsi_pas: 22, kurang_pas: 4 },
      },
    ];
  }

  if (sppgId === 'sman-1-banjarnegara') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Ikan Fillet Bumbu Kuning & Tumis Bayam',
        components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
        calories: 620,
        proteinGrams: 28,
        allergens: ['Ikan', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
        notes: 'Distribusi SPPG Semampir 02 untuk kelas X–XII SMAN 1 Banjarnegara selesai pukul 09.45 WIB.',
        reactionCounts: { gasabar: 16, enak: 38, porsi_pas: 29, kurang_pas: 2 },
      },
      {
        id: `${sppgId}_${tomorrow}`,
        sppgId,
        date: tomorrow,
        title: 'Paket Ayam Teriyaki & Capcay Brokoli',
        components: ['Nasi Putih', 'Ayam Teriyaki', 'Capcay Brokoli Wortel', 'Tahu Kukus', 'Pisang Ambon'],
        calories: 645,
        proteinGrams: 30,
        allergens: ['Kedelai', 'Wijen'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Jadwal dirilis SPPG Semampir 02. Foto ompreng asli menyusul saat distribusi.',
        reactionCounts: { gasabar: 21, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
    ];
  }

  if (sppgId === 'smpn-1-purwareja-klampok') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Ayam Teriyaki & Tempe Mendoan',
        components: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Tumis Buncis Wortel', 'Tempe Mendoan', 'Pisang Ambon'],
        calories: 635,
        proteinGrams: 28,
        allergens: ['Kedelai', 'Wijen'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg'],
        notes: 'Sayuran segar dipasok petani lokal Purwareja Klampok, disajikan hangat dalam ompreng 4 sekat.',
        reactionCounts: { gasabar: 11, enak: 27, porsi_pas: 24, kurang_pas: 1 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Telur Balado Tomat & Sayur Sop',
        components: ['Nasi Putih', 'Telur Balado Tomat', 'Sayur Sop Wortel Kentang', 'Tahu Goreng', 'Jeruk Manis'],
        calories: 585,
        proteinGrams: 23,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        notes: 'Porsi disesuaikan standar kecukupan gizi siswa SMP Banjarnegara.',
        reactionCounts: { gasabar: 8, enak: 22, porsi_pas: 19, kurang_pas: 2 },
      },
    ];
  }

  if (sppgId === 'smkn-1-wanayasa') {
    return [
      {
        id: `${sppgId}_${today}`,
        sppgId,
        date: today,
        title: 'Paket Sup Ayam Sayuran Dataran Tinggi & Perkedel Kentang',
        components: ['Nasi Putih', 'Ayam Suwir Bumbu Gurih', 'Sup Wortel Kentang Wanayasa', 'Tempe Bacem', 'Pisang Ambon'],
        calories: 650,
        proteinGrams: 27,
        allergens: ['Kedelai', 'Telur'],
        stage: 'scheduled',
        photoUrls: [],
        notes: 'Sayuran wortel & kentang segar dari petani Wanayasa. Foto asli diunggah pukul 10.15 WIB.',
        reactionCounts: { gasabar: 23, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      },
      {
        id: `${sppgId}_${yesterday}`,
        sppgId,
        date: yesterday,
        title: 'Paket Telur Balado Ringan & Sayur Sop Hangat',
        components: ['Nasi Putih', 'Telur Balado Ringan', 'Sayur Sop Hangat', 'Tahu Goreng', 'Jeruk Kupas'],
        calories: 605,
        proteinGrams: 24,
        allergens: ['Telur', 'Kedelai'],
        stage: 'photo_ready',
        photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
        notes: 'Dikirim menggunakan kotak termal agar tetap hangat di kawasan pegunungan Wanayasa.',
        reactionCounts: { gasabar: 10, enak: 29, porsi_pas: 21, kurang_pas: 1 },
      },
    ];
  }

  return [
    {
      id: `${sppgId}_${today}`,
      sppgId,
      date: today,
      title: 'Paket Ayam Teriyaki & Tumis Buncis',
      components: ['Nasi Putih', 'Ayam Teriyaki Wijen', 'Tumis Buncis Wortel', 'Pisang Ambon'],
      calories: 640,
      proteinGrams: 29,
      portions: {
        large: {
          calories: 640,
          proteinGrams: 29,
          targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
          servingNotes: 'Nasi 150 g, Ayam Teriyaki 80 g, Sayur 65 g, Pisang 1 buah.',
        },
        small: {
          calories: 435,
          proteinGrams: 20,
          targetLabel: 'PAUD / TK & SD Kls 1–3',
          servingNotes: 'Nasi 100 g, Ayam Teriyaki 55 g, Sayur 45 g, Pisang 1 buah.',
        },
      },
      allergens: ['Kedelai', 'Wijen'],
      stage: 'photo_ready',
      photoUrls: [
        '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
        '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      ],
      notes: 'Disajikan hangat oleh dapur SPPG Pucang 2 menggunakan ompreng stainless 4 sekat sebelum jam istirahat ke-2.',
      reactionCounts: { gasabar: 18, enak: 42, porsi_pas: 27, kurang_pas: 3 },
    },
    {
      id: `${sppgId}_${tomorrow}`,
      sppgId,
      date: tomorrow,
      title: 'Paket Bola Daging Saus Tomat & Sup Jagung',
      components: ['Nasi Putih', 'Bola Daging Sapi', 'Sup Jagung Wortel', 'Tempe Bacem', 'Jeruk Manis'],
      calories: 665,
      proteinGrams: 31,
      portions: {
        large: {
          calories: 665,
          proteinGrams: 31,
          targetLabel: 'SMP / SMA / SMK & SD Kls 4–6',
          servingNotes: 'Nasi 150 g, Bola Daging 85 g, Sup Jagung 100 ml, Tempe 1 ptg.',
        },
        small: {
          calories: 450,
          proteinGrams: 21,
          targetLabel: 'PAUD / TK & SD Kls 1–3',
          servingNotes: 'Nasi 100 g, Bola Daging 55 g, Sup Jagung 75 ml, Tempe 1 ptg.',
        },
      },
      allergens: ['Kedelai', 'Gandum'],
      stage: 'scheduled',
      photoUrls: [],
      notes: 'Foto asli makanan kemasan akan diunggah dapur SPPG Pucang 2 pukul 09.30 WIB saat pengemasan selesai.',
      reactionCounts: { gasabar: 24, enak: 0, porsi_pas: 0, kurang_pas: 0 },
    },
    {
      id: `${sppgId}_${yesterday}`,
      sppgId,
      date: yesterday,
      title: 'Paket Ikan Bumbu Kuning & Bayam Jagung',
      components: ['Nasi Putih', 'Ikan Fillet Bumbu Kuning', 'Tumis Bayam Jagung', 'Tempe Goreng', 'Pepaya Potong'],
      calories: 615,
      proteinGrams: 28,
      allergens: ['Ikan', 'Kedelai'],
      stage: 'photo_ready',
      photoUrls: ['/src/assets/images/menu_ikan_kuning_1797052235304.jpg'],
      notes: 'Ikan tanpa duri dan bumbu kunyit tidak pedas agar ramah pencernaan siswa.',
      reactionCounts: { gasabar: 12, enak: 35, porsi_pas: 22, kurang_pas: 4 },
    },
    {
      id: `${sppgId}_${twoDaysAgo}`,
      sppgId,
      date: twoDaysAgo,
      title: 'Paket Telur Balado Ringan & Sayur Sop',
      components: ['Nasi Putih', 'Telur Balado Tidak Pedas', 'Sayur Sop Segar', 'Tahu Goreng', 'Jeruk Kupas'],
      calories: 590,
      proteinGrams: 24,
      allergens: ['Telur', 'Kedelai'],
      stage: 'photo_ready',
      photoUrls: ['/src/assets/images/menu_telur_balado_1797052236330.jpg'],
      notes: 'Sambal balado diolah dengan tomat segar tanpa cabai rawit.',
      reactionCounts: { gasabar: 9, enak: 31, porsi_pas: 25, kurang_pas: 2 },
    },
  ];
}

export function buildDemoStarterMenusForAllUnits(): MenuItem[] {
  return DEMO_SPPG_UNITS.flatMap((u) => buildDemoStarterMenus(u.sppgId));
}

export function buildDemoStarterIncidentReports(): IncidentReport[] {
  const today = getTodayDateStr();
  const now = Date.now();
  return [
    {
      id: 'MBG-PUC201',
      ticketCode: 'MBG-PUC201',
      sppgId: 'smkn-1-bawang',
      menuId: `smkn-1-bawang_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      nickname: 'Bagas (Siswa)',
      className: 'XI TO 2',
      priorityLevel: 'evaluasi',
      category: 'Kemasan Rusak',
      description: 'Tutup ompreng di kotak meja belakang sedikit penyok sehingga kuah tumis buncis agak merembes.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      status: 'Sedang Dicek',
      adminNote: 'Tim distribusi SPPG Pucang 2 sudah memeriksa ompreng di ruang kelas XI TO 2, mengganti 2 tutup yang penyok, dan mencatat evaluasi pengepakan.',
      createdAt: new Date(now - 45 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-PUC205',
      ticketCode: 'MBG-PUC205',
      sppgId: 'smkn-1-bawang',
      menuId: `smkn-1-bawang_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tumis Buncis',
      nickname: 'Ibu Sari (Orang Tua/Wali)',
      className: 'X AKL 1',
      priorityLevel: 'prioritas',
      category: 'Salah Menu',
      description: 'Paket makan siswa yang memiliki alergi wijen tertukar dengan porsi bertabur wijen. Mohon segera ditukar sebelum jam makan siang.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      status: 'Menunggu Dicek',
      createdAt: new Date(now - 12 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-KUT104',
      ticketCode: 'MBG-KUT104',
      sppgId: 'smpn-1-banjarnegara',
      menuId: `smpn-1-banjarnegara_${today}`,
      menuDate: today,
      menuTitle: 'Paket Telur Balado Ringan & Sayur Sop',
      nickname: 'Ibu Ratna (Orang Tua/Wali)',
      className: 'Wali Kelas 8C',
      priorityLevel: 'evaluasi',
      category: 'Porsi Kurang',
      description: 'Salah satu paket yang diterima anak kami tidak mendapatkan buah jeruk.',
      photoUrl: '/src/assets/images/menu_telur_balado_1797052236330.jpg',
      status: 'Menunggu Dicek',
      createdAt: new Date(now - 20 * 60 * 1000).toISOString(),
    },
    {
      id: 'MBG-KLP302',
      ticketCode: 'MBG-KLP302',
      sppgId: 'smpn-1-purwareja-klampok',
      menuId: `smpn-1-purwareja-klampok_${today}`,
      menuDate: today,
      menuTitle: 'Paket Ayam Teriyaki & Tempe Mendoan',
      nickname: 'Naufal (Siswa)',
      className: 'Kelas 9B',
      priorityLevel: 'evaluasi',
      category: 'Lainnya',
      description: 'Sendok di paket baris depan kurang 2 buah saat pembagian di kelas 9B.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_1797052233456.jpg',
      status: 'Selesai Ditindaklanjuti',
      adminNote: 'Petugas SPPG Klampok 01 telah mengirim tambahan 5 set sendok bersih ke ruang 9B.',
      createdAt: new Date(now - 110 * 60 * 1000).toISOString(),
    },
  ];
}

export function buildDemoStarterComments(sppgId: string, menuId: string): CommentItem[] {
  const now = Date.now();
  if (sppgId === 'smpn-1-banjarnegara') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Alya Putri (Siswa)',
        className: 'Kelas 8A',
        content: 'Telur baladonya tidak pedas jadi cocok buat makan siang, sayur sopnya juga masih hangat.',
        adminReplyText: 'Terima kasih Alya! Tim SPPG Kutabanjarnegara 01 selalu menyesuaikan tingkat pedas untuk siswa SMP.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 30 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'sman-1-bawang') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Fajar (Siswa)',
        className: 'XI MIPA 3',
        content: 'Ditunggu foto aslinya jam 10 nanti, bola daging sama sup jagungnya kelihatan mantap!',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'sman-1-banjarnegara') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Nadia Kusuma (Siswa)',
        className: 'XII IPA 1',
        content: 'Ikannya lembut tanpa duri, sayur bayamnya juga segar dan tidak terlalu asin.',
        adminReplyText: 'Terima kasih Nadia! SPPG Semampir 02 menjaga jadwal masak agar sayur tetap segar.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 22 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'smpn-1-purwareja-klampok') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Bapak Hendro (Orang Tua/Wali)',
        className: 'Wali 7D',
        content: 'Senang sekali melihat foto asli menu dan info alergen untuk anak-anak di Purwareja Klampok.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 40 * 60 * 1000).toISOString(),
      },
    ];
  }
  if (sppgId === 'smkn-1-wanayasa') {
    return [
      {
        id: `demo_cmt_1_${menuId}`,
        sppgId,
        menuId,
        nickname: 'Arif Hidayat (Siswa)',
        className: 'XI ATPH 1',
        content: 'Udara di Wanayasa dingin, pas banget kalau menunya ada sup hangat pakai kentang lokal.',
        flagCount: 0,
        flaggedByDevices: [],
        status: 'visible',
        createdAt: new Date(now - 28 * 60 * 1000).toISOString(),
      },
    ];
  }
  return [
    {
      id: `demo_cmt_1_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Raka Pratama (Siswa)',
      className: 'XI PPLG 1',
      content: 'Ayam teriyakinya empuk dan porsinya pas buat istirahat siang. Buncis wortelnya juga masih renyah.',
      photoUrl: '/src/assets/images/menu_ayam_teriyaki_detail_1797052232933.jpg',
      visibility: 'public',
      adminReplyText: 'Terima kasih masukannya, Raka! Tim dapur SPPG Pucang 2 akan terus menjaga standar kesegaran sayur.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 25 * 60 * 1000).toISOString(),
    },
    {
      id: `demo_cmt_2_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Ibu Dewi (Orang Tua/Wali)',
      className: 'Wali X AKL 2',
      content: 'Info alergen wijen dan kedelai di kartu menu sangat membantu orang tua memantau alergi anak.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 52 * 60 * 1000).toISOString(),
    },
    {
      id: `demo_cmt_3_${menuId}`,
      sppgId,
      menuId,
      nickname: 'Dimas Wijaya (Siswa)',
      className: 'XII TJKT 2',
      content: 'Pengantaran ke kelas hari ini tepat waktu pukul 10.00 WIB dan ompreng masih hangat.',
      flagCount: 0,
      flaggedByDevices: [],
      status: 'visible',
      createdAt: new Date(now - 95 * 60 * 1000).toISOString(),
    },
  ];
}

export async function fetchSppgUnits(): Promise<SppgUnit[]> {
  const path = 'sppg_units';
  try {
    return await fsRunQuery<SppgUnit>({ collectionId: path, limit: 20 });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchSppgUnitByIdOrSlug(idOrSlug: string): Promise<SppgUnit | null> {
  const path = 'sppg_units';
  try {
    const direct = await fsGetDoc<SppgUnit>(path, idOrSlug);
    if (direct) return direct;
    const matches = await fsRunQuery<SppgUnit>({
      collectionId: path,
      whereField: 'slug',
      whereStringValue: idOrSlug,
      limit: 1,
    });
    return matches[0] || null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${path}/${idOrSlug}`);
  }
}

export async function fetchMenusForSppg(sppgId: string): Promise<MenuItem[]> {
  const path = 'menus';
  try {
    const items = await fsRunQuery<Omit<MenuItem, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 60,
    });
    return items.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitMenuReaction(
  sppgId: string,
  menuId: string,
  deviceId: string,
  reactionType: ReactionType,
): Promise<void> {
  const reactionId = `${menuId}_${deviceId}`;
  try {
    await fsCommit([
      buildSetWrite(
        'menu_reactions',
        reactionId,
        {
          sppgId,
          menuId,
          deviceId,
          reactionType,
        },
        ['createdAt'],
        false,
      ),
      buildTransformWrite('menus', menuId, [
        {
          fieldPath: `reactionCounts.${reactionType}`,
          increment: { integerValue: '1' },
        },
        {
          fieldPath: 'updatedAt',
          setToServerValue: 'REQUEST_TIME',
        },
      ]),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `menu_reactions/${reactionId}`);
  }
}

export async function fetchCommentsForMenu(menuId: string, includeHidden = false): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const rows = await fsRunQuery<Omit<CommentItem, 'id'>>({
      collectionId: path,
      whereField: 'menuId',
      whereStringValue: menuId,
      limit: 100,
    });
    const list = includeHidden ? rows : rows.filter((c) => c.status === 'visible');
    return list.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCommentsForSppg(sppgId: string): Promise<CommentItem[]> {
  const path = 'comments';
  try {
    const list = await fsRunQuery<Omit<CommentItem, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 100,
    });
    return list.sort((a, b) => toEpochMs(b.createdAt) - toEpochMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createComment(input: {
  sppgId: string;
  menuId: string;
  nickname: string;
  className: string;
  content: string;
  photoUrl?: string;
  visibility?: CommentVisibility;
  authorDeviceId?: string;
}): Promise<string> {
  const path = 'comments';
  const commentId = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  try {
    await fsCommit([
      buildSetWrite(
        path,
        commentId,
        {
          sppgId: input.sppgId,
          menuId: input.menuId,
          nickname: input.nickname.trim(),
          className: input.className.trim(),
          content: input.content.trim(),
          ...(input.photoUrl ? { photoUrl: input.photoUrl } : {}),
          visibility: input.visibility || 'public',
          ...(input.authorDeviceId ? { authorDeviceId: input.authorDeviceId } : {}),
          flagCount: 0,
          flaggedByDevices: [],
          status: 'visible',
        },
        ['createdAt', 'updatedAt'],
        false,
      ),
    ]);
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${commentId}`);
  }
}

export async function flagComment(comment: CommentItem, deviceId: string): Promise<void> {
  if (comment.flaggedByDevices.includes(deviceId)) return;
  const path = `comments/${comment.id}`;
  const nextFlagCount = comment.flagCount + 1;
  const nextDevices = [...comment.flaggedByDevices, deviceId];
  const nextStatus = nextFlagCount >= 3 ? 'hidden' : comment.status;
  try {
    await fsCommit([
      buildUpdateWrite(
        'comments',
        comment.id,
        {
          flagCount: nextFlagCount,
          flaggedByDevices: nextDevices,
          status: nextStatus,
        },
        ['flagCount', 'flaggedByDevices', 'status'],
        ['updatedAt'],
      ),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function replyCommentAsSppg(commentId: string, replyText: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsCommit([
      buildUpdateWrite(
        'comments',
        commentId,
        {
          adminReplyText: replyText.trim(),
        },
        ['adminReplyText'],
        ['adminReplyAt', 'updatedAt'],
      ),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setCommentVisibility(commentId: string, status: 'visible' | 'hidden'): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsCommit([
      buildUpdateWrite('comments', commentId, { status }, ['status'], ['updatedAt']),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeComment(commentId: string): Promise<void> {
  const path = `comments/${commentId}`;
  try {
    await fsDeleteDoc('comments', commentId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createIncidentReport(input: {
  sppgId: string;
  menuId: string;
  menuDate: string;
  menuTitle: string;
  nickname: string;
  className: string;
  category: IncidentCategory;
  description: string;
  photoUrl?: string;
}): Promise<string> {
  const ticketCode = generateTicketCode();
  const path = `incident_reports/${ticketCode}`;
  try {
    const payload: Record<string, unknown> = {
      ticketCode,
      sppgId: input.sppgId,
      menuId: input.menuId,
      menuDate: input.menuDate,
      menuTitle: input.menuTitle,
      nickname: input.nickname.trim(),
      className: input.className.trim(),
      category: input.category,
      description: input.description.trim(),
      status: 'Menunggu Dicek',
    };
    if (input.photoUrl) {
      payload.photoUrl = input.photoUrl;
    }
    await fsCommit([
      buildSetWrite('incident_reports', ticketCode, payload, ['createdAt', 'updatedAt'], false),
    ]);
    return ticketCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchIncidentReportByTicket(ticketCode: string): Promise<IncidentReport | null> {
  const cleanCode = ticketCode.trim().toUpperCase();
  if (!/^MBG-[A-Z0-9]{6,12}$/.test(cleanCode)) {
    return null;
  }
  const path = `incident_reports/${cleanCode}`;
  try {
    return await fsGetDoc<Omit<IncidentReport, 'id'>>('incident_reports', cleanCode);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchIncidentReportsForSppg(sppgId: string): Promise<IncidentReport[]> {
  const path = 'incident_reports';
  try {
    const list = await fsRunQuery<Omit<IncidentReport, 'id'>>({
      collectionId: path,
      whereField: 'sppgId',
      whereStringValue: sppgId,
      limit: 100,
    });
    const priority: Record<IncidentStatus, number> = {
      'Menunggu Dicek': 0,
      'Sedang Dicek': 1,
      'Selesai Ditindaklanjuti': 2,
    };
    return list.sort((a, b) => {
      const pDiff = priority[a.status] - priority[b.status];
      if (pDiff !== 0) return pDiff;
      return toEpochMs(b.createdAt) - toEpochMs(a.createdAt);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateIncidentTicket(
  ticketCode: string,
  status: IncidentStatus,
  adminNote: string,
): Promise<void> {
  const path = `incident_reports/${ticketCode}`;
  try {
    const payload: Record<string, unknown> = { status };
    if (adminNote.trim()) {
      payload.adminNote = adminNote.trim();
    }
    await fsCommit([
      buildUpdateWrite('incident_reports', ticketCode, payload, ['status', 'adminNote'], ['updatedAt']),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveSppgUnitSettings(unit: SppgUnit): Promise<void> {
  const path = `sppg_units/${unit.sppgId}`;
  try {
    const payload: Record<string, unknown> = {
      sppgId: unit.sppgId,
      slug: unit.slug.trim().toLowerCase(),
      name: unit.name.trim(),
      schoolName: unit.schoolName.trim(),
      requireClassPin: unit.requireClassPin,
      blacklistWords: (unit.blacklistWords || []).slice(0, 50),
    };
    if (unit.address?.trim()) payload.address = unit.address.trim();
    if (unit.classPinHash) payload.classPinHash = unit.classPinHash;
    await fsCommit([buildSetWrite('sppg_units', unit.sppgId, payload, ['updatedAt'])]);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMenu(input: {
  sppgId: string;
  date: string;
  title: string;
  components: string[];
  calories?: number;
  proteinGrams?: number;
  allergens: string[];
  photoUrls: string[];
  notes?: string;
  existingMenu?: MenuItem | null;
}): Promise<string> {
  const menuId = input.existingMenu?.id || `${input.sppgId}_${input.date}`;
  const path = `menus/${menuId}`;
  const stage = input.photoUrls.length > 0 ? 'photo_ready' : 'scheduled';
  try {
    if (input.existingMenu) {
      const payload: Record<string, unknown> = {
        date: input.date,
        title: input.title.trim(),
        components: input.components,
        allergens: input.allergens,
        stage,
        photoUrls: input.photoUrls.slice(0, 3),
      };
      if (typeof input.calories === 'number' && !Number.isNaN(input.calories)) payload.calories = input.calories;
      if (typeof input.proteinGrams === 'number' && !Number.isNaN(input.proteinGrams)) payload.proteinGrams = input.proteinGrams;
      if (input.notes?.trim()) payload.notes = input.notes.trim();
      await fsCommit([
        buildUpdateWrite(
          'menus',
          menuId,
          payload,
          ['date', 'title', 'components', 'calories', 'proteinGrams', 'allergens', 'stage', 'photoUrls', 'notes'],
          ['updatedAt'],
        ),
      ]);
    } else {
      const payload: Record<string, unknown> = {
        sppgId: input.sppgId,
        date: input.date,
        title: input.title.trim(),
        components: input.components,
        allergens: input.allergens,
        stage,
        photoUrls: input.photoUrls.slice(0, 3),
        reactionCounts: { gasabar: 0, enak: 0, porsi_pas: 0, kurang_pas: 0 },
      };
      if (typeof input.calories === 'number' && !Number.isNaN(input.calories)) payload.calories = input.calories;
      if (typeof input.proteinGrams === 'number' && !Number.isNaN(input.proteinGrams)) payload.proteinGrams = input.proteinGrams;
      if (input.notes?.trim()) payload.notes = input.notes.trim();
      await fsCommit([buildSetWrite('menus', menuId, payload, ['createdAt', 'updatedAt'])]);
    }
    return menuId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMenu(menuId: string): Promise<void> {
  const path = `menus/${menuId}`;
  try {
    await fsDeleteDoc('menus', menuId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialSppgAndMenus(sppgUnit: SppgUnit): Promise<void> {
  try {
    await saveSppgUnitSettings(sppgUnit);
    const demoMenus = buildDemoStarterMenus(sppgUnit.sppgId);
    const writes = demoMenus.map((m) =>
      buildSetWrite(
        'menus',
        m.id,
        {
          sppgId: m.sppgId,
          date: m.date,
          title: m.title,
          components: m.components,
          calories: m.calories,
          proteinGrams: m.proteinGrams,
          allergens: m.allergens,
          stage: m.stage,
          photoUrls: m.photoUrls,
          notes: m.notes,
          reactionCounts: m.reactionCounts,
        },
        ['createdAt', 'updatedAt'],
      ),
    );
    await fsCommit(writes);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_initial_data');
  }
}
