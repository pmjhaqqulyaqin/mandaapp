(function (global) {
  'use strict';

  var EMPLOYEES = [
    { id: 'e1', name: 'Drs. H. Abdurrahman, M.Pd', role: 'Kepala Madrasah', nip: '196804021999031002' },
    { id: 'e2', name: 'Apriadi, S.Pd, M.Pd', role: 'Waka Kurikulum', nip: '198304212009011004' },
    { id: 'e3', name: 'Mascharudin, S.Ag', role: 'Waka Kesiswaan', nip: '197509142006041009' },
    { id: 'e4', name: 'Azamul Haq, S.Ag., M.Pd', role: 'Waka Humas', nip: '197811022007101001' },
    { id: 'e5', name: 'Muhammad Yusri, SS, M.Pd', role: 'Kepala Lab Bahasa & IT', nip: '198608122014031005' },
    { id: 'e6', name: 'Dian Aprilia Dinanti, M.Pd', role: 'Guru Bahasa Inggris', nip: '198904122015032004' },
    { id: 'e7', name: 'Dina Marcelina, S.Pd', role: 'Guru Matematika', nip: '199106182019032011' },
    { id: 'e8', name: 'Sabariah, S.Pd', role: 'Guru Bahasa Indonesia', nip: '197912042009012005' },
    { id: 'e9', name: 'Arya Restu Pradana, S.Pd', role: 'Operator & Proktor', nip: '199302152020121008' },
    { id: 'e10', name: 'Baiq Rosmala Dewi, S.Pd', role: 'Bendahara Madrasah', nip: '198907192015032008' },
    { id: 'e11', name: 'Saeful, S.Pd', role: 'Guru Sejarah', nip: '198802282015031002' },
    { id: 'e12', name: 'Mustapan, S.Ag', role: 'Guru SKI', nip: '197408112005011006' }
  ];

  var CLASSES = ['X A', 'X B', 'X C', 'X D', 'XI IPA 1', 'XI IPA 2', 'XI IPS 1', 'XII IPA 1', 'XII IPS 1', 'XII AGAMA 1'];
  var JENIS_PRESETS = ['PTS', 'PAS', 'US', 'UMBK', 'PAT', 'Sumatif Tengah Semester', 'Sumatif Akhir Semester'];
  var JABATAN_LIST = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Anggota'];

  var INITIAL_UJIANS = [
    {
      id: 'ex-1',
      namaUjian: 'Asesmen Sumatif Akhir Semester (ASAS) Genap 2025/2026',
      jenis: 'Sumatif Akhir Semester',
      tahunAjaran: '2025/2026',
      semester: 'Genap',
      tanggalMulai: '2026-06-02',
      tanggalSelesai: '2026-06-12',
      ketuaPanitiaId: 'e2',
      ketuaPanitia: { id: 'e2', name: 'Apriadi, S.Pd, M.Pd' },
      status: 'aktif',
      pengaturan: {
        kelasPeserta: ['X A', 'X B', 'X C', 'X D', 'XI IPA 1', 'XI IPA 2', 'XI IPS 1'],
        kop: {
          kementerian: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
          instansi: 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR',
          panitia: 'PANITIA ASESMEN SUMATIF AKHIR SEMESTER',
          alamat: 'Jl. Beririjarak Kec. Wanasaba Kab. Lombok Timur NTB'
        },
        ttd: {
          tempat: 'Wanasaba',
          tanggal: '2026-05-25',
          jabatan: 'Kepala Madrasah',
          nama: 'Drs. H. Abdurrahman, M.Pd',
          nip: '196804021999031002'
        },
        waktuSesi: {
          groups: [
            { label: 'Senin - Kamis & Sabtu', days: [1, 2, 3, 4, 6], sessions: [{ mulai: '07:30', selesai: '09:30' }, { mulai: '10:00', selesai: '12:00' }] },
            { label: "Jum'at", days: [5], sessions: [{ mulai: '07:15', selesai: '09:15' }, { mulai: '09:30', selesai: '11:30' }] }
          ]
        },
        kartuPeserta: {
          tempat: 'Wanasaba',
          tanggal: '2026-05-25',
          jabatan: 'Ketua Panitia',
          nama: 'Apriadi, S.Pd, M.Pd',
          nip: '198304212009011004',
          signatureUrl: 'https://placehold.co/120x60/transparent/065F46?text=TTD+Panitia',
          stampUrl: 'https://placehold.co/80x80/transparent/065F46?text=STEMPEL'
        }
      },
      panitia: [
        { id: 'p1', pegawaiId: 'e1', jabatan: 'Penanggung Jawab / Ketua', pegawai: { id: 'e1', name: 'Drs. H. Abdurrahman, M.Pd' } },
        { id: 'p2', pegawaiId: 'e2', jabatan: 'Ketua', pegawai: { id: 'e2', name: 'Apriadi, S.Pd, M.Pd' } },
        { id: 'p3', pegawaiId: 'e3', jabatan: 'Wakil Ketua', pegawai: { id: 'e3', name: 'Mascharudin, S.Ag' } },
        { id: 'p4', pegawaiId: 'e5', jabatan: 'Sekretaris', pegawai: { id: 'e5', name: 'Muhammad Yusri, SS, M.Pd' } },
        { id: 'p5', pegawaiId: 'e10', jabatan: 'Bendahara', pegawai: { id: 'e10', name: 'Baiq Rosmala Dewi, S.Pd' } },
        { id: 'p6', pegawaiId: 'e9', jabatan: 'Anggota', pegawai: { id: 'e9', name: 'Arya Restu Pradana, S.Pd' } },
        { id: 'p7', pegawaiId: 'e6', jabatan: 'Anggota', pegawai: { id: 'e6', name: 'Dian Aprilia Dinanti, M.Pd' } }
      ]
    },
    {
      id: 'ex-2',
      namaUjian: 'Ujian Madrasah Berbasis Komputer (UMBK) Kelas XII',
      jenis: 'UMBK',
      tahunAjaran: '2025/2026',
      semester: 'Genap',
      tanggalMulai: '2026-03-16',
      tanggalSelesai: '2026-03-26',
      ketuaPanitiaId: 'e5',
      ketuaPanitia: { id: 'e5', name: 'Muhammad Yusri, SS, M.Pd' },
      status: 'draft',
      pengaturan: {
        kelasPeserta: ['XII IPA 1', 'XII IPS 1', 'XII AGAMA 1'],
        kop: {
          kementerian: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
          instansi: 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR',
          panitia: 'PANITIA UJIAN MADRASAH (UMBK)',
          alamat: 'Jl. Beririjarak Kec. Wanasaba Kab. Lombok Timur NTB'
        },
        ttd: { tempat: 'Wanasaba', tanggal: '2026-03-05', jabatan: 'Kepala Madrasah', nama: 'Drs. H. Abdurrahman, M.Pd', nip: '196804021999031002' },
        waktuSesi: { groups: [{ label: 'Senin - Sabtu', days: [1, 2, 3, 4, 5, 6], sessions: [{ mulai: '07:30', selesai: '09:30' }] }] },
        kartuPeserta: { tempat: 'Wanasaba', tanggal: '2026-03-05', jabatan: 'Ketua Panitia', nama: 'Muhammad Yusri, SS, M.Pd', nip: '198608122014031005' }
      },
      panitia: [
        { id: 'p21', pegawaiId: 'e5', jabatan: 'Ketua', pegawai: { id: 'e5', name: 'Muhammad Yusri, SS, M.Pd' } },
        { id: 'p22', pegawaiId: 'e9', jabatan: 'Sekretaris', pegawai: { id: 'e9', name: 'Arya Restu Pradana, S.Pd' } },
        { id: 'p23', pegawaiId: 'e11', jabatan: 'Anggota', pegawai: { id: 'e11', name: 'Saeful, S.Pd' } }
      ]
    },
    {
      id: 'ex-3',
      namaUjian: 'Penilaian Akhir Semester (PAS) Ganjil 2025/2026',
      jenis: 'PAS',
      tahunAjaran: '2025/2026',
      semester: 'Ganjil',
      tanggalMulai: '2025-12-01',
      tanggalSelesai: '2025-12-10',
      ketuaPanitiaId: 'e4',
      ketuaPanitia: { id: 'e4', name: 'Azamul Haq, S.Ag., M.Pd' },
      status: 'selesai',
      pengaturan: {
        kelasPeserta: [],
        kop: {
          kementerian: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA',
          instansi: 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR',
          panitia: 'PANITIA PAS GANJIL',
          alamat: 'Jl. Beririjarak Kec. Wanasaba Kab. Lombok Timur NTB'
        },
        ttd: { tempat: 'Wanasaba', tanggal: '2025-11-20', jabatan: 'Kepala Madrasah', nama: 'Drs. H. Abdurrahman, M.Pd', nip: '196804021999031002' },
        waktuSesi: { groups: [{ label: 'Senin - Kamis & Sabtu', days: [1, 2, 3, 4, 6], sessions: [{ mulai: '07:30', selesai: '09:30' }] }] },
        kartuPeserta: { tempat: 'Wanasaba', tanggal: '2025-11-20', jabatan: 'Ketua Panitia', nama: 'Azamul Haq, S.Ag., M.Pd', nip: '197811022007101001' }
      },
      panitia: [
        { id: 'p31', pegawaiId: 'e4', jabatan: 'Ketua', pegawai: { id: 'e4', name: 'Azamul Haq, S.Ag., M.Pd' } },
        { id: 'p32', pegawaiId: 'e12', jabatan: 'Anggota', pegawai: { id: 'e12', name: 'Mustapan, S.Ag' } }
      ]
    }
  ];

  var TABS = [
    { key: 'master', shortLabel: 'Master', fullLabel: 'Master Ujian', icon: 'clipboardCheck' },
    { key: 'jadwal', shortLabel: 'Jadwal', fullLabel: 'Jadwal Ujian', icon: 'calendarDays' },
    { key: 'pengawas', shortLabel: 'Pengawas', fullLabel: 'Pengawas', icon: 'users' },
    { key: 'ruang', shortLabel: 'Ruang', fullLabel: 'Ruang & Peserta', icon: 'grid' },
    { key: 'kartu', shortLabel: 'Kartu', fullLabel: 'Kartu & ID', icon: 'creditCard' },
    { key: 'ba', shortLabel: 'BA', fullLabel: 'Berita Acara', icon: 'fileText' },
    { key: 'dh', shortLabel: 'DH', fullLabel: 'Daftar Hadir', icon: 'checkCircle' },
    { key: 'nilai', shortLabel: 'Nilai', fullLabel: 'Format Nilai', icon: 'fileSpreadsheet' }
  ];

  var BOTTOM_NAV_ITEMS = [
    { key: 'overview', label: 'Beranda', icon: 'home' },
    { key: 'jurnal', label: 'Jurnal', icon: 'notebookPen' },
    { key: 'attendance', label: 'Presensi', icon: 'qrCode' },
    { key: 'rapor', label: 'e-Nilai', icon: 'fileSpreadsheet' },
    { key: 'menu', label: 'Semua', icon: 'grid' }
  ];

  var TAB_SIMULATIONS = {
    jadwal: [
      { hari: 'Senin, 2 Jun 2026', sesi: 'Sesi 1 (07:30–09:30)', mapel: 'Bahasa Indonesia & Al-Qur\'an Hadits', kelas: 'Semua Tingkat X–XI' },
      { hari: 'Selasa, 3 Jun 2026', sesi: 'Sesi 1 (07:30–09:30)', mapel: 'Matematika Wajib & Fikih', kelas: 'Semua Tingkat X–XI' },
      { hari: 'Rabu, 4 Jun 2026', sesi: 'Sesi 2 (10:00–12:00)', mapel: 'Bahasa Inggris & Akidah Akhlak', kelas: 'Semua Tingkat X–XI' }
    ],
    pengawas: [
      { sesi: 'Senin • Sesi 1', ruang: 'Ruang 01 (X A)', kode: 'PG-04 (Sabariah, S.Pd)' },
      { sesi: 'Senin • Sesi 1', ruang: 'Ruang 02 (X B)', kode: 'PG-06 (Dian Aprilia Dinanti, M.Pd)' },
      { sesi: 'Selasa • Sesi 1', ruang: 'Ruang 03 (XI IPA 1)', kode: 'PG-11 (Saeful, S.Pd)' }
    ],
    ruang: [
      { nama: 'Ruang 01', kapasitas: 32, terisi: 32, kelas: 'X A' },
      { nama: 'Ruang 02', kapasitas: 32, terisi: 31, kelas: 'X B' },
      { nama: 'Ruang 03', kapasitas: 36, terisi: 34, kelas: 'XI IPA 1' }
    ]
  };

  function formatDateID(str) {
    if (!str) return '-';
    var parts = str.split('-');
    if (parts.length !== 3) return str;
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var mIdx = parseInt(parts[1], 10) - 1;
    return parseInt(parts[2], 10) + ' ' + (months[mIdx] || parts[1]) + ' ' + parts[0];
  }

  function cloneInitialUjians() {
    return JSON.parse(JSON.stringify(INITIAL_UJIANS));
  }

  global.UJIAN_DATA = {
    EMPLOYEES: EMPLOYEES,
    CLASSES: CLASSES,
    JENIS_PRESETS: JENIS_PRESETS,
    JABATAN_LIST: JABATAN_LIST,
    TABS: TABS,
    BOTTOM_NAV_ITEMS: BOTTOM_NAV_ITEMS,
    TAB_SIMULATIONS: TAB_SIMULATIONS,
    formatDateID: formatDateID,
    cloneInitialUjians: cloneInitialUjians
  };
})(window);
