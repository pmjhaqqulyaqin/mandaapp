(function (global) {
  'use strict';

  var ROLES = [
    { id: 'admin', label: 'Super Admin', short: 'Admin', badge: 'Full Akses', color: 'rose', homeHint: 'Semua 34 modul & konfigurasi sistem' },
    { id: 'kepala_madrasah', label: 'Kepala Madrasah', short: 'Kamad', badge: 'Pimpinan', color: 'purple', homeHint: 'Ringkasan eksekutif, monitor kelas, IKM & supervisi' },
    { id: 'wakil_kepala', label: 'Wakil Kepala', short: 'Waka', badge: 'Manajerial', color: 'indigo', homeHint: 'KBM, Presensi, Jurnal, Ujian & Kesiswaan' },
    { id: 'guru', label: 'Guru / Pendidik', short: 'Guru', badge: 'Pendidik', color: 'emerald', homeHint: 'Jurnal mengajar, e-Nilai Rapor & jadwal hari ini' },
    { id: 'wali_kelas', label: 'Wali Kelas', short: 'Walas', badge: 'Wali Kelas', color: 'cyan', homeHint: 'Pantauan siswa perwalian, presensi & e-Nilai' },
    { id: 'kepala_tu', label: 'Kepala Tata Usaha', short: 'Ka. TU', badge: 'Tata Usaha', color: 'amber', homeHint: 'e-Office persuratan, GTK, siswa & layanan PTSP' },
    { id: 'pegawai_tu', label: 'Pegawai TU', short: 'Staf TU', badge: 'Administrasi', color: 'orange', homeHint: 'Surat masuk/keluar, buku induk siswa & mutasi' },
    { id: 'operator', label: 'Operator EMIS/Simpatika', short: 'Operator', badge: 'Operator', color: 'sky', homeHint: 'NIS, Data Siswa, EMIS/Kelulusan & Ujian' },
    { id: 'pembina_ekstra', label: 'Pembina Ekstra', short: 'Pembina', badge: 'Ekskul', color: 'teal', homeHint: 'Jadwal, presensi & kegiatan ekstra' },
    { id: 'kepala_unit', label: 'Kepala Unit', short: 'Ka. Unit', badge: 'Unit', color: 'blue', homeHint: 'Monitoring layanan & operasional unit' },
    { id: 'student', label: 'Siswa', short: 'Siswa', badge: 'Peserta Didik', color: 'slate', homeHint: 'Kartu pelajar, jadwal & tugas pribadi' },
    { id: 'orang_tua', label: 'Orang Tua / Wali', short: 'Ortu/Wali', badge: 'Portal Ortu', color: 'pink', homeHint: 'Pantau kehadiran, tren & jurnal kelas anak' }
  ];

  var CATEGORIES = [
    {
      id: 'app-master',
      title: 'APP MASTER',
      items: [
        { key: 'overview', label: 'Overview', icon: 'home', desc: 'Monitor kelas real-time, KPI madrasah & aktivitas' },
        { key: 'ptsp', label: 'Pusat Layanan (PTSP)', icon: 'ticket', desc: '9 loket pelayanan SALAM MANDA & antrean tiket' },
        { key: 'eoffice', label: 'Korespondensi Dinas (e-Office)', icon: 'mail', desc: 'Penomoran surat otomatis, arsip keluar/masuk & disposisi' },
        { key: 'teacher-duties', label: 'Jadwal Tugas Guru', icon: 'calendarClock', desc: 'Jadwal piket, tugas tambahan & jam mengajar guru' }
      ]
    },
    {
      id: 'data-master',
      title: 'DATA MASTER',
      items: [
        { key: 'identity', label: 'Identitas Sekolah', icon: 'fileText', desc: 'Profil madrasah, kepala madrasah, NPSN & NSM' },
        { key: 'classes', label: 'Kelas & Rombel', icon: 'users', desc: 'Manajemen rombongan belajar, wali kelas & jurusan' },
        { key: 'students', label: 'Data Siswa', icon: 'graduationCap', desc: 'Buku induk, kelas/rombel, QR portal & data mandiri', badge: '1.248' },
        { key: 'student-card', label: 'Kartu Pelajar', icon: 'creditCard', desc: 'Desain & cetak massal kartu pelajar QR', subItems: ['Pratinjau', 'Edit Kartu', 'Pengaturan', 'Cetak Batch', 'Riwayat', 'Template'] },
        { key: 'nis', label: 'Nomor Induk Siswa', icon: 'hash', desc: 'Penomoran NIS terpusat & tahun ajaran', subItems: ['Data NIS', 'Generate Batch', 'Generate Satuan'] },
        { key: 'employees', label: 'Data Guru & Pegawai', icon: 'users', desc: 'Direktori GTK, NIP & status kepegawaian' },
        { key: 'subjects', label: 'Data Mata Pelajaran', icon: 'bookOpen', desc: 'Daftar mapel aktif per kurikulum & jurusan' },
        { key: 'kbm', label: 'Pembagian Tugas KBM', icon: 'calendarClock', desc: 'Distribusi jam mengajar, jadwal & tugas tambahan', subItems: ['Dashboard', 'Distribusi Jam', 'Tugas Tambahan', 'Jadwal', 'Pengaturan'] },
        { key: 'exams', label: 'Manajemen Ujian', icon: 'clipboardCheck', desc: 'Master ujian, jadwal, pengawas, ruang, kartu & berita acara', subItems: ['Master Ujian', 'Jadwal Ujian', 'Pengawas', 'Ruang & Peserta', 'Kartu & ID', 'Berita Acara', 'Daftar Hadir', 'Format Nilai'] },
        { key: 'attendance', label: 'Presensi Siswa', icon: 'qrCode', desc: 'Scanner QR, input manual, rekap harian & pengingat', badge: 'Live' },
        { key: 'jurnal', label: 'Jurnal Mengajar', icon: 'notebookPen', desc: 'Catat materi KBM berbasis jadwal real-time guru' },
        { key: 'rapor', label: 'e-Nilai / Rapor', icon: 'fileSpreadsheet', desc: 'Input nilai, tujuan pembelajaran & konfigurasi rapor', subItems: ['Input Nilai', 'Tujuan Pembelajaran', 'Konfigurasi'] }
      ]
    },
    {
      id: 'mutasi-pmb',
      title: 'MUTASI & PMB',
      items: [
        { key: 'ppdb', label: 'PMB / SIMPMB', icon: 'userPlus', desc: 'Pendaftaran peserta didik baru, verifikasi & seleksi', subItems: ['Overview', 'Data Pendaftar', 'Daftar Ulang', 'Seleksi & Pengumuman', 'Konfigurasi'], badge: '38 Baru' },
        { key: 'penilaian-pmb', label: 'Penilaian PMB', icon: 'clipboardCheck', desc: 'Input skor tes wawancara, BTQ & akademik calon siswa' },
        { key: 'mutasi', label: 'Mutasi Siswa', icon: 'arrowLeftRight', desc: 'Mutasi masuk, mutasi keluar, mutasi internal & laporan', subItems: ['Overview', 'Direktori', 'Mutasi Masuk', 'Mutasi Keluar', 'Mutasi Internal', 'Laporan'] },
        { key: 'ijazah', label: 'Kelulusan & Ijazah', icon: 'award', desc: 'Pendataan ijazah per rombel, validasi & ekspor', subItems: ['Data Siswa Lulus', 'Input Rombel', 'Input Global', 'Export', 'Pengaturan'] }
      ]
    },
    {
      id: 'alumni',
      title: 'ALUMNI',
      items: [
        { key: 'alumni', label: 'Direktori & Tracer Study', icon: 'briefcase', desc: 'Overview, direktori alumni, tracer study & pengaturan', subItems: ['Overview', 'Direktori', 'Tracer Study', 'Pengaturan'] }
      ]
    },
    {
      id: 'app-dashboard',
      title: 'APP DASHBOARD',
      items: [
        { key: 'news', label: 'Berita & Artikel', icon: 'newspaper', desc: 'Kelola publikasi portal informasi madrasah' },
        { key: 'announcements', label: 'Pengumuman', icon: 'megaphone', desc: 'Siaran pengumuman penting madrasah' },
        { key: 'calendar', label: 'Kalender Akademik', icon: 'calendarDays', desc: 'Agenda semester, ujian & libur madrasah' },
        { key: 'gallery', label: 'Galeri Media', icon: 'image', desc: 'Foto kegiatan & arsip visual' },
        { key: 'downloads', label: 'Pusat Unduhan', icon: 'download', desc: 'Dokumen & berkas publik untuk diunduh' },
        { key: 'contacts', label: 'Pesan Kontak', icon: 'messageCircle', desc: 'Kotak masuk pesan masyarakat & orang tua' },
        { key: 'pages', label: 'Halaman Profil & Dinamis', icon: 'fileText', desc: 'Editor halaman statis website & portal' },
        { key: 'menus', label: 'Manajemen Menu Publik', icon: 'listTree', desc: 'Susunan navigasi situs resmi' }
      ]
    },
    {
      id: 'administrator',
      title: 'ADMINISTRATOR',
      items: [
        { key: 'users', label: 'Pengguna & Hak Akses', icon: 'shieldCheck', desc: 'Akun pegawai/siswa, role matrix, audit log & sesi aktif', subItems: ['Daftar Pengguna', 'Hak Akses Menu', 'Audit Log', 'Sessions Aktif'] },
        { key: 'settings', label: 'Pengaturan Website', icon: 'settings', desc: 'Identitas madrasah, logo & kop surat, sosmed & sistem', subItems: ['Logo', 'Sosial', 'Peta', 'Links', 'Sistem'] },
        { key: 'wa-settings', label: 'WhatsApp Gateway', icon: 'messageCircle', desc: 'Notifikasi WA otomatis presensi & informasi ortu' },
        { key: 'integrations', label: 'Integrasi & Sinkron', icon: 'plug', desc: 'Integrasi GTK, EMIS & layanan eksternal' },
        { key: 'updates', label: 'Pusat Pembaruan', icon: 'refreshCw', desc: 'Versi rilis Web, PWA & Android APK' }
      ]
    }
  ];

  var ROLE_MENU_ACCESS = {
    admin: null, // null = all
    kepala_madrasah: ['overview', 'ptsp', 'eoffice', 'teacher-duties', 'classes', 'students', 'employees', 'kbm', 'exams', 'attendance', 'jurnal', 'rapor', 'ppdb', 'penilaian-pmb', 'mutasi', 'ijazah', 'alumni', 'calendar', 'announcements'],
    wakil_kepala: ['overview', 'teacher-duties', 'classes', 'students', 'employees', 'subjects', 'kbm', 'exams', 'attendance', 'jurnal', 'rapor', 'ppdb', 'penilaian-pmb', 'mutasi', 'calendar'],
    guru: ['overview', 'jurnal', 'teacher-duties', 'attendance', 'rapor', 'kbm', 'students', 'exams', 'calendar', 'announcements'],
    wali_kelas: ['overview', 'jurnal', 'teacher-duties', 'attendance', 'rapor', 'classes', 'students', 'calendar', 'announcements'],
    kepala_tu: ['overview', 'ptsp', 'eoffice', 'identity', 'classes', 'students', 'student-card', 'nis', 'employees', 'ppdb', 'mutasi', 'ijazah', 'contacts', 'settings', 'wa-settings'],
    pegawai_tu: ['overview', 'ptsp', 'eoffice', 'classes', 'students', 'student-card', 'nis', 'mutasi', 'ijazah', 'downloads'],
    operator: ['overview', 'identity', 'classes', 'students', 'nis', 'employees', 'subjects', 'kbm', 'exams', 'ppdb', 'ijazah', 'users', 'integrations'],
    pembina_ekstra: ['overview', 'students', 'attendance', 'calendar', 'announcements'],
    kepala_unit: ['overview', 'ptsp', 'eoffice', 'students', 'attendance', 'calendar'],
    student: ['overview', 'student-card', 'attendance', 'calendar', 'announcements', 'downloads'],
    orang_tua: ['overview']
  };

  var ROLE_BOTTOM_BARS = {
    admin: ['overview', 'students', 'attendance', 'menu', 'eoffice'],
    kepala_madrasah: ['overview', 'attendance', 'jurnal', 'menu', 'eoffice'],
    wakil_kepala: ['overview', 'kbm', 'jurnal', 'menu', 'attendance'],
    guru: ['overview', 'jurnal', 'attendance', 'menu', 'rapor'],
    wali_kelas: ['overview', 'jurnal', 'attendance', 'menu', 'students'],
    kepala_tu: ['overview', 'eoffice', 'students', 'menu', 'layanan'],
    pegawai_tu: ['overview', 'eoffice', 'students', 'menu', 'layanan'],
    operator: ['overview', 'students', 'nis', 'menu', 'users'],
    pembina_ekstra: ['overview', 'students', 'attendance', 'menu', 'calendar'],
    kepala_unit: ['overview', 'layanan', 'attendance', 'menu', 'eoffice'],
    student: ['overview', 'attendance', 'student-card', 'menu', 'calendar'],
    orang_tua: ['overview']
  };

  var SCHOOL_INFO = {
    name: 'MAN 2 LOMBOK TIMUR',
    shortName: 'MANDALOTIM App',
    npsn: '50222411',
    nsm: '131152030002',
    academicYear: '2026/2027',
    semester: 'Ganjil',
    city: 'Selong, Lombok Timur — NTB',
    appVersion: 'v2.4.0 (Android & Web)'
  };

  var KPI_SUMMARY = {
    totalSiswa: 1248,
    totalGTK: 94,
    persenKehadiran: 96.4,
    suratMasuk: 18,
    suratKeluar: 42,
    tiketPending: 5,
    ikm: { indexPct: 91.5, skorRataRata: '3.66', totalResponden: 148, grade: 'A', label: 'Sangat Baik' }
  };

  var CLASSROOM_MONITOR = {
    dayName: 'Rabu',
    autoJamKe: 4,
    currentJamKe: 4,
    availableJamKe: [1, 2, 3, 4, 5, 6, 7, 8],
    totalKelas: 24,
    totalTerisi: 21,
    totalKosong: 3,
    schedules: [
      { className: 'X A', subject: 'Matematika Wajib', teacherName: 'Hj. Sri Wahyuni, S.Pd', jam: '4 (09:45 - 10:30)', isFilled: true },
      { className: 'X B', subject: 'Bahasa Arab', teacherName: 'M. Hasyim Asy\'ari, M.Pd.I', jam: '4 (09:45 - 10:30)', isFilled: true },
      { className: 'XI IPA 1', subject: 'Fisika Peminatan', teacherName: 'Ahmad Fauzi, M.Pd', jam: '4 (09:45 - 10:30)', isFilled: true },
      { className: 'XI IPS 2', subject: 'Ekonomi', teacherName: 'Lalu Hendra Wijaya, S.E', jam: '4 (09:45 - 10:30)', isFilled: false },
      { className: 'XII IPA 1', subject: 'Kimia Organik', teacherName: 'Baiq Rahmi Hidayati, M.Pd', jam: '4 (09:45 - 10:30)', isFilled: true },
      { className: 'XII IPA 2', subject: 'Biologi', teacherName: 'Dr. Nurhayati, M.Si', jam: '4 (09:45 - 10:30)', isFilled: false },
      { className: 'XII Agama 1', subject: 'Fikih Munakahat', teacherName: 'Ust. M. Yusuf, Lc', jam: '4 (09:45 - 10:30)', isFilled: false },
      { className: 'XII IPS 1', subject: 'Sosiologi', teacherName: 'Dra. Aminah Zuraida', jam: '4 (09:45 - 10:30)', isFilled: true }
    ]
  };

  var WEEKLY_ATTENDANCE = [
    { day: 'Sen', Hadir: 1205, Terlambat: 21, IzinSakit: 18, Alpa: 4 },
    { day: 'Sel', Hadir: 1198, Terlambat: 19, IzinSakit: 25, Alpa: 6 },
    { day: 'Rab', Hadir: 1204, Terlambat: 18, IzinSakit: 22, Alpa: 4 },
    { day: 'Kam', Hadir: 1212, Terlambat: 14, IzinSakit: 19, Alpa: 3 },
    { day: 'Jum', Hadir: 1218, Terlambat: 11, IzinSakit: 15, Alpa: 4 },
    { day: 'Sab', Hadir: 1195, Terlambat: 24, IzinSakit: 23, Alpa: 6 }
  ];

  var RECENT_ACTIVITIES = [
    { type: 'attendance', title: 'Scan QR Masuk • Ahmad Zaki Pratama', detail: 'XII IPA 1 • Pintu Gerbang Utama', time: '07:12' },
    { type: 'jurnal', title: 'Jurnal Jam ke-3 Disimpan', detail: 'Fisika Peminatan • XI IPA 1 oleh Ahmad Fauzi, M.Pd', time: '09:40' },
    { type: 'surat_keluar', title: 'Nomor Surat B-0142/Ma.18.07', detail: 'Undangan Rapat Komite Madrasah • Ka. TU', time: '09:15' },
    { type: 'ptsp', title: 'Tiket PTSP #TK-2026-089', detail: 'Permohonan Surat Keterangan Aktif • Diterima', time: '08:50' },
    { type: 'ppdb', title: 'Verifikasi Berkas PMB #PMB-038', detail: 'Baiq Salma Azzahra • Jalur Prestasi Akademik', time: '08:25' }
  ];

  var UPCOMING_EVENTS = [
    { dateNum: '08', monthShort: 'DES', title: 'Penilaian Akhir Semester (PAS) Ganjil', dateRange: 'Senin, 8 Des — 17 Des 2026', category: 'Ujian & Kurikulum' },
    { dateNum: '19', monthShort: 'DES', title: 'Classmeeting & Pekan Kreativitas Siswa', dateRange: 'Sabtu, 19 Des — 22 Des 2026', category: 'Kesiswaan' },
    { dateNum: '23', monthShort: 'DES', title: 'Pembagian Rapor Semester Ganjil', dateRange: 'Rabu, 23 Des 2026', category: 'Akademik' }
  ];

  var STUDENTS = [
    {
      id: 'st-001',
      nis: '241001',
      nisn: '0084512931',
      fullName: 'Ahmad Zaki Pratama',
      gender: 'Laki-laki',
      className: 'XII IPA 1',
      waliKelas: 'Baiq Rahmi Hidayati, M.Pd',
      status: 'Aktif',
      selfUpdateCompleted: true,
      selfUpdateAt: '2 Des 2026, 08:15',
      birthPlace: 'Selong',
      birthDate: '2009-04-14',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '2',
      jumlahSaudara: '3',
      bahasa: 'Indonesia & Sasak',
      golDarah: 'O',
      tempatTinggal: 'Bersama Orang Tua',
      jarakKm: '3.2',
      nik: '5203071404090002',
      noKk: '5203071102080014',
      address: 'Jl. Prof. M. Yamin SH No. 28, Kel. Pancor, Selong, Lombok Timur',
      attendanceSummary: { hadir: 112, terlambat: 2, sakit: 1, izin: 1, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'H. Muhammad Zainuddin, S.Ag', pendidikan: 'S1', pekerjaan: 'ASN Kemenag', phone: '081907452100', address: 'Jl. Prof. M. Yamin SH No. 28, Pancor' },
        { type: 'Ibu', name: 'Hj. Rohani, S.Pd', pendidikan: 'S1', pekerjaan: 'Guru Madrasah', phone: '081907452101', address: 'Jl. Prof. M. Yamin SH No. 28, Pancor' },
        { type: 'Wali', name: '-', pendidikan: '-', pekerjaan: '-', phone: '-', address: '-' }
      ],
      education: { previousSchool: 'MTsN 1 Lombok Timur', sttbNumber: 'MTs.18.03/0142/2024', sttbDate: '12 Juni 2024', acceptDate: '15 Juli 2024' },
      physical: [
        { sem: 'Sem 1 (X)', tb: '164 cm', bb: '52 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' },
        { sem: 'Sem 3 (XI)', tb: '168 cm', bb: '56 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' },
        { sem: 'Sem 5 (XII)', tb: '171 cm', bb: '59 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }
      ],
      grades: [
        { subject: 'Pendidikan Agama Islam', x1: 90, x2: 91, xi1: 92, xi2: 92, xii1: 94 },
        { subject: 'Bahasa Indonesia', x1: 86, x2: 88, xi1: 87, xi2: 89, xii1: 90 },
        { subject: 'Matematika Wajib', x1: 89, x2: 90, xi1: 91, xi2: 93, xii1: 94 },
        { subject: 'Fisika Peminatan', x1: 88, x2: 89, xi1: 90, xi2: 92, xii1: 93 },
        { subject: 'Kimia Peminatan', x1: 87, x2: 88, xi1: 89, xi2: 90, xii1: 92 },
        { subject: 'Bahasa Arab', x1: 85, x2: 87, xi1: 88, xi2: 89, xii1: 91 }
      ],
      ekskul: [
        { name: 'KIR (Karya Ilmiah Remaja)', predikat: 'Sangat Baik (A)', ket: 'Finalis MYRES Kemenag Tingkat Provinsi' },
        { name: 'Pramuka Penegak', predikat: 'Baik (B+)', ket: 'Dewan Ambalan MAN 2 Lotim' }
      ]
    },
    {
      id: 'st-002',
      nis: '241002',
      nisn: '0089134502',
      fullName: 'Siti Nurhaliza Putri',
      gender: 'Perempuan',
      className: 'XI IPS 2',
      waliKelas: 'Dra. Aminah Zuraida',
      status: 'Aktif',
      selfUpdateCompleted: true,
      selfUpdateAt: '1 Des 2026, 14:20',
      birthPlace: 'Masbagik',
      birthDate: '2009-09-21',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '1',
      jumlahSaudara: '2',
      bahasa: 'Indonesia',
      golDarah: 'A',
      tempatTinggal: 'Bersama Orang Tua',
      jarakKm: '5.5',
      nik: '5203056109090001',
      noKk: '5203050812070033',
      address: 'Dusun Karang Baru, Masbagik Selatan, Lombok Timur',
      attendanceSummary: { hadir: 110, terlambat: 1, sakit: 3, izin: 2, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'Lalu Kamaruddin', pendidikan: 'SMA', pekerjaan: 'Wiraswasta', phone: '085239881122', address: 'Masbagik Selatan' },
        { type: 'Ibu', name: 'Baiq Mariani', pendidikan: 'SMP', pekerjaan: 'Ibu Rumah Tangga', phone: '085239881123', address: 'Masbagik Selatan' }
      ],
      education: { previousSchool: 'SMPN 1 Masbagik', sttbNumber: 'DN-23/D-SMP/0881', sttbDate: '10 Juni 2025', acceptDate: '14 Juli 2025' },
      physical: [{ sem: 'Sem 1 (X)', tb: '156 cm', bb: '47 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [
        { subject: 'Ekonomi', x1: 88, x2: 89, xi1: 91, xi2: null, xii1: null },
        { subject: 'Sosiologi', x1: 90, x2: 91, xi1: 92, xi2: null, xii1: null },
        { subject: 'Geografi', x1: 87, x2: 88, xi1: 90, xi2: null, xii1: null }
      ],
      ekskul: [{ name: 'PMR (Palang Merah Remaja)', predikat: 'Sangat Baik (A)', ket: 'Sekretaris PMR Wira' }]
    },
    {
      id: 'st-003',
      nis: '261015',
      nisn: '0102938475',
      fullName: 'Baiq Alya Rahma',
      gender: 'Perempuan',
      className: 'X A',
      waliKelas: 'Hj. Sri Wahyuni, S.Pd',
      status: 'Aktif',
      selfUpdateCompleted: false,
      selfUpdateAt: null,
      birthPlace: 'Mataram',
      birthDate: '2011-01-12',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '3',
      jumlahSaudara: '3',
      bahasa: 'Indonesia & Sasak',
      golDarah: 'B',
      tempatTinggal: 'Asrama / Ma\'had',
      jarakKm: '0.2',
      nik: '5271025201110004',
      noKk: '5271020905100021',
      address: 'Ma\'had Al-Munawwarah MAN 2 Lombok Timur, Selong',
      attendanceSummary: { hadir: 115, terlambat: 0, sakit: 1, izin: 0, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'Drs. Lalu Sulaiman', pendidikan: 'S1', pekerjaan: 'PNS', phone: '081803771234', address: 'Cakranegara, Mataram' },
        { type: 'Ibu', name: 'Baiq Hidayati', pendidikan: 'D3', pekerjaan: 'Bidan', phone: '081803771235', address: 'Cakranegara, Mataram' }
      ],
      education: { previousSchool: 'MTs Al-Aziziyah Kapek', sttbNumber: 'MTs.18.01/0451/2026', sttbDate: '15 Juni 2026', acceptDate: '13 Juli 2026' },
      physical: [{ sem: 'Sem 1 (X)', tb: '153 cm', bb: '45 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [
        { subject: 'Pendidikan Agama Islam', x1: 93, x2: null, xi1: null, xi2: null, xii1: null },
        { subject: 'Bahasa Arab', x1: 94, x2: null, xi1: null, xi2: null, xii1: null },
        { subject: 'Matematika Wajib', x1: 87, x2: null, xi1: null, xi2: null, xii1: null }
      ],
      ekskul: [{ name: 'Tahfidz Al-Qur\'an', predikat: 'Sangat Baik (A)', ket: 'Capaian Hafalan 6 Juz' }]
    },
    {
      id: 'st-004',
      nis: '241088',
      nisn: '0087765412',
      fullName: 'Lalu Muhammad Rizki',
      gender: 'Laki-laki',
      className: 'XII Agama 1',
      waliKelas: 'Ust. M. Yusuf, Lc',
      status: 'Aktif',
      selfUpdateCompleted: true,
      selfUpdateAt: '28 Nov 2026, 10:05',
      birthPlace: 'Labuhan Haji',
      birthDate: '2008-11-03',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '1',
      jumlahSaudara: '4',
      bahasa: 'Sasak & Indonesia',
      golDarah: 'AB',
      tempatTinggal: 'Bersama Orang Tua',
      jarakKm: '4.8',
      nik: '5203090311080005',
      noKk: '5203090202060099',
      address: 'Jl. Pantai Labuhan Haji KM 3, Lombok Timur',
      attendanceSummary: { hadir: 108, terlambat: 4, sakit: 2, izin: 1, alpa: 1 },
      parents: [
        { type: 'Ayah', name: 'Lalu Rahmatullah', pendidikan: 'SMA', pekerjaan: 'Nelayan / Wiraswasta', phone: '087864112233', address: 'Labuhan Haji' },
        { type: 'Ibu', name: 'Inaq Siti Aminah', pendidikan: 'SD', pekerjaan: 'Pedagang', phone: '087864112234', address: 'Labuhan Haji' }
      ],
      education: { previousSchool: 'MTs NW Korleko', sttbNumber: 'MTs.18.03/0392/2024', sttbDate: '12 Juni 2024', acceptDate: '15 Juli 2024' },
      physical: [{ sem: 'Sem 5 (XII)', tb: '169 cm', bb: '57 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [
        { subject: 'Fikih', x1: 92, x2: 93, xi1: 94, xi2: 95, xii1: 95 },
        { subject: 'Tafsir Ilmu Tafsir', x1: 90, x2: 91, xi1: 92, xi2: 93, xii1: 94 },
        { subject: 'Bahasa Arab Peminatan', x1: 91, x2: 92, xi1: 93, xi2: 94, xii1: 94 }
      ],
      ekskul: [{ name: 'Kaligrafi & Tilawah', predikat: 'Sangat Baik (A)', ket: 'Juara 1 MTQ Cabang Khath Pelajar' }]
    },
    {
      id: 'st-005',
      nis: '251042',
      nisn: '0093341820',
      fullName: 'Husnul Khatimah',
      gender: 'Perempuan',
      className: 'XI IPA 1',
      waliKelas: 'Ahmad Fauzi, M.Pd',
      status: 'Aktif',
      selfUpdateCompleted: false,
      selfUpdateAt: null,
      birthPlace: 'Sakra',
      birthDate: '2010-03-19',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '2',
      jumlahSaudara: '2',
      bahasa: 'Indonesia',
      golDarah: 'O',
      tempatTinggal: 'Bersama Orang Tua',
      jarakKm: '8.1',
      nik: '5203025903100001',
      noKk: '5203020101090042',
      address: 'Desa Sakra Barat, Kec. Sakra, Lombok Timur',
      attendanceSummary: { hadir: 114, terlambat: 1, sakit: 1, izin: 0, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'M. Adnan', pendidikan: 'S1', pekerjaan: 'Pegawai Swasta', phone: '082340112200', address: 'Sakra Barat' },
        { type: 'Ibu', name: 'Siti Aisyah', pendidikan: 'SMA', pekerjaan: 'Penjahit', phone: '082340112201', address: 'Sakra Barat' }
      ],
      education: { previousSchool: 'MTsN 2 Lombok Timur', sttbNumber: 'MTs.18.03/0210/2025', sttbDate: '11 Juni 2025', acceptDate: '14 Juli 2025' },
      physical: [{ sem: 'Sem 3 (XI)', tb: '158 cm', bb: '48 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [
        { subject: 'Biologi', x1: 89, x2: 91, xi1: 92, xi2: null, xii1: null },
        { subject: 'Kimia', x1: 87, x2: 88, xi1: 90, xi2: null, xii1: null }
      ],
      ekskul: [{ name: 'OSIS MAN 2 Lotim', predikat: 'Sangat Baik (A)', ket: 'Koordinator Sekbid Keagamaan' }]
    },
    {
      id: 'st-006',
      nis: '221011',
      nisn: '0069871234',
      fullName: 'Fathurrahman Aziz',
      gender: 'Laki-laki',
      className: 'XII IPS 1',
      waliKelas: 'Dra. Aminah Zuraida',
      status: 'Lulus',
      selfUpdateCompleted: true,
      selfUpdateAt: '15 Mei 2026, 09:45',
      birthPlace: 'Aikmel',
      birthDate: '2007-07-09',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '1',
      jumlahSaudara: '2',
      bahasa: 'Indonesia',
      golDarah: 'B',
      tempatTinggal: 'Alumni (UIN Mataram)',
      jarakKm: '12.0',
      nik: '5203080907070003',
      noKk: '5203080401050011',
      address: 'Jl. Pendidikan Aikmel, Lombok Timur',
      attendanceSummary: { hadir: 118, terlambat: 0, sakit: 0, izin: 2, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'H. Abdul Aziz', pendidikan: 'S1', pekerjaan: 'Dosen', phone: '081917556677', address: 'Aikmel' }
      ],
      education: { previousSchool: 'MTs NW Aikmel', sttbNumber: 'MTs.18.03/0110/2023', sttbDate: '12 Juni 2023', acceptDate: '17 Juli 2023' },
      physical: [{ sem: 'Sem 6 (XII)', tb: '173 cm', bb: '63 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [{ subject: 'Sosiologi', x1: 90, x2: 91, xi1: 92, xi2: 92, xii1: 93 }],
      ekskul: [{ name: 'Paskibra', predikat: 'Sangat Baik (A)', ket: 'Anggota Paskibraka Kab. Lombok Timur' }]
    },
    {
      id: 'st-007',
      nis: '261099',
      nisn: '0105512098',
      fullName: 'Nia Kurniawati',
      gender: 'Perempuan',
      className: 'X B',
      waliKelas: 'M. Hasyim Asy\'ari, M.Pd.I',
      status: 'Mutasi',
      selfUpdateCompleted: false,
      selfUpdateAt: null,
      birthPlace: 'Pringgabaya',
      birthDate: '2011-05-22',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '1',
      jumlahSaudara: '1',
      bahasa: 'Indonesia',
      golDarah: 'A',
      tempatTinggal: 'Pindah ke MAN 2 Mataram',
      jarakKm: '14.5',
      nik: '5203066205110002',
      noKk: '5203060808100077',
      address: 'Desa Pohgading, Pringgabaya, Lombok Timur',
      attendanceSummary: { hadir: 62, terlambat: 1, sakit: 2, izin: 5, alpa: 0 },
      parents: [{ type: 'Ayah', name: 'Hendra Kurniawan', pendidikan: 'D3', pekerjaan: 'TNI/Polri', phone: '081339990011', address: 'Pringgabaya (Mutasi Dinas Mataram)' }],
      education: { previousSchool: 'SMPN 2 Pringgabaya', sttbNumber: 'DN-23/D-SMP/1409', sttbDate: '14 Juni 2026', acceptDate: '13 Juli 2026' },
      physical: [{ sem: 'Sem 1 (X)', tb: '155 cm', bb: '46 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [{ subject: 'Bahasa Indonesia', x1: 86, x2: null, xi1: null, xi2: null, xii1: null }],
      ekskul: []
    },
    {
      id: 'st-008',
      nis: '241033',
      nisn: '0081122994',
      fullName: 'Muhammad Farhan Al-Fatih',
      gender: 'Laki-laki',
      className: 'XII IPA 1',
      waliKelas: 'Baiq Rahmi Hidayati, M.Pd',
      status: 'Aktif',
      selfUpdateCompleted: true,
      selfUpdateAt: '30 Nov 2026, 16:40',
      birthPlace: 'Selong',
      birthDate: '2009-02-17',
      agama: 'Islam',
      kewarganegaraan: 'Indonesia',
      anakKe: '1',
      jumlahSaudara: '3',
      bahasa: 'Indonesia',
      golDarah: 'O',
      tempatTinggal: 'Bersama Orang Tua',
      jarakKm: '2.0',
      nik: '5203071702090001',
      noKk: '5203070303080052',
      address: 'Jl. TGKH. M. Zainuddin Abdul Madjid No. 81, Selong',
      attendanceSummary: { hadir: 113, terlambat: 3, sakit: 0, izin: 0, alpa: 0 },
      parents: [
        { type: 'Ayah', name: 'Ir. Saifullah', pendidikan: 'S1', pekerjaan: 'Konsultan Teknik', phone: '081237788990', address: 'Selong' },
        { type: 'Ibu', name: 'Nurmala Dewi, S.E', pendidikan: 'S1', pekerjaan: 'Wirausaha', phone: '081237788991', address: 'Selong' }
      ],
      education: { previousSchool: 'MTsN 1 Lombok Timur', sttbNumber: 'MTs.18.03/0149/2024', sttbDate: '12 Juni 2024', acceptDate: '15 Juli 2024' },
      physical: [{ sem: 'Sem 5 (XII)', tb: '172 cm', bb: '60 kg', pendengaran: 'Baik', penglihatan: 'Normal', gigi: 'Sehat' }],
      grades: [
        { subject: 'Matematika Wajib', x1: 92, x2: 93, xi1: 94, xi2: 95, xii1: 96 },
        { subject: 'Fisika Peminatan', x1: 91, x2: 92, xi1: 93, xi2: 94, xii1: 95 }
      ],
      ekskul: [{ name: 'Olimpiade Sains (OSN/KSM)', predikat: 'Sangat Baik (A)', ket: 'Peraih Medali Perak KSM Fisika Prov. NTB' }]
    }
  ];

  var CLASSES_LIST = [
    { id: 'c1', name: 'X A', level: 'X', major: 'Kurikulum Merdeka', wali: 'Hj. Sri Wahyuni, S.Pd', count: 36, capacity: 36 },
    { id: 'c2', name: 'X B', level: 'X', major: 'Kurikulum Merdeka', wali: 'M. Hasyim Asy\'ari, M.Pd.I', count: 35, capacity: 36 },
    { id: 'c3', name: 'XI IPA 1', level: 'XI', major: 'MIPA', wali: 'Ahmad Fauzi, M.Pd', count: 34, capacity: 36 },
    { id: 'c4', name: 'XI IPS 2', level: 'XI', major: 'IPS', wali: 'Dra. Aminah Zuraida', count: 35, capacity: 36 },
    { id: 'c5', name: 'XII IPA 1', level: 'XII', major: 'MIPA', wali: 'Baiq Rahmi Hidayati, M.Pd', count: 33, capacity: 36 },
    { id: 'c6', name: 'XII Agama 1', level: 'XII', major: 'Keagamaan', wali: 'Ust. M. Yusuf, Lc', count: 32, capacity: 36 }
  ];

  var JURNAL_TODAY = [
    { id: 'j1', jamKe: '1 - 2', waktuMulai: '07:15', waktuSelesai: '08:45', className: 'X A', subjectName: 'Matematika Wajib', status: 'tersimpan', materi: 'Fungsi Eksponen dan Logaritma Lanjutan', metode: 'Diskusi & Latihan Terbimbing', siswaCount: 36, absen: { S: 1, I: 0, A: 0 } },
    { id: 'j2', jamKe: '3 - 4', waktuMulai: '09:00', waktuSelesai: '10:30', className: 'XI IPA 1', subjectName: 'Fisika Peminatan', status: 'sedang_berlangsung', materi: '', metode: '', siswaCount: 34 },
    { id: 'j3', jamKe: '5 - 6', waktuMulai: '10:45', waktuSelesai: '12:15', className: 'XII IPA 1', subjectName: 'Fisika Peminatan', status: 'bisa_diisi', materi: '', metode: '', siswaCount: 33 },
    { id: 'j4', jamKe: '7 - 8', waktuMulai: '13:00', waktuSelesai: '14:30', className: 'XI IPS 2', subjectName: 'Lintas Minat Fisika', status: 'belum_waktunya', materi: '', metode: '', siswaCount: 35 }
  ];

  var EOFFICE_KELUAR = [
    { id: 'eo-1', nomorUrut: 142, nomorLengkap: 'B-0142/Ma.18.07/PP.00.6/12/2026', perihal: 'Undangan Rapat Koordinasi Persiapan PAS Ganjil', tujuan: 'Komite & Orang Tua/Wali Kelas X–XII', tanggal: '02 Des 2026', petugas: 'H. Rusli Hadi, S.Pd', role: 'Kepala TU', hasFile: true },
    { id: 'eo-2', nomorUrut: 141, nomorLengkap: 'S-0141/Ma.18.07/KP.01.2/12/2026', perihal: 'Surat Tugas Pendamping Lomba KSM Tingkat Provinsi', tujuan: 'Kanwil Kemenag Prov. NTB', tanggal: '01 Des 2026', petugas: 'Baiq Rahmawati, S.Sos', role: 'Pegawai TU', hasFile: true },
    { id: 'eo-3', nomorUrut: 140, nomorLengkap: 'B-0140/Ma.18.07/OT.01.3/11/2026', perihal: 'Permohonan Narasumber Penguatan Profil Pelajar P5RA', tujuan: 'Balai Diklat Keagamaan Denpasar', tanggal: '29 Nov 2026', petugas: 'H. Rusli Hadi, S.Pd', role: 'Kepala TU', hasFile: false }
  ];

  var EOFFICE_MASUK = [
    { id: 'em-1', nomorAgenda: 'SM-089/2026', nomorSurat: 'B-2190/Kw.18.02/PP.00/11/2026', pengirim: 'Kanwil Kemenag NTB', perihal: 'Edaran Pelaksanaan PAS Berbasis CBT & Kurikulum Merdeka', tanggalTerima: '01 Des 2026', disposisi: 'Waka Kurikulum & Panitia Ujian', status: 'Sudah Disposisi' },
    { id: 'em-2', nomorAgenda: 'SM-088/2026', nomorSurat: '044/Dinkes-Lotim/XI/2026', pengirim: 'Dinas Kesehatan Kab. Lotim', perihal: 'Jadwal Pemeriksaan Kesehatan Berkala & Vaksinasi Remaja', tanggalTerima: '29 Nov 2026', disposisi: 'UKS & Pembina PMR', status: 'Menunggu' }
  ];

  var PPDB_LIST = [
    { id: 'pmb-1', noDaftar: 'PMB-2026-038', nama: 'Baiq Salma Azzahra', asalSekolah: 'MTsN 1 Lombok Timur', jalur: 'Prestasi', nilaiRata: '93.8', status: 'terverifikasi', tanggal: '02 Des 2026' },
    { id: 'pmb-2', noDaftar: 'PMB-2026-037', nama: 'Lalu Fikri Ramadhan', asalSekolah: 'SMPN 1 Selong', jalur: 'Reguler', nilaiRata: '88.4', status: 'menunggu', tanggal: '02 Des 2026' },
    { id: 'pmb-3', noDaftar: 'PMB-2026-036', nama: 'Rizqina Amalia', asalSekolah: 'MTs NW Pancor', jalur: 'Afirmasi / Tahfidz', nilaiRata: '91.2', status: 'diterima', tanggal: '01 Des 2026' },
    { id: 'pmb-4', noDaftar: 'PMB-2026-035', nama: 'Ahmad Maulana', asalSekolah: 'MTs Muallimin', jalur: 'Reguler', nilaiRata: '84.0', status: 'cadangan', tanggal: '30 Nov 2026' }
  ];

  var LAYANAN_CARDS = [
    { name: 'Surat Keterangan', desc: 'Keterangan Siswa Aktif, Berkelakuan Baik & beasiswa', slug: 'izin-pembuatan-surat-keterangan', pending: 2, color: 'blue' },
    { name: 'Legalisir Online', desc: 'Pengesahan Ijazah, Rapor, SKHUAM & dokumen resmi', slug: 'legalisir-online', pending: 1, color: 'emerald' },
    { name: 'Izin Siswa', desc: 'Permohonan izin tidak hadir karena sakit/keperluan keluarga', slug: 'izin-siswa', pending: 2, color: 'violet' },
    { name: 'Izin Penelitian', desc: 'Permohonan observasi & riset mahasiswa di madrasah', slug: 'izin-penelitian', pending: 0, color: 'amber' },
    { name: 'Izin Magang / PPL', desc: 'Penerimaan mahasiswa PKL/PPL kependidikan', slug: 'izin-magang', pending: 0, color: 'cyan' },
    { name: 'Survey Kepuasan (IKM)', desc: 'Evaluasi kualitas layanan publik SALAM MANDA', slug: 'survey-pelayanan', pending: 0, color: 'teal' }
  ];

  var ATTENDANCE_LOG_TODAY = [
    { time: '07:12:08', nis: '241001', fullName: 'Ahmad Zaki Pratama', className: 'XII IPA 1', status: 'Hadir', method: 'QR Kartu' },
    { time: '07:14:42', nis: '251042', fullName: 'Husnul Khatimah', className: 'XI IPA 1', status: 'Hadir', method: 'QR Kartu' },
    { time: '07:21:15', nis: '261015', fullName: 'Baiq Alya Rahma', className: 'X A', status: 'Hadir', method: 'Scan Wajah' },
    { time: '07:34:50', nis: '241088', fullName: 'Lalu Muhammad Rizki', className: 'XII Agama 1', status: 'Terlambat', method: 'QR Kartu' },
    { time: '07:38:04', nis: '241002', fullName: 'Siti Nurhaliza Putri', className: 'XI IPS 2', status: 'Terlambat', method: 'Input NIS' }
  ];

  function getFlatMenuItems() {
    var list = [];
    CATEGORIES.forEach(function (cat) {
      cat.items.forEach(function (it) {
        list.push({ categoryId: cat.id, categoryTitle: cat.title, key: it.key, label: it.label, icon: it.icon, desc: it.desc, subItems: it.subItems || null, badge: it.badge || null });
      });
    });
    return list;
  }

  function filterCategoriesForRole(roleId) {
    var allowed = ROLE_MENU_ACCESS[roleId];
    if (!allowed) return CATEGORIES;
    return CATEGORIES.map(function (cat) {
      return {
        id: cat.id,
        title: cat.title,
        items: cat.items.filter(function (it) { return allowed.indexOf(it.key) !== -1; })
      };
    }).filter(function (cat) { return cat.items.length > 0; });
  }

  global.MANDA_DATA = {
    ROLES: ROLES,
    CATEGORIES: CATEGORIES,
    ROLE_MENU_ACCESS: ROLE_MENU_ACCESS,
    ROLE_BOTTOM_BARS: ROLE_BOTTOM_BARS,
    SCHOOL_INFO: SCHOOL_INFO,
    KPI_SUMMARY: KPI_SUMMARY,
    CLASSROOM_MONITOR: CLASSROOM_MONITOR,
    WEEKLY_ATTENDANCE: WEEKLY_ATTENDANCE,
    RECENT_ACTIVITIES: RECENT_ACTIVITIES,
    UPCOMING_EVENTS: UPCOMING_EVENTS,
    STUDENTS: STUDENTS,
    CLASSES_LIST: CLASSES_LIST,
    JURNAL_TODAY: JURNAL_TODAY,
    EOFFICE_KELUAR: EOFFICE_KELUAR,
    EOFFICE_MASUK: EOFFICE_MASUK,
    PPDB_LIST: PPDB_LIST,
    LAYANAN_CARDS: LAYANAN_CARDS,
    ATTENDANCE_LOG_TODAY: ATTENDANCE_LOG_TODAY,
    getFlatMenuItems: getFlatMenuItems,
    filterCategoriesForRole: filterCategoriesForRole
  };
})(window);
