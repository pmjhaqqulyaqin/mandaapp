(function (global) {
  'use strict';

  var DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  var MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

  function parseDateParts(iso) {
    var p = String(iso || '2026-11-23').split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function formatIndoFull(iso) {
    var d = parseDateParts(iso);
    return DAYS_ID[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatIndoDay(iso) {
    return DAYS_ID[parseDateParts(iso).getDay()];
  }

  function formatIndoShort(iso) {
    var d = parseDateParts(iso);
    return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatBirthDate(iso) {
    var d = parseDateParts(iso);
    return d.getDate() + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  var ACTIVE_EXAM = {
    id: 'ex-asas-26',
    namaUjian: 'Asesmen Sumatif Akhir Semester (ASAS) Ganjil 2026/2027',
    jenis: 'Sumatif Akhir Semester',
    tahunAjaran: '2026/2027',
    semester: 'Ganjil',
    tanggalMulai: '2026-11-23',
    tanggalSelesai: '2026-12-03',
    status: 'aktif',
    ketuaPanitia: 'Apriadi, S.Pd, M.Pd',
    nipKetua: '198304212009011004',
    tempatTtd: 'Wanasaba',
    tanggalTtd: '2026-11-18'
  };

  var CLASSES = ['X-1', 'X-2', 'XI-1', 'XII-1'];

  var SUBJECT_OPTIONS = [
    'Bahasa Indonesia',
    "Al-Qur'an Hadits",
    'Matematika Wajib',
    'Bahasa Inggris',
    'Fisika / Sosiologi',
    'Sejarah Kebudayaan Islam',
    'Akidah Akhlak',
    'Fikih',
    'Bahasa Arab',
    'Informatika'
  ];

  var INITIAL_JADWAL = [
    { id: 'j1', tanggal: '2026-11-23', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Bahasa Indonesia', subjectId: 'mapel-bind', kelas: 'X-1' },
    { id: 'j2', tanggal: '2026-11-23', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Bahasa Indonesia', subjectId: 'mapel-bind', kelas: 'X-2' },
    { id: 'j3', tanggal: '2026-11-23', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Bahasa Indonesia', subjectId: 'mapel-bind', kelas: 'XI-1' },
    { id: 'j4', tanggal: '2026-11-23', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Bahasa Indonesia', subjectId: 'mapel-bind', kelas: 'XII-1' },

    { id: 'j5', tanggal: '2026-11-23', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: "Al-Qur'an Hadits", subjectId: 'mapel-qh', kelas: 'X-1' },
    { id: 'j6', tanggal: '2026-11-23', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: "Al-Qur'an Hadits", subjectId: 'mapel-qh', kelas: 'X-2' },
    { id: 'j7', tanggal: '2026-11-23', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: "Al-Qur'an Hadits", subjectId: 'mapel-qh', kelas: 'XI-1' },
    { id: 'j8', tanggal: '2026-11-23', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: "Al-Qur'an Hadits", subjectId: 'mapel-qh', kelas: 'XII-1' },

    { id: 'j9', tanggal: '2026-11-24', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Matematika Wajib', subjectId: 'mapel-mtk', kelas: 'X-1' },
    { id: 'j10', tanggal: '2026-11-24', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Matematika Wajib', subjectId: 'mapel-mtk', kelas: 'X-2' },
    { id: 'j11', tanggal: '2026-11-24', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Matematika Wajib', subjectId: 'mapel-mtk', kelas: 'XI-1' },
    { id: 'j12', tanggal: '2026-11-24', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Matematika Wajib', subjectId: 'mapel-mtk', kelas: 'XII-1' },

    { id: 'j13', tanggal: '2026-11-24', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Bahasa Inggris', subjectId: 'mapel-bing', kelas: 'X-1' },
    { id: 'j14', tanggal: '2026-11-24', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Bahasa Inggris', subjectId: 'mapel-bing', kelas: 'X-2' },
    { id: 'j15', tanggal: '2026-11-24', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Bahasa Inggris', subjectId: 'mapel-bing', kelas: 'XI-1' },
    { id: 'j16', tanggal: '2026-11-24', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Bahasa Inggris', subjectId: 'mapel-bing', kelas: 'XII-1' },

    { id: 'j17', tanggal: '2026-11-25', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Akidah Akhlak', subjectId: 'mapel-aa', kelas: 'X-1' },
    { id: 'j18', tanggal: '2026-11-25', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Akidah Akhlak', subjectId: 'mapel-aa', kelas: 'X-2' },
    { id: 'j19', tanggal: '2026-11-25', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Fisika / Sosiologi', subjectId: 'mapel-pil1', kelas: 'XI-1' },
    { id: 'j20', tanggal: '2026-11-25', waktuMulai: '07:45', waktuSelesai: '09:45', sesiKe: 1, mataPelajaran: 'Fisika / Sosiologi', subjectId: 'mapel-pil1', kelas: 'XII-1' },

    { id: 'j21', tanggal: '2026-11-25', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Fikih', subjectId: 'mapel-fikih', kelas: 'X-1' },
    { id: 'j22', tanggal: '2026-11-25', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Fikih', subjectId: 'mapel-fikih', kelas: 'X-2' },
    { id: 'j23', tanggal: '2026-11-25', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Fikih', subjectId: 'mapel-fikih', kelas: 'XI-1' },
    { id: 'j24', tanggal: '2026-11-25', waktuMulai: '10:15', waktuSelesai: '12:15', sesiKe: 2, mataPelajaran: 'Fikih', subjectId: 'mapel-fikih', kelas: 'XII-1' }
  ];

  var INITIAL_ROOMS = [
    { id: 'r1', namaRuang: 'RUANG 01', kapasitas: 10 },
    { id: 'r2', namaRuang: 'RUANG 02', kapasitas: 10 },
    { id: 'r3', namaRuang: 'RUANG 03', kapasitas: 8 },
    { id: 'r4', namaRuang: 'RUANG 04', kapasitas: 8 }
  ];

  var INITIAL_PENGAWAS_GROUPS = {
    jumlahPerRuang: 2,
    group1: [
      { code: '1', employeeId: 'e3', name: 'Mascharudin, S.Ag', nip: '197509142006041009', pangkat: 'Pembina / IVa' },
      { code: '2', employeeId: 'e4', name: 'Azamul Haq, S.Ag., M.Pd', nip: '197811022007101001', pangkat: 'Pembina / IVa' },
      { code: '3', employeeId: 'e5', name: 'Muhammad Yusri, SS, M.Pd', nip: '198608122014031005', pangkat: 'Penata Tk.I / IIId' },
      { code: '4', employeeId: 'e6', name: 'Dian Aprilia Dinanti, M.Pd', nip: '198904122015032004', pangkat: 'Penata / IIIc' }
    ],
    group2: [
      { code: 'A', employeeId: 'e7', name: 'Dina Marcelina, S.Pd', nip: '199106182019032011', pangkat: 'Penata Muda Tk.I / IIIb' },
      { code: 'B', employeeId: 'e8', name: 'Sabariah, S.Pd', nip: '197912042009012005', pangkat: 'Penata Tk.I / IIId' },
      { code: 'C', employeeId: 'e11', name: 'Saeful, S.Pd', nip: '198802282015031002', pangkat: 'Penata / IIIc' },
      { code: 'D', employeeId: 'e12', name: 'Mustapan, S.Ag', nip: '197408112005011006', pangkat: 'Pembina / IVa' }
    ]
  };

  var PANITIA_LIST = [
    { id: 'pan-1', name: 'Drs. H. Abdurrahman, M.Pd', nip: '196804021999031002', pangkat: 'Pembina Tk.I / IVb', jabatan: 'Penanggung Jawab' },
    { id: 'pan-2', name: 'Apriadi, S.Pd, M.Pd', nip: '198304212009011004', pangkat: 'Pembina / IVa', jabatan: 'Ketua Panitia' },
    { id: 'pan-3', name: 'Mascharudin, S.Ag', nip: '197509142006041009', pangkat: 'Pembina / IVa', jabatan: 'Wakil Ketua' },
    { id: 'pan-4', name: 'Muhammad Yusri, SS, M.Pd', nip: '198608122014031005', pangkat: 'Penata Tk.I / IIId', jabatan: 'Sekretaris' },
    { id: 'pan-5', name: 'Baiq Rosmala Dewi, S.Pd', nip: '198907192015032008', pangkat: 'Penata / IIIc', jabatan: 'Bendahara' },
    { id: 'pan-6', name: 'Arya Restu Pradana, S.Pd', nip: '199302152020121008', pangkat: 'Penata Muda / IIIa', jabatan: 'Teknisi & Proktor' }
  ];

  var INITIAL_DISTRIBUSI = [
    { id: 'd1', ruangId: 'r1', nomorMeja: 1, urutRuang: 1, nomorPeserta: '26-01-10-01-001', statusHadir: 'Hadir', siswa: { id: 's1', fullName: 'Ahmad Fathir Maulana', nis: '260101', nisn: '0094120001', className: 'X-1', birthPlace: 'Selong', birthDate: '2010-04-12' } },
    { id: 'd2', ruangId: 'r1', nomorMeja: 2, urutRuang: 2, nomorPeserta: '26-01-10-01-002', statusHadir: 'Hadir', siswa: { id: 's2', fullName: 'Baiq Nabila Azzahra', nis: '260102', nisn: '0094120002', className: 'X-1', birthPlace: 'Masbagik', birthDate: '2010-08-21' } },
    { id: 'd3', ruangId: 'r1', nomorMeja: 3, urutRuang: 3, nomorPeserta: '26-01-10-01-003', statusHadir: 'Izin', siswa: { id: 's3', fullName: 'Lalu Muhammad Rizki', nis: '260103', nisn: '0094120003', className: 'X-1', birthPlace: 'Pancor', birthDate: '2010-01-17' } },
    { id: 'd4', ruangId: 'r1', nomorMeja: 4, urutRuang: 4, nomorPeserta: '26-01-10-01-004', statusHadir: 'Hadir', siswa: { id: 's4', fullName: 'Siti Aisyah Rahmawati', nis: '260104', nisn: '0094120004', className: 'X-1', birthPlace: 'Wanasaba', birthDate: '2010-06-09' } },
    { id: 'd5', ruangId: 'r1', nomorMeja: 5, urutRuang: 5, nomorPeserta: '26-01-10-01-005', statusHadir: 'Sakit', siswa: { id: 's5', fullName: 'Haikal Alfarizi Pratama', nis: '260105', nisn: '0094120005', className: 'X-1', birthPlace: 'Aikmel', birthDate: '2010-11-03' } },
    { id: 'd6', ruangId: 'r1', nomorMeja: 6, urutRuang: 6, nomorPeserta: '26-01-10-01-006', statusHadir: 'Hadir', siswa: { id: 's6', fullName: 'Zakia Nurul Hidayah', nis: '260106', nisn: '0094120006', className: 'X-2', birthPlace: 'Suralaga', birthDate: '2010-02-27' } },
    { id: 'd7', ruangId: 'r1', nomorMeja: 7, urutRuang: 7, nomorPeserta: '26-01-10-01-007', statusHadir: 'Hadir', siswa: { id: 's7', fullName: 'Rafi Akbar Wijaya', nis: '260107', nisn: '0094120007', className: 'X-2', birthPlace: 'Pringgabaya', birthDate: '2010-09-14' } },
    { id: 'd8', ruangId: 'r1', nomorMeja: 8, urutRuang: 8, nomorPeserta: '26-01-10-01-008', statusHadir: 'Tidak Hadir', siswa: { id: 's8', fullName: 'NadiaSafitri Handayani', nis: '260108', nisn: '0094120008', className: 'X-2', birthPlace: 'Sakura', birthDate: '2010-05-30' } },

    { id: 'd9', ruangId: 'r2', nomorMeja: 1, urutRuang: 1, nomorPeserta: '26-01-10-02-001', statusHadir: 'Hadir', siswa: { id: 's9', fullName: 'Muhammad Zidan Al-Farabi', nis: '250201', nisn: '0083110001', className: 'XI-1', birthPlace: 'Selong', birthDate: '2009-03-19' } },
    { id: 'd10', ruangId: 'r2', nomorMeja: 2, urutRuang: 2, nomorPeserta: '26-01-10-02-002', statusHadir: 'Hadir', siswa: { id: 's10', fullName: 'Putri Humaira Khairunnisa', nis: '250202', nisn: '0083110002', className: 'XI-1', birthPlace: 'Terara', birthDate: '2009-07-08' } },
    { id: 'd11', ruangId: 'r2', nomorMeja: 3, urutRuang: 3, nomorPeserta: '26-01-10-02-003', statusHadir: 'Hadir', siswa: { id: 's11', fullName: 'Farhan Dwi Cahyadi', nis: '250203', nisn: '0083110003', className: 'XI-1', birthPlace: 'Sikur', birthDate: '2009-10-25' } },
    { id: 'd12', ruangId: 'r2', nomorMeja: 4, urutRuang: 4, nomorPeserta: '26-01-10-02-004', statusHadir: 'Izin', siswa: { id: 's12', fullName: 'Aulia Fitriani Ramadhani', nis: '250204', nisn: '0083110004', className: 'XI-1', birthPlace: 'Wanasaba', birthDate: '2009-12-11' } },
    { id: 'd13', ruangId: 'r2', nomorMeja: 5, urutRuang: 5, nomorPeserta: '26-01-10-02-005', statusHadir: 'Hadir', siswa: { id: 's13', fullName: 'Bagas Kurniawan Putra', nis: '250205', nisn: '0083110005', className: 'XI-1', birthPlace: 'Labuhan Haji', birthDate: '2009-04-02' } },
    { id: 'd14', ruangId: 'r2', nomorMeja: 6, urutRuang: 6, nomorPeserta: '26-01-10-02-006', statusHadir: 'Hadir', siswa: { id: 's14', fullName: 'Intan Permata Sari', nis: '250206', nisn: '0083110006', className: 'X-2', birthPlace: 'Sakra', birthDate: '2010-01-29' } },
    { id: 'd15', ruangId: 'r2', nomorMeja: 7, urutRuang: 7, nomorPeserta: '26-01-10-02-007', statusHadir: 'Hadir', siswa: { id: 's15', fullName: 'M. Syamsul Hadi', nis: '250207', nisn: '0083110007', className: 'X-2', birthPlace: 'Keruak', birthDate: '2010-08-15' } },
    { id: 'd16', ruangId: 'r2', nomorMeja: 8, urutRuang: 8, nomorPeserta: '26-01-10-02-008', statusHadir: 'Hadir', siswa: { id: 's16', fullName: 'Laila Fajrianti', nis: '250208', nisn: '0083110008', className: 'X-1', birthPlace: 'Suela', birthDate: '2010-07-04' } },

    { id: 'd17', ruangId: 'r3', nomorMeja: 1, urutRuang: 1, nomorPeserta: '26-01-12-03-001', statusHadir: 'Hadir', siswa: { id: 's17', fullName: 'Lalu Azhar Mubarak', nis: '240301', nisn: '0072900001', className: 'XII-1', birthPlace: 'Pancor', birthDate: '2008-02-14' } },
    { id: 'd18', ruangId: 'r3', nomorMeja: 2, urutRuang: 2, nomorPeserta: '26-01-12-03-002', statusHadir: 'Hadir', siswa: { id: 's18', fullName: 'Rizqia Amalia Husna', nis: '240302', nisn: '0072900002', className: 'XII-1', birthPlace: 'Selong', birthDate: '2008-06-23' } },
    { id: 'd19', ruangId: 'r3', nomorMeja: 3, urutRuang: 3, nomorPeserta: '26-01-12-03-003', statusHadir: 'Sakit', siswa: { id: 's19', fullName: 'Ilham Saputra Ramadhan', nis: '240303', nisn: '0072900003', className: 'XII-1', birthPlace: 'Pringgasela', birthDate: '2008-09-05' } },
    { id: 'd20', ruangId: 'r3', nomorMeja: 4, urutRuang: 4, nomorPeserta: '26-01-12-03-004', statusHadir: 'Hadir', siswa: { id: 's20', fullName: 'Hana Mardiana', nis: '240304', nisn: '0072900004', className: 'XII-1', birthPlace: 'Wanasaba', birthDate: '2008-11-18' } },
    { id: 'd21', ruangId: 'r3', nomorMeja: 5, urutRuang: 5, nomorPeserta: '26-01-12-03-005', statusHadir: 'Hadir', siswa: { id: 's21', fullName: 'Yusuf Maulana Ishak', nis: '240305', nisn: '0072900005', className: 'XII-1', birthPlace: 'Aikmel', birthDate: '2008-03-29' } },
    { id: 'd22', ruangId: 'r3', nomorMeja: 6, urutRuang: 6, nomorPeserta: '26-01-12-03-006', statusHadir: 'Hadir', siswa: { id: 's22', fullName: 'Dewi Sartika Wulandari', nis: '240306', nisn: '0072900006', className: 'XII-1', birthPlace: 'Masbagik', birthDate: '2008-12-07' } }
  ];

  var INITIAL_FORMAT_NILAI = [
    { id: 'fn-qh', mapel: "Al-Qur'an Hadits", tanggal: '23 Nov 2026', waktu: '10:15 – 12:15', tipe: 'campuran', jumlahPG: 40, jumlahEsai: 5, bobotPG: 60, bobotEsai: 40, kolomRemedial: true, isCustom: true },
    { id: 'fn-bind', mapel: 'Bahasa Indonesia', tanggal: '23 Nov 2026', waktu: '07:45 – 09:45', tipe: 'campuran', jumlahPG: 40, jumlahEsai: 5, bobotPG: 70, bobotEsai: 30, kolomRemedial: true, isCustom: false },
    { id: 'fn-bing', mapel: 'Bahasa Inggris', tanggal: '24 Nov 2026', waktu: '10:15 – 12:15', tipe: 'campuran', jumlahPG: 45, jumlahEsai: 5, bobotPG: 75, bobotEsai: 25, kolomRemedial: false, isCustom: true },
    { id: 'fn-mtk', mapel: 'Matematika Wajib', tanggal: '24 Nov 2026', waktu: '07:45 – 09:45', tipe: 'campuran', jumlahPG: 30, jumlahEsai: 5, bobotPG: 60, bobotEsai: 40, kolomRemedial: true, isCustom: true },
    { id: 'fn-aa', mapel: 'Akidah Akhlak', tanggal: '25 Nov 2026', waktu: '07:45 – 09:45', tipe: 'pilihan_ganda', jumlahPG: 50, jumlahEsai: 0, bobotPG: 100, bobotEsai: 0, kolomRemedial: false, isCustom: false },
    { id: 'fn-fikih', mapel: 'Fikih', tanggal: '25 Nov 2026', waktu: '10:15 – 12:15', tipe: 'esai', jumlahPG: 0, jumlahEsai: 10, bobotPG: 0, bobotEsai: 100, kolomRemedial: true, isCustom: false }
  ];

  function buildPengawasMatrix(jadwal, rooms, groups, seedShift) {
    var shift = Number(seedShift || 0);
    var sessionMap = {};
    jadwal.forEach(function (item) {
      var key = item.tanggal + '__' + item.waktuMulai + '__' + item.waktuSelesai;
      if (!sessionMap[key]) {
        sessionMap[key] = {
          key: key,
          tanggal: item.tanggal,
          waktuMulai: item.waktuMulai,
          waktuSelesai: item.waktuSelesai,
          sesiKe: item.sesiKe || 1,
          mapels: []
        };
      }
      if (sessionMap[key].mapels.indexOf(item.mataPelajaran) === -1) {
        sessionMap[key].mapels.push(item.mataPelajaran);
      }
    });

    var rows = Object.keys(sessionMap).sort().map(function (k) { return sessionMap[k]; });
    var dayCounters = {};
    var g1 = groups.group1 || [];
    var g2 = groups.group2 || [];

    return rows.map(function (row, idx) {
      dayCounters[row.tanggal] = (dayCounters[row.tanggal] || 0) + 1;
      var jamIdx = dayCounters[row.tanggal] - 1;
      var jamRoman = ROMAN[jamIdx] || String(jamIdx + 1);
      var assignments = {};
      rooms.forEach(function (room, rIdx) {
        if (room.id === 'r4') {
          assignments[room.id] = [];
          return;
        }
        var c1 = g1.length ? g1[(idx + rIdx + shift) % g1.length].code : '1';
        var c2 = g2.length ? g2[(idx + rIdx + shift) % g2.length].code : 'A';
        assignments[room.id] = groups.jumlahPerRuang === 1 ? [c1] : [c1, c2];
      });
      return {
        id: 'pw-' + idx,
        key: row.key,
        tanggal: row.tanggal,
        waktuMulai: row.waktuMulai,
        waktuSelesai: row.waktuSelesai,
        jamRoman: jamRoman,
        mapelSummary: row.mapels.join(' / '),
        assignments: assignments
      };
    });
  }

  function groupJadwalPivot(jadwal, search) {
    var q = String(search || '').trim().toLowerCase();
    var filtered = jadwal.filter(function (j) {
      if (!q) return true;
      return j.mataPelajaran.toLowerCase().indexOf(q) !== -1 ||
        j.kelas.toLowerCase().indexOf(q) !== -1 ||
        formatIndoFull(j.tanggal).toLowerCase().indexOf(q) !== -1;
    });

    var classesSet = {};
    CLASSES.forEach(function (c) { classesSet[c] = true; });
    filtered.forEach(function (j) { classesSet[j.kelas] = true; });
    var classes = Object.keys(classesSet);

    var dateGroups = [];
    var dateMap = {};
    filtered.forEach(function (j) {
      if (!dateMap[j.tanggal]) {
        dateMap[j.tanggal] = { tanggal: j.tanggal, sessionsMap: {} };
        dateGroups.push(dateMap[j.tanggal]);
      }
      var sKey = j.waktuMulai + '__' + j.waktuSelesai;
      if (!dateMap[j.tanggal].sessionsMap[sKey]) {
        dateMap[j.tanggal].sessionsMap[sKey] = {
          sKey: sKey,
          sesiKe: j.sesiKe || 1,
          waktuMulai: j.waktuMulai,
          waktuSelesai: j.waktuSelesai,
          byKelas: {}
        };
      }
      dateMap[j.tanggal].sessionsMap[sKey].byKelas[j.kelas] = j;
    });

    dateGroups.sort(function (a, b) { return a.tanggal.localeCompare(b.tanggal); });
    dateGroups.forEach(function (dg) {
      dg.sessions = Object.keys(dg.sessionsMap)
        .map(function (k) { return dg.sessionsMap[k]; })
        .sort(function (a, b) { return a.waktuMulai.localeCompare(b.waktuMulai); });
    });

    return { classes: classes, dateGroups: dateGroups };
  }

  function resolveCodeToEmployee(code, groups) {
    var all = (groups.group1 || []).concat(groups.group2 || []);
    return all.find(function (g) { return g.code === code; }) || null;
  }

  function getRoomName(rooms, roomId) {
    var r = rooms.find(function (x) { return x.id === roomId; });
    return r ? r.namaRuang : 'RUANG 01';
  }

  function getAttendanceSummary(list) {
    var out = { total: list.length, hadir: 0, izin: 0, sakit: 0, alfa: 0 };
    list.forEach(function (item) {
      if (item.statusHadir === 'Hadir') out.hadir++;
      else if (item.statusHadir === 'Izin') out.izin++;
      else if (item.statusHadir === 'Sakit') out.sakit++;
      else out.alfa++;
    });
    return out;
  }

  function buildQrSvg(seedText) {
    var hash = 0;
    var str = String(seedText || '26-01');
    for (var i = 0; i < str.length; i++) {
      hash = ((hash << 5) - hash) + str.charCodeAt(i);
      hash |= 0;
    }
    var rects = [
      '<rect x="1" y="1" width="7" height="7" fill="none" stroke="#0F172A" stroke-width="1.5"/>',
      '<rect x="3" y="3" width="3" height="3" fill="#0F172A"/>',
      '<rect x="16" y="1" width="7" height="7" fill="none" stroke="#0F172A" stroke-width="1.5"/>',
      '<rect x="18" y="3" width="3" height="3" fill="#0F172A"/>',
      '<rect x="1" y="16" width="7" height="7" fill="none" stroke="#0F172A" stroke-width="1.5"/>',
      '<rect x="3" y="18" width="3" height="3" fill="#0F172A"/>'
    ];
    for (var y = 0; y < 8; y++) {
      for (var x = 0; x < 8; x++) {
        var inCorner = (x < 3 && y < 3) || (x > 4 && y < 3) || (x < 3 && y > 4);
        if (inCorner) continue;
        if (((hash >> ((x + y) % 16)) ^ (x * 7 + y * 13)) & 1) {
          rects.push('<rect x="' + (x * 2 + 4) + '" y="' + (y * 2 + 4) + '" width="1.7" height="1.7" fill="#0F172A"/>');
        }
      }
    }
    return '<svg viewBox="0 0 24 24" width="44" height="44" aria-hidden="true" style="display:block;border:1px solid #E2E8F0;border-radius:4px;background:#fff;padding:2px;">' + rects.join('') + '</svg>';
  }

  function renderSingleKartuCardHtml(exam, row, roomName) {
    if (!row) return '';
    var initials = row.siswa.fullName.split(' ').slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    return [
      '<div class="preview-kartu-node" data-student-id="' + esc(row.id) + '" style="background:#FFFFFF;border:1.5px solid #CBD5E1;border-radius:10px;overflow:hidden;box-shadow:0 8px 22px rgba(15,23,42,0.10);color:#0F172A;font-family:Inter,system-ui,sans-serif;max-width:348px;width:100%;margin:0 auto;">',
      '  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:2px solid #047857;background:linear-gradient(135deg,#F0FDF4,#ECFDF5);">',
      '    <div style="width:26px;height:26px;border-radius:6px;background:#047857;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;flex-shrink:0;">MA</div>',
      '    <div style="text-align:center;min-width:0;flex:1;">',
      '      <div style="font-size:10px;font-weight:800;letter-spacing:.06em;color:#065F46;">KARTU PESERTA UJIAN</div>',
      '      <div style="font-size:10.5px;font-weight:700;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(exam.namaUjian) + '</div>',
      '      <div style="font-size:9px;color:#475569;font-weight:600;">Tahun Ajaran ' + esc(exam.tahunAjaran) + ' • Semester ' + esc(exam.semester) + '</div>',
      '    </div>',
      '    <div style="width:26px;height:26px;border-radius:999px;border:1.5px solid #047857;color:#047857;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:9px;flex-shrink:0;">M2</div>',
      '  </div>',
      '  <div style="padding:10px 12px 6px;display:grid;grid-template-columns:86px 8px 1fr;row-gap:4px;font-size:11px;line-height:1.35;">',
      '    <span style="color:#475569;font-weight:600;">No. Peserta</span><span>:</span><strong style="font-family:ui-monospace,monospace;color:#047857;font-size:11.5px;">' + esc(row.nomorPeserta) + '</strong>',
      '    <span style="color:#475569;font-weight:600;">Nama</span><span>:</span><strong style="color:#0F172A;">' + esc(row.siswa.fullName) + '</strong>',
      '    <span style="color:#475569;font-weight:600;">TTL</span><span>:</span><span>' + esc(row.siswa.birthPlace) + ', ' + esc(formatBirthDate(row.siswa.birthDate)) + '</span>',
      '    <span style="color:#475569;font-weight:600;">Kelas / NIS</span><span>:</span><span>' + esc(row.siswa.className) + ' / ' + esc(row.siswa.nis) + '</span>',
      '    <span style="color:#475569;font-weight:600;">Ruang Ujian</span><span>:</span><span style="font-weight:700;color:#1E293B;">' + esc(roomName) + ' (Meja ' + esc(row.nomorMeja) + ')</span>',
      '  </div>',
      '  <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:8px;padding:6px 12px 10px;border-top:1px dashed #E2E8F0;margin-top:4px;">',
      '    <div style="width:42px;height:52px;border-radius:4px;background:#E2E8F0;border:1px solid #CBD5E1;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#475569;font-weight:800;font-size:12px;flex-shrink:0;">' + esc(initials) + '<span style="font-size:7px;font-weight:600;margin-top:2px;">3x4</span></div>',
      '    <div style="flex:1;min-width:0;text-align:center;font-size:9.5px;line-height:1.25;color:#334155;">',
      '      <div>' + esc(exam.tempatTtd) + ', ' + esc(formatIndoShort(exam.tanggalTtd)) + '</div>',
      '      <div style="font-weight:600;">Ketua Panitia</div>',
      '      <div style="height:20px;display:flex;align-items:center;justify-content:center;gap:4px;">',
      '        <span style="display:inline-block;padding:1px 5px;border:1px dashed #059669;border-radius:99px;font-size:7.5px;color:#059669;font-weight:700;">STEMPEL</span>',
      '        <span style="font-family:cursive;font-size:11px;color:#047857;font-weight:700;">Apriadi</span>',
      '      </div>',
      '      <div style="font-weight:700;color:#0F172A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(exam.ketuaPanitia) + '</div>',
      '      <div style="font-size:8px;color:#64748B;">NIP. ' + esc(exam.nipKetua) + '</div>',
      '    </div>',
      '    <div style="flex-shrink:0;text-align:center;">' + buildQrSvg(row.nomorPeserta) + '<div style="font-size:7.5px;color:#64748B;margin-top:2px;">Scan Validasi</div></div>',
      '  </div>',
      '</div>'
    ].join('');
  }

  function cloneData() {
    return {
      exam: JSON.parse(JSON.stringify(ACTIVE_EXAM)),
      classes: CLASSES.slice(),
      subjects: SUBJECT_OPTIONS.slice(),
      jadwal: JSON.parse(JSON.stringify(INITIAL_JADWAL)),
      rooms: JSON.parse(JSON.stringify(INITIAL_ROOMS)),
      pengawasGroups: JSON.parse(JSON.stringify(INITIAL_PENGAWAS_GROUPS)),
      panitia: JSON.parse(JSON.stringify(PANITIA_LIST)),
      distribusi: JSON.parse(JSON.stringify(INITIAL_DISTRIBUSI)),
      formatNilai: JSON.parse(JSON.stringify(INITIAL_FORMAT_NILAI))
    };
  }

  global.UJIAN_TABS_DATA = {
    clone: cloneData,
    DAYS_ID: DAYS_ID,
    CLASSES: CLASSES,
    SUBJECT_OPTIONS: SUBJECT_OPTIONS,
    formatIndoFull: formatIndoFull,
    formatIndoDay: formatIndoDay,
    formatIndoShort: formatIndoShort,
    formatBirthDate: formatBirthDate,
    esc: esc,
    buildPengawasMatrix: buildPengawasMatrix,
    groupJadwalPivot: groupJadwalPivot,
    resolveCodeToEmployee: resolveCodeToEmployee,
    getRoomName: getRoomName,
    getAttendanceSummary: getAttendanceSummary,
    renderSingleKartuCardHtml: renderSingleKartuCardHtml
  };
})(window);
