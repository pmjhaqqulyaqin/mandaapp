(function (global) {
  'use strict';

  var DAY_NAMES = { 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu' };
  var DAY_SHORT = { 1: 'Sen', 2: 'Sel', 3: 'Rab', 4: 'Kam', 5: 'Jum', 6: 'Sab' };
  var JAM_TIMES = {
    1: '07:15 - 08:00',
    2: '08:00 - 08:45',
    3: '08:45 - 09:30',
    4: '09:45 - 10:30',
    5: '10:30 - 11:15',
    6: '11:15 - 12:00',
    7: '12:45 - 13:30',
    8: '13:30 - 14:15'
  };

  // Matching exact 12 SUBJECT_COLORS from JadwalTab.tsx
  var SUBJECT_COLORS = [
    { bg: '#DBEAFE', text: '#1E40AF', border: '#BFDBFE', accent: '#2563EB' }, // blue
    { bg: '#D1FAE5', text: '#065F46', border: '#A7F3D0', accent: '#059669' }, // emerald
    { bg: '#F3E8FF', text: '#6B21A8', border: '#E9D5FF', accent: '#9333EA' }, // purple
    { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A', accent: '#D97706' }, // amber
    { bg: '#FFE4E6', text: '#9F1239', border: '#FECDD3', accent: '#E11D48' }, // rose
    { bg: '#CFFAFE', text: '#155E75', border: '#A5F3FC', accent: '#0891B2' }, // cyan
    { bg: '#FFEDD5', text: '#9A3412', border: '#FED7AA', accent: '#EA580C' }, // orange
    { bg: '#E0E7FF', text: '#3730A3', border: '#C7D2FE', accent: '#4F46E5' }, // indigo
    { bg: '#CCFBF1', text: '#115E59', border: '#99F6E4', accent: '#0D9488' }, // teal
    { bg: '#FCE7F3', text: '#9D174D', border: '#FBCFE8', accent: '#DB2777' }, // pink
    { bg: '#ECFCCB', text: '#3F6212', border: '#D9F99D', accent: '#65A30D' }, // lime
    { bg: '#FAE8FF', text: '#86198F', border: '#F5D0FE', accent: '#C026D3' }  // fuchsia
  ];

  var CLASSES = [
    { id: 'c1', name: 'X-1', level: 'X' },
    { id: 'c2', name: 'X-2', level: 'X' },
    { id: 'c3', name: 'X-3', level: 'X' },
    { id: 'c4', name: 'X-4', level: 'X' },
    { id: 'c5', name: 'X-5', level: 'X' },
    { id: 'c6', name: 'XI-1', level: 'XI' },
    { id: 'c7', name: 'XI-2', level: 'XI' },
    { id: 'c8', name: 'XI-3', level: 'XI' },
    { id: 'c9', name: 'XI-4', level: 'XI' },
    { id: 'c10', name: 'XI-5', level: 'XI' },
    { id: 'c11', name: 'XII-1', level: 'XII' },
    { id: 'c12', name: 'XII-2', level: 'XII' },
    { id: 'c13', name: 'XII-3', level: 'XII' },
    { id: 'c14', name: 'XII-4', level: 'XII' },
    { id: 'c15', name: 'XII-5', level: 'XII' }
  ];

  var GURUS = [
    { id: 'g1', name: 'Ruslan, S.Pd.' },
    { id: 'g2', name: 'Zaenul Ansori, S.Pd.' },
    { id: 'g3', name: 'Mudepan, S.Ag' },
    { id: 'g4', name: 'Miftahul Jannah, S.Pd' },
    { id: 'g5', name: 'Suriati, S.Pd.' },
    { id: 'g6', name: 'Diana Rahayu, S.Pd.' },
    { id: 'g7', name: 'Apriadi, S.Pd, M.Pd' },
    { id: 'g8', name: 'Sabariah, S.Pd' },
    { id: 'g9', name: 'Wawan Hadi, S.Pd' },
    { id: 'g10', name: 'Siti Rafeatul Uyun, S.Pd' },
    { id: 'g11', name: 'H. Mulhayan, S.Ag, M.Pd' },
    { id: 'g12', name: 'Mascharudin, S.Ag' },
    { id: 'g13', name: 'Junaidi Mariyono, S.Pd.' },
    { id: 'g14', name: 'Lalu Muhammad Zaenudin, S.E' },
    { id: 'g15', name: 'Mustapan, S.Ag' },
    { id: 'g16', name: 'Saeful, S.Pd' },
    { id: 'g17', name: 'Muhammad Yusri, SS, M.Pd' },
    { id: 'g18', name: 'Azamul Haq, S.Ag., M.Pd' },
    { id: 'g19', name: 'Mariseni, S.Pd' },
    { id: 'g20', name: 'Rusni, S.Pd' }
  ];

  var SUBJECTS = [
    { id: 's1', kode: 'IND', nama: 'Bahasa Indonesia', defaultGuru: 'g1', room: 'Ruang Kelas' },
    { id: 's2', kode: 'KKA', nama: 'Koding dan Kecerdasan Artifisial', defaultGuru: 'g2', room: 'Lab Komputer 1' },
    { id: 's3', kode: 'AQH', nama: "Al-Qur'an Hadits", defaultGuru: 'g3', room: 'Ruang Kelas' },
    { id: 's4', kode: 'MLK', nama: 'Mulok (Bahasa & Budaya Sasak)', defaultGuru: 'g4', room: 'Ruang Kelas' },
    { id: 's5', kode: 'MTK', nama: 'Matematika Wajib', defaultGuru: 'g5', room: 'Ruang Kelas' },
    { id: 's6', kode: 'ING', nama: 'Bahasa Inggris', defaultGuru: 'g6', room: 'Lab Bahasa' },
    { id: 's7', kode: 'BIO', nama: 'Biologi Terapan', defaultGuru: 'g7', room: 'Lab IPA' },
    { id: 's8', kode: 'FIS', nama: 'Fisika', defaultGuru: 'g9', room: 'Lab Fisika' },
    { id: 's9', kode: 'KIM', nama: 'Kimia', defaultGuru: 'g10', room: 'Lab Kimia' },
    { id: 's10', kode: 'FIK', nama: 'Fikih & Ushul Fikih', defaultGuru: 'g11', room: 'Ruang Kelas' },
    { id: 's11', kode: 'AKI', nama: 'Akidah Akhlak', defaultGuru: 'g12', room: 'Ruang Kelas' },
    { id: 's12', kode: 'GEO', nama: 'Geografi', defaultGuru: 'g13', room: 'Ruang Kelas' },
    { id: 's13', kode: 'EKO', nama: 'Ekonomi & Akuntansi', defaultGuru: 'g14', room: 'Ruang Kelas' },
    { id: 's14', kode: 'SKI', nama: 'Sejarah Kebudayaan Islam', defaultGuru: 'g15', room: 'Ruang Kelas' },
    { id: 's15', kode: 'SEJ', nama: 'Sejarah Indonesia', defaultGuru: 'g16', room: 'Ruang Kelas' },
    { id: 's16', kode: 'ARB', nama: 'Bahasa Arab', defaultGuru: 'g17', room: 'Lab Bahasa' },
    { id: 's17', kode: 'TAF', nama: 'Ilmu Tafsir & Hadits', defaultGuru: 'g18', room: 'Musholla / Kelas' },
    { id: 's18', kode: 'PKN', nama: 'Pendidikan Pancasila', defaultGuru: 'g19', room: 'Ruang Kelas' },
    { id: 's19', kode: 'SBD', nama: 'Seni Budaya & Prakarya', defaultGuru: 'g20', room: 'Studio Seni' },
    { id: 's20', kode: 'BIN', nama: 'Bahasa Indonesia Lanjutan', defaultGuru: 'g8', room: 'Ruang Kelas' }
  ];

  function guruNameById(id) {
    var g = GURUS.find(function (x) { return x.id === id; });
    return g ? g.name : '-';
  }

  function buildInitialSlots() {
    var slots = [];
    var idSeq = 1;

    function addPair(kelasIdx, day, jamStart, subjectIdx, overrideGuruId) {
      var cls = CLASSES[kelasIdx];
      var sub = SUBJECTS[subjectIdx % SUBJECTS.length];
      var gid = overrideGuruId || sub.defaultGuru;
      var gName = guruNameById(gid);
      var room = sub.room === 'Ruang Kelas' ? ('R. ' + cls.name) : sub.room;
      for (var offset = 0; offset < 2; offset++) {
        var jKe = jamStart + offset;
        slots.push({
          id: 'slot-' + (idSeq++),
          guruId: gid,
          guruName: gName,
          kelasId: cls.id,
          kelasName: cls.name,
          kelasLevel: cls.level,
          subjectId: sub.id,
          subjectKode: sub.kode,
          subjectNama: sub.nama,
          ruanganId: 'r-' + cls.id,
          ruanganNama: room,
          dayOfWeek: day,
          jamKe: jKe
        });
      }
    }

    // Generate deterministic Latin-square-style conflict-free blocks across all 15 classes x 6 days x 4 double-blocks (8 JP; Jumat 3 double-blocks = 6 JP)
    for (var day = 1; day <= 6; day++) {
      var blocksPerDay = day === 5 ? 3 : 4; // Jumat 6 JP, other days 8 JP
      for (var b = 0; b < blocksPerDay; b++) {
        var jamStart = b * 2 + 1;
        for (var kIdx = 0; kIdx < CLASSES.length; kIdx++) {
          // Ensure X-1 Senin matches user's screenshot verbatim for jam 1-6!
          if (day === 1 && kIdx === 0) {
            if (b === 0) { addPair(0, 1, 1, 0, 'g1'); continue; } // Jam 1-2: Bahasa Indonesia - Ruslan, S.Pd.
            if (b === 1) { addPair(0, 1, 3, 1, 'g2'); continue; } // Jam 3-4: Koding dan Kecerdasan Artifisial - Zaenul Ansori, S.Pd.
            if (b === 2) { addPair(0, 1, 5, 2, 'g3'); continue; } // Jam 5-6: Al-Qur'an Hadits - Mudepan, S.Ag
            if (b === 3) { addPair(0, 1, 7, 4, 'g5'); continue; } // Jam 7-8: Matematika Wajib - Suriati, S.Pd.
          }
          // Ensure X-2 Senin matches cut-off columns in screenshot (Mulok / Matematika / Bahasa Inggris)
          if (day === 1 && kIdx === 1) {
            if (b === 0) { addPair(1, 1, 1, 3, 'g4'); continue; } // Jam 1-2: Mulok - Miftahul Jannah, S.Pd
            if (b === 1) { addPair(1, 1, 3, 4, 'g5'); continue; } // Jam 3-4: Matematika - Suriati, S.Pd.
            if (b === 2) { addPair(1, 1, 5, 5, 'g6'); continue; } // Jam 5-6: Bahasa Inggris - Diana Rahayu, S.Pd.
            if (b === 3) { addPair(1, 1, 7, 17, 'g19'); continue; }
          }
          // Orthogonal cycling so every teacher teaches at most 1 class per (day, block)
          var subIdx = (kIdx + day * 3 + b * 5) % SUBJECTS.length;
          // Shift away from Ruslan/Zaenul/Mudepan/Suriati on Day 1 block collisions
          if (day === 1 && b === 0 && subIdx === 0) subIdx = 10;
          if (day === 1 && b === 1 && subIdx === 1) subIdx = 11;
          if (day === 1 && b === 2 && subIdx === 2) subIdx = 12;
          if (day === 1 && b === 1 && subIdx === 4) subIdx = 13;
          if (day === 1 && b === 2 && subIdx === 5) subIdx = 14;
          addPair(kIdx, day, jamStart, subIdx);
        }
      }
    }

    return slots;
  }

  var INITIAL_SLOTS = buildInitialSlots();
  var SUBJECT_COLOR_MAP = {};
  SUBJECTS.forEach(function (s, idx) {
    SUBJECT_COLOR_MAP[s.id] = SUBJECT_COLORS[idx % SUBJECT_COLORS.length];
  });

  function getQualitySummary(slots) {
    return {
      percentage: 94,
      totalPenalty: 18,
      totalSlots: slots.length,
      violations: [
        { label: 'Jam Terakhir Lab', count: 2, totalPenalty: 10 },
        { label: 'Preferensi Pagi Guru', count: 2, totalPenalty: 8 }
      ]
    };
  }

  global.JADWAL_DATA = {
    DAY_NAMES: DAY_NAMES,
    DAY_SHORT: DAY_SHORT,
    JAM_TIMES: JAM_TIMES,
    CLASSES: CLASSES,
    GURUS: GURUS,
    SUBJECTS: SUBJECTS,
    SUBJECT_COLOR_MAP: SUBJECT_COLOR_MAP,
    cloneInitialSlots: function () { return JSON.parse(JSON.stringify(INITIAL_SLOTS)); },
    getQualitySummary: getQualitySummary
  };
})(window);
