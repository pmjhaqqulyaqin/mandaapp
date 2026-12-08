(function (global) {
  'use strict';

  // Data Simulasi Fiktif untuk Prototipe Modul Kesiswaan & BK MandaApp (NO Production PII)
  const SEED_DATA = {
    meta: {
      madrasah: 'MAN 2 Lombok Timur',
      tahunAjaran: '2026/2027 • Semester Ganjil',
      tanggalHariIni: '2026-12-08',
      hariLabel: 'Selasa, 8 Desember 2026',
    },
    roles: [
      { id: 'wakamad_kesiswaan', label: 'Wakamad Kesiswaan', userName: 'Ahmad Fauzi, M.Pd', empId: 'emp-1', defaultScreen: 'dashboard_kesiswaan' },
      { id: 'wali_kelas', label: 'Wali Kelas (X IPA 1)', userName: 'Burhanuddin, S.Pd', empId: 'emp-2', classId: 'cls-xipa1', defaultScreen: 'dashboard_wali' },
      { id: 'guru_piket', label: 'Guru Piket (Hari Ini)', userName: 'Hendra Wijaya, S.Pd', empId: 'emp-3', defaultScreen: 'dashboard_piket' },
      { id: 'guru_mapel', label: 'Guru Mapel', userName: 'Laila Hidayati, S.Kom', empId: 'emp-5', defaultScreen: 'riwayat_absensi' },
      { id: 'guru_bk', label: 'Guru BK / Konselor', userName: 'Siti Aminah, S.Pd (Konselor)', empId: 'emp-4', defaultScreen: 'dashboard_bk' },
      { id: 'petugas_kesiswaan', label: 'Petugas Kesiswaan', userName: 'Zainal Abidin, S.Adm', empId: 'emp-6', defaultScreen: 'dashboard_kesiswaan' },
      { id: 'petugas_psikotes', label: 'Petugas Psikotes', userName: 'Siti Aminah, S.Pd', empId: 'emp-4', defaultScreen: 'psikotes_minat' },
      { id: 'petugas_pt', label: 'Petugas Penerimaan PT', userName: 'Dra. Rina Kartika', empId: 'emp-7', defaultScreen: 'penerimaan_pt' },
      { id: 'kepala_madrasah', label: 'Kepala Madrasah', userName: 'Drs. H. Mahrup, M.Pd.I', empId: 'emp-0', defaultScreen: 'dashboard_kesiswaan' },
      { id: 'admin', label: 'Admin Sistem', userName: 'Operator MandaApp', empId: 'emp-admin', defaultScreen: 'dashboard_kesiswaan' },
      { id: 'orang_tua', label: 'Orang Tua / Wali Siswa', userName: 'H. Syamsuddin (Wali Rafi & Hana)', empId: null, parentStudentIds: ['stu-2', 'stu-4'], defaultScreen: 'dashboard_wali' },
    ],
    teachers: [
      { id: 'emp-1', name: 'Ahmad Fauzi, M.Pd', roleLabel: 'Wakamad Kesiswaan', teachingDays: [1, 3, 5], kbmSlots: 'Senin 1-2, Rabu 3-4' },
      { id: 'emp-2', name: 'Burhanuddin, S.Pd', roleLabel: 'Wali Kelas X IPA 1', teachingDays: [1, 2, 4], kbmSlots: 'Selasa 1-4 (Matematika)' },
      { id: 'emp-3', name: 'Hendra Wijaya, S.Pd', roleLabel: 'Guru Piket & Penjas', teachingDays: [1, 3, 5], kbmSlots: 'Senin 5-6 (Bebas Piket Selasa)' },
      { id: 'emp-4', name: 'Siti Aminah, S.Pd', roleLabel: 'Guru BK (X IPA 1, XI IPA 1)', teachingDays: [], kbmSlots: 'Layanan Klasikal Fleksibel' },
      { id: 'emp-5', name: 'Laila Hidayati, S.Kom', roleLabel: 'Guru Mapel Informatika', teachingDays: [2, 4, 6], kbmSlots: 'Selasa 5-6, Kamis 1-4' },
      { id: 'emp-7', name: 'Dra. Rina Kartika', roleLabel: 'Koord. Bimbingan PT', teachingDays: [1, 2, 5], kbmSlots: 'Selasa 1-2' },
    ],
    classes: [
      { id: 'cls-xipa1', name: 'X IPA 1', tingkat: 'X', waliId: 'emp-2', waliName: 'Burhanuddin, S.Pd', bkId: 'emp-4', bkName: 'Siti Aminah, S.Pd', totalSiswa: 32 },
      { id: 'cls-xips2', name: 'X IPS 2', tingkat: 'X', waliId: 'emp-5', waliName: 'Laila Hidayati, S.Kom', bkId: 'emp-4', bkName: 'Siti Aminah, S.Pd', totalSiswa: 30 },
      { id: 'cls-xiipa1', name: 'XI IPA 1', tingkat: 'XI', waliId: 'emp-3', waliName: 'Hendra Wijaya, S.Pd', bkId: 'emp-4', bkName: 'Siti Aminah, S.Pd', totalSiswa: 31 },
      { id: 'cls-xiiipa1', name: 'XII IPA 1', tingkat: 'XII', waliId: 'emp-7', waliName: 'Dra. Rina Kartika', bkId: 'emp-4', bkName: 'Siti Aminah, S.Pd', totalSiswa: 33 },
      { id: 'cls-xiiips1', name: 'XII IPS 1', tingkat: 'XII', waliId: 'emp-1', waliName: 'Ahmad Fauzi, M.Pd', bkId: 'emp-4', bkName: 'Siti Aminah, S.Pd', totalSiswa: 29 },
    ],
    students: [
      {
        id: 'stu-1', nis: '260011', nisn: '0098112201', fullName: 'Nadia Kusuma Putri', gender: 'P',
        classId: 'cls-xipa1', className: 'X IPA 1', parentName: 'Ibu Rohana', parentWa: '081907001122',
        statusHariIni: 'Hadir', jamMasuk: '06:52', lateCount30d: 0, alphaCount30d: 0,
      },
      {
        id: 'stu-2', nis: '260024', nisn: '0098112202', fullName: 'Rafi Pratama Putra', gender: 'L',
        classId: 'cls-xipa1', className: 'X IPA 1', parentName: 'H. Syamsuddin', parentWa: '081907001199',
        statusHariIni: 'Sakit', jamMasuk: '-', lateCount30d: 4, alphaCount30d: 2,
      },
      {
        id: 'stu-3', nis: '260037', nisn: '0098112203', fullName: 'Bima Santoso', gender: 'L',
        classId: 'cls-xipa1', className: 'X IPA 1', parentName: 'Bpk. Darmawan', parentWa: '081807551100',
        statusHariIni: 'Terlambat', jamMasuk: '07:42', lateCount30d: 5, alphaCount30d: 1,
      },
      {
        id: 'stu-4', nis: '240018', nisn: '0077223304', fullName: 'Hana Salsabila', gender: 'P',
        classId: 'cls-xiiipa1', className: 'XII IPA 1', parentName: 'H. Syamsuddin', parentWa: '081907001199',
        statusHariIni: 'Hadir', jamMasuk: '06:48', lateCount30d: 0, alphaCount30d: 0,
      },
      {
        id: 'stu-5', nis: '250089', nisn: '0088334405', fullName: 'Zaki Maulana', gender: 'L',
        classId: 'cls-xiipa1', className: 'XI IPA 1', parentName: 'Ibu Fitriani', parentWa: '085239112233',
        statusHariIni: 'Izin', jamMasuk: '06:55', lateCount30d: 2, alphaCount30d: 1,
      },
      {
        id: 'stu-6', nis: '240052', nisn: '0077223306', fullName: 'Dimas Nugroho', gender: 'L',
        classId: 'cls-xiiipa1', className: 'XII IPA 1', parentName: 'Bpk. Hasan Basri', parentWa: '087865441122',
        statusHariIni: 'Hadir', jamMasuk: '07:05', lateCount30d: 1, alphaCount30d: 0,
      },
      {
        id: 'stu-7', nis: '240104', nisn: '0077223307', fullName: 'Aulia Rahmawati', gender: 'P',
        classId: 'cls-xiiips1', className: 'XII IPS 1', parentName: 'Ibu Halimah', parentWa: '081917882211',
        statusHariIni: 'Hadir', jamMasuk: '06:50', lateCount30d: 0, alphaCount30d: 0,
      },
      {
        id: 'stu-8', nis: '260095', nisn: '0098112208', fullName: 'Bagas Kurniawan', gender: 'L',
        classId: 'cls-xips2', className: 'X IPS 2', parentName: 'Bpk. Supardi', parentWa: '081236990011',
        statusHariIni: 'Alpa', jamMasuk: '-', lateCount30d: 3, alphaCount30d: 3,
      },
    ],
    // Riwayat Absensi Asli (Immutable) + Lapisan Koreksi Wali Kelas
    attendanceLogs: [
      {
        id: 'att-1', studentId: 'stu-2', tanggal: '2026-12-08',
        scanGerbangStatus: 'Belum Scan', jurnalMapelAsli: 'Matematika (Jam 1-2): Alpa (Burhanuddin, S.Pd)',
        statusAsli: 'Alpa', statusFinal: 'Sakit', sumberFinal: 'koreksi_wali',
        koreksiOleh: 'Burhanuddin, S.Pd', waktuKoreksi: '08 Des 2026 • 08:15 WITA',
        alasanKoreksi: 'Orang tua mengirim surat keterangan dokter klinik via WA pukul 08:05',
      },
      {
        id: 'att-2', studentId: 'stu-3', tanggal: '2026-12-08',
        scanGerbangStatus: 'Scan QR Gerbang: 07:42 (Terlambat)', jurnalMapelAsli: 'Matematika (Jam 1-2): Hadir (Masuk jam 07:50 setelah lapor piket)',
        statusAsli: 'Terlambat', statusFinal: 'Terlambat', sumberFinal: 'scan_gerbang',
        koreksiOleh: null, waktuKoreksi: null, alasanKoreksi: null,
      },
      {
        id: 'att-3', studentId: 'stu-5', tanggal: '2026-12-08',
        scanGerbangStatus: 'Scan QR Gerbang: 06:55 (Hadir)', jurnalMapelAsli: 'Biologi (Jam 3-4): Izin Resmi',
        statusAsli: 'Hadir', statusFinal: 'Izin', sumberFinal: 'perizinan_resmi',
        koreksiOleh: 'Hendra Wijaya, S.Pd (Piket)', waktuKoreksi: '08 Des 2026 • 09:45 WITA',
        alasanKoreksi: 'Izin keluar lingkungan madrasah untuk lomba KSM kabupaten',
      },
      {
        id: 'att-4', studentId: 'stu-8', tanggal: '2026-12-08',
        scanGerbangStatus: 'Belum Scan', jurnalMapelAsli: 'Sejarah (Jam 1-2): Alpa (Laila Hidayati, S.Kom)',
        statusAsli: 'Alpa', statusFinal: 'Alpa', sumberFinal: 'jurnal_mapel',
        koreksiOleh: null, waktuKoreksi: null, alasanKoreksi: null,
      },
      {
        id: 'att-5', studentId: 'stu-1', tanggal: '2026-12-08',
        scanGerbangStatus: 'Scan QR Gerbang: 06:52 (Hadir)', jurnalMapelAsli: 'Matematika (Jam 1-2): Hadir',
        statusAsli: 'Hadir', statusFinal: 'Hadir', sumberFinal: 'scan_gerbang',
        koreksiOleh: null, waktuKoreksi: null, alasanKoreksi: null,
      },
      {
        id: 'att-6', studentId: 'stu-4', tanggal: '2026-12-08',
        scanGerbangStatus: 'Scan QR Gerbang: 06:48 (Hadir)', jurnalMapelAsli: 'Fisika (Jam 1-2): Hadir',
        statusAsli: 'Hadir', statusFinal: 'Hadir', sumberFinal: 'scan_gerbang',
        koreksiOleh: null, waktuKoreksi: null, alasanKoreksi: null,
      },
    ],
    piketSchedule: [
      { id: 'pkt-1', hariKe: 1, hariNama: 'Senin', shift: 'Pagi (06:30–09:30)', employeeId: 'emp-1', pos: 'Gerbang Utama', statusSyncLkh: 'Tersinkron LKH' },
      { id: 'pkt-2', hariKe: 1, hariNama: 'Senin', shift: 'Siang (09:30–14:30)', employeeId: 'emp-5', pos: 'Pos Kesiswaan', statusSyncLkh: 'Tersinkron LKH' },
      { id: 'pkt-3', hariKe: 2, hariNama: 'Selasa', shift: 'Pagi (06:30–09:30)', employeeId: 'emp-3', pos: 'Gerbang Utama & Keterlambatan', statusSyncLkh: 'Aktif Hari Ini' },
      { id: 'pkt-4', hariKe: 2, hariNama: 'Selasa', shift: 'Siang (09:30–14:30)', employeeId: 'emp-4', pos: 'Ruang Piket / UKS', statusSyncLkh: 'Aktif Hari Ini' },
      { id: 'pkt-5', hariKe: 3, hariNama: 'Rabu', shift: 'Pagi (06:30–09:30)', employeeId: 'emp-2', pos: 'Gerbang Utama', statusSyncLkh: 'Terjadwal' },
      { id: 'pkt-6', hariKe: 4, hariNama: 'Kamis', shift: 'Pagi (06:30–09:30)', employeeId: 'emp-3', pos: 'Gerbang Utama', statusSyncLkh: 'Terjadwal' },
    ],
    piketLogs: [
      { id: 'plog-1', tanggal: '2026-12-08', petugas: 'Hendra Wijaya, S.Pd', shift: 'Pagi', catatan: 'Gerbang ditutup 07:15; 3 siswa terlambat dicatat & diberi pembinaan ringan.', status: 'Aktif Bertugas' },
    ],
    permissions: [
      {
        id: 'izn-1', studentId: 'stu-5', tanggal: '2026-12-08', jenis: 'keluar_madrasah', jenisLabel: 'Keluar Lingkungan Madrasah',
        alasan: 'Mengikuti pembinaan kontingen KSM Biologi di Kemenag Kab. Lotim',
        jamKeluar: '09:45', estimasiKembali: '13:00', jamKembaliAktual: null,
        status: 'sedang_keluar', penyetuju: 'Hendra Wijaya, S.Pd (Piket)', lampiran: 'Surat Tugas No. 412',
      },
      {
        id: 'izn-2', studentId: 'stu-3', tanggal: '2026-12-08', jenis: 'tinggalkan_jam_pelajaran', jenisLabel: 'Tinggalkan Jam Pelajaran',
        alasan: 'Menghadap Pembina UKS / pemeriksaan tekanan darah ringan (Jam ke-4)',
        jamKeluar: '10:15', estimasiKembali: '10:45', jamKembaliAktual: null,
        status: 'terlambat_kembali', penyetuju: 'Hendra Wijaya, S.Pd (Piket)', lampiran: '-',
      },
      {
        id: 'izn-3', studentId: 'stu-2', tanggal: '2026-12-08', jenis: 'tidak_masuk', jenisLabel: 'Tidak Masuk Madrasah',
        alasan: 'Sakit demam, istirahat di rumah (Surat Keterangan Klinik Selong)',
        jamKeluar: '-', estimasiKembali: '-', jamKembaliAktual: '-',
        status: 'disetujui', penyetuju: 'Burhanuddin, S.Pd (Wali Kelas)', lampiran: 'Surat_Dokter_Rafi.jpg',
      },
    ],
    violationDict: [
      { id: 'vd-1', kode: 'KDS-01', kategori: 'Kedisiplinan Waktu', nama: 'Terlambat hadir > 15 menit tanpa alasan sah', tingkat: 'ringan', poin: 5, pedoman: 'Pembinaan guru piket & catat alasan' },
      { id: 'vd-2', kode: 'KDS-02', kategori: 'Kerapian & Seragam', nama: 'Atribut seragam/dasi/badge tidak lengkap', tingkat: 'ringan', poin: 5, pedoman: 'Teguran persuasif & melengkapi di hari berikutnya' },
      { id: 'vd-3', kode: 'KDS-03', kategori: 'Ketertiban KBM', nama: 'Menggunakan gawai di luar instruksi KBM', tingkat: 'sedang', poin: 15, pedoman: 'Titip sementara di wali kelas + edukasi ortu' },
      { id: 'vd-4', kode: 'KDS-04', kategori: 'Kehadiran', nama: 'Meninggalkan lingkungan madrasah tanpa surat izin (Bolos)', tingkat: 'berat', poin: 25, pedoman: 'Pemanggilan ortu / rujukan konseling BK' },
      { id: 'vd-5', kode: 'KDS-05', kategori: 'Etika & Perilaku', nama: 'Perundungan verbal/sosial terhadap sesama siswa', tingkat: 'berat', poin: 40, pedoman: 'Pendampingan wajib BK + mediasi + evaluasi SP' },
    ],
    violations: [
      { id: 'v-1', studentId: 'stu-3', dictId: 'vd-1', namaPelanggaran: 'Terlambat hadir > 15 menit tanpa alasan sah', tingkat: 'ringan', poin: 5, tanggal: '2026-12-08', pelapor: 'Hendra Wijaya, S.Pd', lokasi: 'Gerbang Utama', tindakLanjut: 'Pembinaan ketepatan waktu oleh piket', status: 'pembinaan_wali' },
      { id: 'v-2', studentId: 'stu-3', dictId: 'vd-3', namaPelanggaran: 'Menggunakan gawai di luar instruksi KBM', tingkat: 'sedang', poin: 15, tanggal: '2026-12-01', pelapor: 'Laila Hidayati, S.Kom', lokasi: 'Lab Komputer 1', tindakLanjut: 'Surat pemberitahuan wali kelas', status: 'pembinaan_wali' },
      { id: 'v-3', studentId: 'stu-2', dictId: 'vd-4', namaPelanggaran: 'Meninggalkan lingkungan madrasah tanpa surat izin (Bolos)', tingkat: 'berat', poin: 25, tanggal: '2026-11-28', pelapor: 'Ahmad Fauzi, M.Pd', lokasi: 'Area Parkir Timur', tindakLanjut: 'Dirujuk ke Guru BK + SP 1 diproses', status: 'dirujuk_bk' },
      { id: 'v-4', studentId: 'stu-8', dictId: 'vd-1', namaPelanggaran: 'Terlambat hadir > 15 menit tanpa alasan sah', tingkat: 'ringan', poin: 5, tanggal: '2026-12-04', pelapor: 'Hendra Wijaya, S.Pd', lokasi: 'Gerbang Utama', tindakLanjut: 'Peringatan lisan', status: 'dicatat' },
      { id: 'v-5', studentId: 'stu-8', dictId: 'vd-4', namaPelanggaran: 'Meninggalkan lingkungan madrasah tanpa surat izin (Bolos)', tingkat: 'berat', poin: 25, tanggal: '2026-12-06', pelapor: 'Ahmad Fauzi, M.Pd', lokasi: 'Gerbang Belakang', tindakLanjut: 'Rujuk BK & Panggil Wali Murid', status: 'dirujuk_bk' },
    ],
    spList: [
      {
        id: 'sp-1', studentId: 'stu-2', jenis: 'SP1', nomorSurat: 'B-428/Ma.18.04.02/PP.00.6/12/2026',
        tanggalTerbit: '2026-12-02', tanggalPanggil: '2026-12-10 • 09:00 WITA', lokasi: 'Ruang Wakamad Kesiswaan',
        alasan: 'Akumulasi poin pelanggaran (25 poin) & keterlambatan berulang 4x dalam 30 hari',
        status: 'terbit', penandatangan: 'Ahmad Fauzi, M.Pd (Wakamad Kesiswaan)',
        ortuResponStatus: 'belum_respon', ortuResponCatatan: '',
      },
      {
        id: 'sp-2', studentId: 'stu-8', jenis: 'Pemanggilan_Ortu', nomorSurat: 'B-435/Ma.18.04.02/PP.00.6/12/2026',
        tanggalTerbit: '2026-12-07', tanggalPanggil: '2026-12-11 • 10:00 WITA', lokasi: 'Ruang Bimbingan Konseling',
        alasan: 'Ketidakhadiran Alpa 3x beruntun & pelanggaran jam keluar sekolah',
        status: 'menunggu_ttd', penandatangan: 'Drs. H. Mahrup, M.Pd.I (Kepala Madrasah)',
        ortuResponStatus: 'belum_respon', ortuResponCatatan: '',
      },
    ],
    bkTopics: [
      { id: 'top-1', bidang: 'Pribadi & Disiplin', judul: 'Manajemen Waktu & Kebiasaan Tidur Remaja', kelas: 'Semua Kelas X', materi: 'Strategi bangun pagi & disiplin sekolah' },
      { id: 'top-2', bidang: 'Belajar', judul: 'Menemukan Gaya Belajar Efektif', kelas: 'X IPA 1, X IPS 2', materi: 'Pemetaan Visual-Auditori-Kinestetik' },
      { id: 'top-3', bidang: 'Karir & Studi Lanjut', judul: 'Strategi Memilih Jurusan PTN/PTKIN Berbasis Minat RIASEC', kelas: 'XII IPA 1, XII IPS 1', materi: 'Kesesuaian bakat dan daya tampung SNBP/SNBT' },
    ],
    bkCases: [
      {
        id: 'bk-1', studentId: 'stu-2', topicId: 'top-1', konselorName: 'Siti Aminah, S.Pd',
        sumberRujukan: 'Wali Kelas X IPA 1', tanggalMasuk: '2026-11-29', prioritas: 'tinggi',
        status: 'dalam_konseling', kerahasiaan: 'Sangat Rahasia',
        judulUmum: 'Pendampingan Kebiasaan Kehadiran & Motivasi Belajar',
        statusKoordinasiPublik: 'Aktif dalam pendampingan BK rutin (Jadwal evaluasi: 12 Des 2026). Orang tua kooperatif.',
        sesiList: [
          {
            id: 'sesi-101', tanggal: '2026-12-01 • 10:00', metode: 'Tatap Muka Individual',
            catatanPrivat: '[KONFIDENSIAL KONSELOR] Siswa mengalami kelelahan kronis karena membantu usaha bengkel keluarga hingga pukul 23.30 WITA dan merasa cemas tertinggal materi Matematika. Perlu penyesuaian jadwal belajar sore dan diskusi empatik dengan ayah siswa tanpa menghukum.',
            rencanaTindakLanjutUmum: 'Jadwalkan Home Visit komunikatif bersama wali kelas & atur jam konsultasi PR.',
          },
          {
            id: 'sesi-102', tanggal: '2026-12-05 • 11:00', metode: 'Tatap Muka Individual',
            catatanPrivat: '[KONFIDENSIAL KONSELOR] Rafi sudah mulai mengurangi durasi lembur malam dan berkomitmen hadir tepat waktu mulai Senin. Kepercayaan diri mulai pulih.',
            rencanaTindakLanjutUmum: 'Pemantauan 2 minggu kehadiran pagi dan kemajuan tugas kelas.',
          },
        ],
      },
      {
        id: 'bk-2', studentId: 'stu-8', topicId: 'top-1', konselorName: 'Siti Aminah, S.Pd',
        sumberRujukan: 'Wakamad Kesiswaan', tanggalMasuk: '2026-12-06', prioritas: 'tinggi',
        status: 'terbuka', kerahasiaan: 'Rahasia',
        judulUmum: 'Klarifikasi Ketidakhadiran & Penyesuaian Sosial Kelas X',
        statusKoordinasiPublik: 'Tahap asesmen awal & koordinasi penjadwalan panggilan orang tua.',
        sesiList: [
          {
            id: 'sesi-103', tanggal: '2026-12-07 • 09:30', metode: 'Asesmen Awal',
            catatanPrivat: '[KONFIDENSIAL KONSELOR] Siswa merasa kesulitan beradaptasi dengan teman sebangku baru setelah pindah rombel awal semester. Menghindari jam pagi karena takut ditegur.',
            rencanaTindakLanjutUmum: 'Pertemuan empatik orang tua & penataan kelompok belajar kelas X IPS 2.',
          },
        ],
      },
    ],
    homeVisits: [
      {
        id: 'hv-1', caseId: 'bk-1', studentId: 'stu-2', tanggal: '2026-12-04',
        tim: 'Siti Aminah, S.Pd (BK) & Burhanuddin, S.Pd (Wali Kelas)', pihakDitemui: 'H. Syamsuddin (Ayah Siswa)',
        alamat: 'Kel. Pancor, Kec. Selong (Disamarkan)',
        rekomendasiUmum: 'Keluarga sepakat membatasi jadwal jaga toko siswa maksimal jam 20.30 agar istirahat cukup.',
        laporanPrivat: '[KONFIDENSIAL] Ditemukan kondisi ekonomi keluarga pasca banjir musiman yang sempat memaksa anak menggantikan shift orang tua. Pendekatan suportif berjalan baik; hindari label indisipliner berat di kelas.',
        lampiranTerproteksi: 'HV_Doc_Protected_01.enc',
      },
    ],
    psikotes: [
      {
        id: 'psi-1', studentId: 'stu-1', tanggalTes: '2026-10-14', lembaga: 'LPT Psikologi Mataram',
        iqSkor: 122, iqKategori: 'Superior', gayaBelajar: 'Visual-Auditori',
        bakat: 'Analisis Kuantitatif & Riset', riasec: 'I-R-C (Investigative)', mbti: 'INTJ',
        rekomendasiJurusan: 'Teknik Informatika / Kedokteran / Statistika',
        catatanKonselor: 'Sangat baik dalam tugas terstruktur dan pemecahan masalah kompleks.',
      },
      {
        id: 'psi-2', studentId: 'stu-2', tanggalTes: '2026-10-14', lembaga: 'LPT Psikologi Mataram',
        iqSkor: 108, iqKategori: 'Rata-rata Atas', gayaBelajar: 'Kinestetik',
        bakat: 'Mekanik Praktis & Desain Teknis', riasec: 'R-E-I (Realistic)', mbti: 'ISTP',
        rekomendasiJurusan: 'Teknik Mesin / Otomotif / Desain Produk',
        catatanKonselor: 'Lebih cepat memahami materi melalui praktik langsung & simulasi dibanding ceramah panjang.',
      },
      {
        id: 'psi-3', studentId: 'stu-4', tanggalTes: '2026-10-15', lembaga: 'LPT Psikologi Mataram',
        iqSkor: 118, iqKategori: 'Cerdas (High Average)', gayaBelajar: 'Auditori-Verbal',
        bakat: 'Komunikasi, Biologi Kesehatan', riasec: 'S-I-A (Social-Investigative)', mbti: 'ENFJ',
        rekomendasiJurusan: 'Farmasi / Kesehatan Masyarakat / Psikologi',
        catatanKonselor: 'Memiliki empati sosial tinggi & konsistensi belajar sangat baik untuk jalur SNBP.',
      },
      {
        id: 'psi-4', studentId: 'stu-7', tanggalTes: '2026-10-15', lembaga: 'LPT Psikologi Mataram',
        iqSkor: 115, iqKategori: 'Cerdas (High Average)', gayaBelajar: 'Visual',
        bakat: 'Ekonomi, Hukum & Public Speaking', riasec: 'E-S-C (Enterprising)', mbti: 'ENTJ',
        rekomendasiJurusan: 'Ilmu Hukum / Ekonomi Syariah / Hubungan Internasional',
        catatanKonselor: 'Cocok diarahkan pada kepemimpinan organisasi & seleksi masuk jalur prestasi.',
      },
    ],
    ptAcceptances: [
      {
        id: 'pt-1', studentId: 'stu-4', jalur: 'SNBP', namaKampus: 'Universitas Mataram (UNRAM)', jenisKampus: 'PTN',
        prodi: 'Farmasi (S1)', status: 'registrasi_ulang', isFinal: true, beasiswa: 'Reguler / Non-KIP', tahun: '2026',
      },
      {
        id: 'pt-2', studentId: 'stu-4', jalur: 'SPAN-PTKIN', namaKampus: 'UIN Mataram', jenisKampus: 'PTKIN',
        prodi: 'Tadris Kimia (S1)', status: 'lulus', isFinal: false, beasiswa: 'Tawaran Alternatif', tahun: '2026',
      },
      {
        id: 'pt-3', studentId: 'stu-6', jalur: 'SNBT', namaKampus: 'Institut Teknologi Sepuluh Nopember (ITS)', jenisKampus: 'PTN',
        prodi: 'Teknik Sipil (S1)', status: 'diterima', isFinal: true, beasiswa: 'KIP-Kuliah', tahun: '2026',
      },
      {
        id: 'pt-4', studentId: 'stu-7', jalur: 'SPAN-PTKIN', namaKampus: 'UIN Sunan Kalijaga Yogyakarta', jenisKampus: 'PTKIN',
        prodi: 'Ilmu Hukum (S1)', status: 'registrasi_ulang', isFinal: true, beasiswa: 'Beasiswa Prestasi Madrasah', tahun: '2026',
      },
      {
        id: 'pt-5', studentId: 'stu-7', jalur: 'Mandiri PTS', namaKampus: 'Universitas Muhammadiyah Yogyakarta', jenisKampus: 'PTS',
        prodi: 'Hubungan Internasional', status: 'lulus', isFinal: false, beasiswa: 'Potongan SPP 50%', tahun: '2026',
      },
    ],
    auditSensitifLog: [
      { id: 'aud-1', waktu: '08 Des 2026 • 08:15', user: 'Burhanuddin, S.Pd', role: 'Wali Kelas', modul: 'Koreksi Absensi', aksi: 'Koreksi Final -> Sakit (Rafi Pratama)' },
      { id: 'aud-2', waktu: '08 Des 2026 • 09:30', user: 'Siti Aminah, S.Pd', role: 'Guru BK', modul: 'BK Konseling Rahasia', aksi: 'Baca Sesi Konseling (Bagas Kurniawan)' },
    ],
  };

  global.KBK_SEED = SEED_DATA;
})(window);
