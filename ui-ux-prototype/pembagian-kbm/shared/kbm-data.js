(function (global) {
  'use strict';

  var ACADEMIC_YEARS = [
    { id: 'ay-2627', tahunAjaran: '2026/2027', isActive: true },
    { id: 'ay-2526', tahunAjaran: '2025/2026', isActive: false },
  ];

  var CLASSES_24 = [
    'X A', 'X B', 'X C', 'X D', 'X E', 'X F', 'X G', 'X H',
    'XI IPA 1', 'XI IPA 2', 'XI IPA 3', 'XI IPS 1', 'XI IPS 2', 'XI IPS 3', 'XI AGAMA 1', 'XI AGAMA 2',
    'XII IPA 1', 'XII IPA 2', 'XII IPA 3', 'XII IPS 1', 'XII IPS 2', 'XII IPS 3', 'XII AGAMA 1', 'XII AGAMA 2'
  ];

  // 43 Teachers matching exact live Genap 2026/2027 metrics:
  // totalGuru=43, totalKelas=24, totalJamMengajar=1134, totalSetaraTugas=54,
  // active=38, tinggi(25-40)=17, overload(>40)=11
  var GURU_GENAP_2627 = [
    { id: 'g1', kode: '01', name: 'Dian Aprilia Dinanti, M.Pd', nip: '198904122015032004', grade: 'III/c', mapel: 'Bahasa Inggris', kelasDetail: 'X A–H (16), XI IPA 1–3 (12), XII IPA 1–3 (12), XII IPS 1–2 (10)', jamMengajar: 50, setaraTugas: 0, tugasList: [] },
    { id: 'g2', kode: '02', name: 'Dina Marcelina, S.Pd', nip: '199106182019032011', grade: 'III/b', mapel: 'Matematika Wajib', kelasDetail: 'X A–F (24), XI IPS 1–3 (12), XII IPS 1–3 (12)', jamMengajar: 48, setaraTugas: 0, tugasList: [] },
    { id: 'g3', kode: '03', name: 'L. M. Almadi, S.Pd.', nip: '198508092014031002', grade: 'III/c', mapel: 'Penjasorkes', kelasDetail: 'X A–H (24), XI IPA–IPS (24)', jamMengajar: 48, setaraTugas: 0, tugasList: [] },
    { id: 'g4', kode: '04', name: 'Sabariah, S.Pd', nip: '197912042009012005', grade: 'IV/a', mapel: 'Bahasa Indonesia', kelasDetail: 'XI IPA 1–3 (12), XI IPS 1–3 (12), XII IPA 1–3 (12), XII IPS 1–3 (11)', jamMengajar: 47, setaraTugas: 0, tugasList: [] },
    { id: 'g5', kode: '05', name: 'Arya Restu Pradana, S.Pd', nip: '199302152020121008', grade: 'III/a', mapel: 'Informatika / TIK', kelasDetail: 'X A–H (16), XI IPA 1–3 (12), XII IPA 1–3 (12)', jamMengajar: 40, setaraTugas: 6, tugasList: ['Pembina Ekstrakurikuler IT & Robotik (6 JP)'] },
    { id: 'g6', kode: '06', name: 'Nihun, S.Pd.I', nip: '197605112007011014', grade: 'IV/a', mapel: 'Al-Qur\'an Hadits', kelasDetail: 'X A–H (16), XI AGAMA 1–2 (8), XI IPA 1–3 (10), XII AGAMA 1–2 (10)', jamMengajar: 44, setaraTugas: 0, tugasList: [] },
    { id: 'g7', kode: '07', name: 'Siti Rafeatul Uyun, S.Pd', nip: '198811222015032006', grade: 'III/c', mapel: 'Kimia', kelasDetail: 'X A–H (16), XI IPA 1–3 (14), XII IPA 1–3 (14)', jamMengajar: 44, setaraTugas: 0, tugasList: [] },
    { id: 'g8', kode: '08', name: 'H. Mulhayan, S.Ag, M.Pd', nip: '197203192005011003', grade: 'IV/b', mapel: 'Fikih & Ushul Fikih', kelasDetail: 'XI AGAMA 1–2 (12), XII AGAMA 1–2 (12), X A–H (19)', jamMengajar: 43, setaraTugas: 0, tugasList: [] },
    { id: 'g9', kode: '09', name: 'Junaidi Mariyono, S.Pd.', nip: '198407272014031001', grade: 'III/d', mapel: 'Geografi', kelasDetail: 'X A–H (16), XI IPS 1–3 (14), XII IPS 1–3 (12)', jamMengajar: 42, setaraTugas: 0, tugasList: [] },
    { id: 'g10', kode: '10', name: 'Mascharudin, S.Ag', nip: '197509142006041009', grade: 'IV/a', mapel: 'Akidah Akhlak', kelasDetail: 'XI IPA 1–3 (6), XI IPS 1–3 (6), XII IPA–IPS (18)', jamMengajar: 30, setaraTugas: 12, tugasList: ['Wakil Kepala Bidang Kesiswaan (12 JP)'] },
    { id: 'g11', kode: '11', name: 'Wawan Hadi, S.Pd', nip: '198701082015031003', grade: 'III/c', mapel: 'Fisika', kelasDetail: 'X A–H (16), XI IPA 1–3 (13), XII IPA 1–3 (13)', jamMengajar: 42, setaraTugas: 0, tugasList: [] },
    { id: 'g12', kode: '12', name: 'Lalu Muhammad Zaenudin, S.E', nip: '198210172011011007', grade: 'III/d', mapel: 'Ekonomi', kelasDetail: 'X A–H (16), XI IPS 1–3 (12), XII IPS 1–3 (12)', jamMengajar: 40, setaraTugas: 0, tugasList: [] },
    { id: 'g13', kode: '13', name: 'Apriadi, S.Pd, M.Pd', nip: '198304212009011004', grade: 'IV/a', mapel: 'Biologi', kelasDetail: 'XI IPA 1–3 (15), XII IPA 1–3 (12)', jamMengajar: 27, setaraTugas: 12, tugasList: ['Wakil Kepala Bidang Kurikulum (12 JP)'] },
    { id: 'g14', kode: '14', name: 'Muhammad Yusri, SS, M.Pd', nip: '198608122014031005', grade: 'III/d', mapel: 'Bahasa Arab', kelasDetail: 'XI AGAMA 1–2 (12), XII AGAMA 1–2 (15)', jamMengajar: 27, setaraTugas: 12, tugasList: ['Kepala Laboratorium Bahasa & IT (12 JP)'] },
    { id: 'g15', kode: '15', name: 'Saeful, S.Pd', nip: '198802282015031002', grade: 'III/c', mapel: 'Sejarah Indonesia', kelasDetail: 'X A–H (16), XI IPA–IPS (12), XII IPA–IPS (10)', jamMengajar: 38, setaraTugas: 0, tugasList: [] },
    { id: 'g16', kode: '16', name: 'Diana Rahayu, S.Pd.', nip: '199005032019032009', grade: 'III/b', mapel: 'Matematika Peminatan', kelasDetail: 'XI IPA 1–3 (18), XII IPA 1–3 (18)', jamMengajar: 36, setaraTugas: 0, tugasList: [] },
    { id: 'g17', kode: '17', name: 'Mustapan, S.Ag', nip: '197408112005011006', grade: 'IV/a', mapel: 'SKI', kelasDetail: 'X A–H (16), XI AGAMA 1–2 (8), XII AGAMA 1–2 (11)', jamMengajar: 35, setaraTugas: 0, tugasList: [] },
    { id: 'g18', kode: '18', name: 'Baiq Rosmala Dewi, S.Pd', nip: '198907192015032008', grade: 'III/c', mapel: 'Sosiologi', kelasDetail: 'X A–H (15), XI IPS 1–3 (9), XII IPS 1–3 (9)', jamMengajar: 33, setaraTugas: 0, tugasList: [] },
    { id: 'g19', kode: '19', name: 'Azamul Haq, S.Ag., M.Pd', nip: '197811022007101001', grade: 'IV/a', mapel: 'Ilmu Tafsir', kelasDetail: 'XI AGAMA 1–2 (9), XII AGAMA 1–2 (9)', jamMengajar: 18, setaraTugas: 12, tugasList: ['Wakil Kepala Bidang Humas (12 JP)'] },
    { id: 'g20', kode: '20', name: 'Baiq Dewi Fatmawati, S.Sos.I', nip: '198401252011012006', grade: 'III/d', mapel: 'Bimbingan Konseling', kelasDetail: 'X A–D (15), XI IPA 1–3 (15)', jamMengajar: 30, setaraTugas: 0, tugasList: [] },
    { id: 'g21', kode: '21', name: 'H. Fatkul Arifin, S.Ag', nip: '197306152005011004', grade: 'IV/a', mapel: 'Ilmu Hadits', kelasDetail: 'X A–F (12), XI AGAMA 1–2 (9), XII AGAMA 1–2 (9)', jamMengajar: 30, setaraTugas: 0, tugasList: [] },
    { id: 'g22', kode: '22', name: 'Mariseni, S.Pd', nip: '198709102014032003', grade: 'III/c', mapel: 'Pendidikan Pancasila', kelasDetail: 'X A–H (16), XI IPA–IPS (14)', jamMengajar: 30, setaraTugas: 0, tugasList: [] },
    { id: 'g23', kode: '23', name: 'Hidayatul Adniyah, S.Pd', nip: '199203142019032012', grade: 'III/b', mapel: 'Bahasa Indonesia', kelasDetail: 'X A–G (21), XII AGAMA 1–2 (8)', jamMengajar: 29, setaraTugas: 0, tugasList: [] },
    { id: 'g24', kode: '24', name: 'Rusni, S.Pd', nip: '198112202009012007', grade: 'IV/a', mapel: 'Seni Budaya', kelasDetail: 'X A–H (16), XI IPA–IPS (12)', jamMengajar: 28, setaraTugas: 0, tugasList: [] },
    { id: 'g25', kode: '25', name: 'Rosni, S.Pd', nip: '198305162011012005', grade: 'III/d', mapel: 'Prakarya & KWU', kelasDetail: 'X A–F (12), XII IPA–IPS (14)', jamMengajar: 26, setaraTugas: 0, tugasList: [] },
    { id: 'g26', kode: '26', name: 'Zamdani Azwar, S.Qy.', nip: '199108092020121004', grade: 'III/a', mapel: 'Tahfidz Al-Qur\'an', kelasDetail: 'X A–H (16), XI AGAMA 1–2 (10)', jamMengajar: 26, setaraTugas: 0, tugasList: [] },
    { id: 'g27', kode: '27', name: 'Fahlilwati, S.Pd', nip: '198604032014032005', grade: 'III/c', mapel: 'Matematika', kelasDetail: 'X G–H (8), XII AGAMA 1–2 (8), XI AGAMA 1–2 (9)', jamMengajar: 25, setaraTugas: 0, tugasList: [] },
    { id: 'g28', kode: '28', name: 'H. Lalu Zulkifli, S.Pd, M.Pd', nip: '197709282007011008', grade: 'IV/a', mapel: 'Bahasa Inggris Lanjut', kelasDetail: 'XI AGAMA 1–2 (12), XII AGAMA 1–2 (13)', jamMengajar: 25, setaraTugas: 0, tugasList: [] },
    { id: 'g29', kode: '29', name: 'H. Mulkany, S.Pd.I, M.Pd', nip: '197602122006041006', grade: 'IV/a', mapel: 'Bahasa Arab', kelasDetail: 'X A–H (24)', jamMengajar: 24, setaraTugas: 0, tugasList: [] },
    { id: 'g30', kode: '30', name: 'Nurul Hidayati, S.Pd', nip: '199311172020122009', grade: 'III/a', mapel: 'Kimia', kelasDetail: 'XI IPA 1–3 (12), XII AGAMA 1–2 (10)', jamMengajar: 22, setaraTugas: 0, tugasList: [] },
    { id: 'g31', kode: '31', name: 'Ahmad Muzakkir, M.Pd.I', nip: '198501302015031004', grade: 'III/c', mapel: 'Fikih', kelasDetail: 'X A–E (10), XII IPA 1–3 (10)', jamMengajar: 20, setaraTugas: 0, tugasList: [] },
    { id: 'g32', kode: '32', name: 'Baiq Zulfa Aulia, S.Pd', nip: '199407222022032007', grade: 'III/a', mapel: 'Bimbingan Konseling', kelasDetail: 'X E–H (10), XII IPS 1–3 (8)', jamMengajar: 18, setaraTugas: 0, tugasList: [] },
    { id: 'g33', kode: '33', name: 'M. Syamsul Bahri, S.Pd', nip: '198909052019031006', grade: 'III/b', mapel: 'Pendidikan Pancasila', kelasDetail: 'XII IPA 1–3 (8), XII IPS 1–3 (8)', jamMengajar: 16, setaraTugas: 0, tugasList: [] },
    { id: 'g34', kode: '34', name: 'Siti Aminah, S.Pd.I', nip: '198712112015032003', grade: 'III/c', mapel: 'Akidah Akhlak', kelasDetail: 'X A–E (15)', jamMengajar: 15, setaraTugas: 0, tugasList: [] },
    { id: 'g35', kode: '35', name: 'Rizky Pratama, S.Kom', nip: '199506142023211005', grade: 'IX', mapel: 'Informatika', kelasDetail: 'XII IPS 1–3 (6), XII AGAMA 1–2 (6)', jamMengajar: 12, setaraTugas: 0, tugasList: [] },
    { id: 'g36', kode: '36', name: 'Halimatussa\'diyah, S.Pd', nip: '199208292020122011', grade: 'III/a', mapel: 'Seni Budaya', kelasDetail: 'XII IPA 1–3 (6), XII IPS 1–2 (4)', jamMengajar: 10, setaraTugas: 0, tugasList: [] },
    { id: 'g37', kode: '37', name: 'Drs. H. Abdurrahman', nip: '196804021999031002', grade: 'IV/b', mapel: 'Kepala Madrasah / Pembina', kelasDetail: 'XI AGAMA 1–2 (8)', jamMengajar: 8, setaraTugas: 0, tugasList: [] },
    { id: 'g38', kode: '38', name: 'Yuniarti Kartika, S.Pd', nip: '199603192023212008', grade: 'IX', mapel: 'Mulok Sasak', kelasDetail: 'X F–H (6)', jamMengajar: 6, setaraTugas: 0, tugasList: [] },
    { id: 'g39', kode: '39', name: 'Hendra Gunawan, S.Pd', nip: '199104152023211002', grade: 'IX', mapel: 'Ekonomi (Cadangan)', kelasDetail: 'Belum terdistribusi', jamMengajar: 0, setaraTugas: 0, tugasList: [] },
    { id: 'g40', kode: '40', name: 'Lailatul Qadriyah, S.Ag', nip: '198805212023212004', grade: 'IX', mapel: 'Tahfidz (Cadangan)', kelasDetail: 'Belum terdistribusi', jamMengajar: 0, setaraTugas: 0, tugasList: [] },
    { id: 'g41', kode: '41', name: 'Fathurrahman, S.Pd', nip: '199301092023211003', grade: 'IX', mapel: 'Biologi (Cadangan)', kelasDetail: 'Belum terdistribusi', jamMengajar: 0, setaraTugas: 0, tugasList: [] },
    { id: 'g42', kode: '42', name: 'Novianti Rahma, S.Pd', nip: '199510032023212006', grade: 'IX', mapel: 'Sosiologi (Cadangan)', kelasDetail: 'Belum terdistribusi', jamMengajar: 0, setaraTugas: 0, tugasList: [] },
    { id: 'g43', kode: '43', name: 'Zulkipli Hasan, S.Pd.I', nip: '199012282023211007', grade: 'IX', mapel: 'SKI (Cadangan)', kelasDetail: 'Belum terdistribusi', jamMengajar: 0, setaraTugas: 0, tugasList: [] },
  ];

  function computeStatus(totalJtm) {
    if (totalJtm > 40) return 'overload';
    if (totalJtm > 24) return 'tinggi';
    return 'normal';
  }

  function buildDataset(ayId, semester) {
    var jamFactor = 1;
    var tugasShift = 0;
    if (ayId === 'ay-2526') { jamFactor = 0.92; tugasShift = 0; }
    else if (semester === 'ganjil') { jamFactor = 0.96; tugasShift = 0; }

    var rows = GURU_GENAP_2627.map(function (g) {
      var jm = (ayId === 'ay-2627' && semester === 'genap')
        ? g.jamMengajar
        : Math.max(0, Math.round(g.jamMengajar * jamFactor));
      var st = g.setaraTugas + tugasShift;
      var tot = jm + st;
      return {
        id: g.id,
        kode: g.kode,
        name: g.name,
        nip: g.nip,
        grade: g.grade,
        mapel: g.mapel,
        kelasDetail: g.kelasDetail,
        jamMengajar: jm,
        setaraTugas: st,
        totalJtm: tot,
        tugasList: g.tugasList,
        status: computeStatus(tot),
      };
    }).sort(function (a, b) { return b.totalJtm - a.totalJtm; });

    var totalJam = rows.reduce(function (s, r) { return s + r.jamMengajar; }, 0);
    var totalTugas = rows.reduce(function (s, r) { return s + r.setaraTugas; }, 0);
    var activeCount = rows.filter(function (r) { return r.totalJtm > 0; }).length;
    var tinggiCount = rows.filter(function (r) { return r.status === 'tinggi'; }).length;
    var overloadCount = rows.filter(function (r) { return r.status === 'overload'; }).length;

    return {
      stats: {
        totalGuru: rows.length,
        totalKelas: 24,
        totalJamMengajar: totalJam,
        totalSetaraTugas: totalTugas,
        activeGuruCount: activeCount,
        tinggiCount: tinggiCount,
        overloadCount: overloadCount,
      },
      jtmSummary: rows,
    };
  }

  var TUGAS_TAMBAHAN_LIST = [
    { id: 't1', guruId: 'g13', guruName: 'Apriadi, S.Pd, M.Pd', guruNip: '198304212009011004', namaTugas: 'Wakil Kepala Bidang Kurikulum', kategori: 'struktural', keterangan: 'SK Kepala Madrasah No. 14/2026', setaraJam: 12 },
    { id: 't2', guruId: 'g10', guruName: 'Mascharudin, S.Ag', guruNip: '197509142006041009', namaTugas: 'Wakil Kepala Bidang Kesiswaan', kategori: 'struktural', keterangan: 'Koordinator ketertiban & OSIS', setaraJam: 12 },
    { id: 't3', guruId: 'g19', guruName: 'Azamul Haq, S.Ag., M.Pd', guruNip: '197811022007101001', namaTugas: 'Wakil Kepala Bidang Humas', kategori: 'struktural', keterangan: 'Kemitraan & publikasi', setaraJam: 12 },
    { id: 't4', guruId: 'g14', guruName: 'Muhammad Yusri, SS, M.Pd', guruNip: '198608122014031005', namaTugas: 'Kepala Laboratorium Bahasa & IT', kategori: 'kurikulum', keterangan: 'Pengelolaan CBT & Lab', setaraJam: 12 },
    { id: 't5', guruId: 'g5', guruName: 'Arya Restu Pradana, S.Pd', guruNip: '199302152020121008', namaTugas: 'Pembina Ekstrakurikuler IT & Robotik', kategori: 'kesiswaan', keterangan: 'Jadwal latihan Rabu & Sabtu', setaraJam: 6 },
  ];

  var DISTRIBUSI_SAMPLE = [
    { guruId: 'g1', guruName: 'Dian Aprilia Dinanti, M.Pd', mapelKode: 'H', mapelNama: 'Bahasa Inggris', cells: { 'X A': 2, 'X B': 2, 'X C': 2, 'X D': 2, 'XI IPA 1': 4, 'XI IPA 2': 4, 'XII IPA 1': 4 } },
    { guruId: 'g2', guruName: 'Dina Marcelina, S.Pd', mapelKode: 'I', mapelNama: 'Matematika Wajib', cells: { 'X A': 4, 'X B': 4, 'X C': 4, 'X D': 4, 'XI IPS 1': 4, 'XI IPS 2': 4, 'XII IPS 1': 4 } },
    { guruId: 'g5', guruName: 'Arya Restu Pradana, S.Pd', mapelKode: 'W', mapelNama: 'Informatika', cells: { 'X A': 2, 'X B': 2, 'X C': 2, 'X D': 2, 'XI IPA 1': 4, 'XI IPA 2': 4, 'XII IPA 1': 4 } },
    { guruId: 'g13', guruName: 'Apriadi, S.Pd, M.Pd', mapelKode: 'V', mapelNama: 'Biologi', cells: { 'X A': 0, 'X B': 0, 'X C': 0, 'X D': 0, 'XI IPA 1': 5, 'XI IPA 2': 5, 'XII IPA 1': 4 } },
    { guruId: 'g14', guruName: 'Muhammad Yusri, SS, M.Pd', mapelKode: 'E', mapelNama: 'Bahasa Arab', cells: { 'X A': 0, 'X B': 0, 'X C': 0, 'X D': 0, 'XI IPA 1': 3, 'XI IPA 2': 3, 'XII IPA 1': 3 } },
  ];

  var JADWAL_SAMPLE = {
    'Senin': [
      { jam: '1–2 (07:15 - 08:45)', kelas: 'X A', mapel: 'Bahasa Inggris', guru: 'Dian Aprilia Dinanti, M.Pd', ruang: 'R. X A' },
      { jam: '3–4 (09:00 - 10:30)', kelas: 'X A', mapel: 'Matematika Wajib', guru: 'Dina Marcelina, S.Pd', ruang: 'R. X A' },
      { jam: '5–6 (10:45 - 12:15)', kelas: 'XI IPA 1', mapel: 'Biologi', guru: 'Apriadi, S.Pd, M.Pd', ruang: 'Lab Biologi' },
      { jam: '7–8 (12:45 - 14:15)', kelas: 'XI AGAMA 1', mapel: 'Bahasa Arab', guru: 'Muhammad Yusri, SS, M.Pd', ruang: 'R. XI AG 1' },
    ],
    'Selasa': [
      { jam: '1–2 (07:15 - 08:45)', kelas: 'XI IPA 1', mapel: 'Informatika', guru: 'Arya Restu Pradana, S.Pd', ruang: 'Lab Komputer' },
      { jam: '3–4 (09:00 - 10:30)', kelas: 'XII IPA 1', mapel: 'Fisika', guru: 'Wawan Hadi, S.Pd', ruang: 'Lab Fisika' },
      { jam: '5–6 (10:45 - 12:15)', kelas: 'X B', mapel: 'Al-Qur\'an Hadits', guru: 'Nihun, S.Pd.I', ruang: 'R. X B' },
    ],
    'Rabu': [
      { jam: '1–2 (07:15 - 08:45)', kelas: 'XII IPS 1', mapel: 'Ekonomi', guru: 'Lalu Muhammad Zaenudin, S.E', ruang: 'R. XII IPS 1' },
      { jam: '3–4 (09:00 - 10:30)', kelas: 'XI IPS 1', mapel: 'Geografi', guru: 'Junaidi Mariyono, S.Pd.', ruang: 'R. XI IPS 1' },
    ],
  };

  function getSemesterLabel(ayId, semester) {
    var ay = ACADEMIC_YEARS.find(function (a) { return a.id === ayId; });
    var semLabel = semester === 'ganjil' ? 'Ganjil' : 'Genap';
    return semLabel + ' ' + (ay ? ay.tahunAjaran : '2026/2027');
  }

  function exportCopy(rows) {
    var header = ['No', 'Nama Guru', 'NIP', 'Jam Mengajar', 'Setara Tugas', 'Total JTM', 'Status'].join('\t');
    var lines = rows.map(function (r, idx) {
      var stLabel = r.status === 'overload' ? 'Overload' : r.status === 'tinggi' ? 'Tinggi' : r.totalJtm > 0 ? 'Normal' : 'Belum';
      return [idx + 1, r.name, r.nip || '-', r.jamMengajar, r.setaraTugas, r.totalJtm, stLabel].join('\t');
    });
    var text = [header].concat(lines).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    }
    return rows.length;
  }

  function exportCsv(rows, filename) {
    var esc = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
    var header = ['No', 'Nama Guru', 'NIP', 'Jam Mengajar', 'Setara Tugas', 'Total JTM', 'Status'].map(esc).join(',');
    var lines = rows.map(function (r, idx) {
      var stLabel = r.status === 'overload' ? 'Overload' : r.status === 'tinggi' ? 'Tinggi' : r.totalJtm > 0 ? 'Normal' : 'Belum';
      return [idx + 1, r.name, r.nip || '-', r.jamMengajar, r.setaraTugas, r.totalJtm, stLabel].map(esc).join(',');
    });
    var csv = '\uFEFF' + [header].concat(lines).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = (filename || 'Rekap_JTM_Guru') + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  global.KBM_DATA = {
    ACADEMIC_YEARS: ACADEMIC_YEARS,
    CLASSES_24: CLASSES_24,
    TUGAS_TAMBAHAN_LIST: TUGAS_TAMBAHAN_LIST,
    DISTRIBUSI_SAMPLE: DISTRIBUSI_SAMPLE,
    JADWAL_SAMPLE: JADWAL_SAMPLE,
    buildDataset: buildDataset,
    getSemesterLabel: getSemesterLabel,
    exportCopy: exportCopy,
    exportCsv: exportCsv,
  };
})(window);
