/**
 * Komite MandaApp - Simulasi Data Terstruktur (TAHAP 5)
 * Mengikuti struktur relasi skema PostgreSQL MandaApp eksisting:
 * academic_years, employees, classes (homeroom_teacher_id),
 * student_profiles, parent_links, user, plus 11 tabel domain komite_*.
 * TIDAK terhubung ke database produksi.
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'mandaapp_komite_proto_state_v1';

  const ROLES = [
    { id: 'bendahara_komite', label: 'Bendahara Komite', shortLabel: 'Bendahara', userId: 'usr-bendahara', employeeId: 'emp-bendahara', badge: 'Akses Penuh Keuangan', color: '#059669' },
    { id: 'kasir_komite', label: 'Kasir / Penerima', shortLabel: 'Kasir', userId: 'usr-kasir', employeeId: 'emp-kasir', badge: 'Kasir & Kuitansi', color: '#0284C7' },
    { id: 'wali_kelas', label: 'Wali Kelas (XII IPA 1)', shortLabel: 'Wali Kelas', userId: 'usr-wali-1', employeeId: 'emp-wali-1', badge: 'Terbatas Kelas XI/XII', color: '#D97706' },
    { id: 'orang_tua', label: 'Orang Tua (Portal Ortu)', shortLabel: 'Portal Ortu', userId: 'usr-ortu-1', employeeId: null, badge: 'Anak Tertaut', color: '#7C3AED' },
    { id: 'kepala_madrasah', label: 'Kepala Madrasah', shortLabel: 'Pimpinan', userId: 'usr-kamad', employeeId: 'emp-kamad', badge: 'Monitoring Read-Only', color: '#475569' },
    { id: 'admin', label: 'Admin Sistem', shortLabel: 'Admin', userId: 'usr-admin', employeeId: null, badge: 'Konfigurasi & Audit', color: '#334155' }
  ];

  const SNP_CATEGORIES = [
    { kode: 'SNP-1', nama: 'Standar Isi (Pengembangan Kurikulum)', color: '#059669' },
    { kode: 'SNP-2', nama: 'Standar Proses (Kegiatan KBM & Ekstra)', color: '#0284C7' },
    { kode: 'SNP-3', nama: 'Standar Kompetensi Lulusan (Lomba & Ujian)', color: '#7C3AED' },
    { kode: 'SNP-4', nama: 'Standar PTK (Pembinaan & Honorarium)', color: '#D97706' },
    { kode: 'SNP-5', nama: 'Standar Sarana & Prasarana', color: '#DC2626' },
    { kode: 'SNP-6', nama: 'Standar Pengelolaan (Operasional Komite)', color: '#0F766E' },
    { kode: 'SNP-7', nama: 'Standar Pembiayaan (Bantuan Siswa)', color: '#2563EB' },
    { kode: 'SNP-8', nama: 'Standar Penilaian (Evaluasi & Rapor)', color: '#9333EA' }
  ];

  function createSeedState() {
    return {
      meta: {
        madrasah: 'MAN 2 Lombok Timur',
        activeAcademicYearId: 'ay-2026',
        activeAcademicYearLabel: '2026/2027',
        activeSemester: 'Ganjil',
        saldoAwal: 18500000,
        lastSeqTx: 14,
        lastSeqKwt: 14,
        lastSeqSetor: 3,
        lastSeqJurnal: 16
      },

      academicYears: [
        { id: 'ay-2025', tahunAjaran: '2025/2026', kodeTahun: '25', isActive: false },
        { id: 'ay-2026', tahunAjaran: '2026/2027', kodeTahun: '26', isActive: true }
      ],

      employees: [
        { id: 'emp-bendahara', userId: 'usr-bendahara', name: 'Hj. Baiq Rahmawati, S.Pd.', nip: '197804122005012004', position: 'Bendahara Komite', phone: '081907711220' },
        { id: 'emp-kasir', userId: 'usr-kasir', name: 'M. Zaki Pratama, S.E.', nip: '199208152019031008', position: 'Petugas Kasir Komite', phone: '087865441100' },
        { id: 'emp-wali-1', userId: 'usr-wali-1', name: 'Ahmad Fauzan, M.Pd.', nip: '198605212011011006', position: 'Guru / Wali Kelas XII IPA 1', phone: '081803344551' },
        { id: 'emp-wali-2', userId: 'usr-wali-2', name: 'Siti Nurhaliza, S.Ag.', nip: '198911032014022002', position: 'Guru / Wali Kelas XI IPS 2', phone: '085239001122' },
        { id: 'emp-wali-3', userId: 'usr-wali-3', name: 'L. Hendra Wijaya, S.Pd.', nip: '199002192018011003', position: 'Guru / Wali Kelas X A', phone: '087765112233' },
        { id: 'emp-kamad', userId: 'usr-kamad', name: 'H. Muhammad Nasir, M.Pd.', nip: '197201101999031001', position: 'Kepala Madrasah', phone: '081803000111' }
      ],

      classes: [
        { id: 'cls-xii-ipa-1', name: 'XII IPA 1', tingkat: 'XII', homeroomTeacherId: 'emp-wali-1' },
        { id: 'cls-xi-ips-2', name: 'XI IPS 2', tingkat: 'XI', homeroomTeacherId: 'emp-wali-2' },
        { id: 'cls-x-a', name: 'X A', tingkat: 'X', homeroomTeacherId: 'emp-wali-3' }
      ],

      studentProfiles: [
        { id: 'stu-01', nis: '2401001', nisn: '0081122301', fullName: 'M. Rizky Pratama', classId: 'cls-xii-ipa-1', className: 'XII IPA 1', status: 'active', parentName: 'H. Abdullah' },
        { id: 'stu-02', nis: '2401002', nisn: '0081122302', fullName: 'Nadia Azzahra Putri', classId: 'cls-xii-ipa-1', className: 'XII IPA 1', status: 'active', parentName: 'Hj. Aminah' },
        { id: 'stu-03', nis: '2401003', nisn: '0081122303', fullName: 'Lalu Muhammad Irfan', classId: 'cls-xii-ipa-1', className: 'XII IPA 1', status: 'active', parentName: 'L. Suparman' },
        { id: 'stu-04', nis: '2401004', nisn: '0081122304', fullName: 'Baiq Salsabila Khairani', classId: 'cls-xii-ipa-1', className: 'XII IPA 1', status: 'active', parentName: 'Baiq Rohani' },
        { id: 'stu-05', nis: '2502011', nisn: '0092233411', fullName: 'Dinda Permata Sari', classId: 'cls-xi-ips-2', className: 'XI IPS 2', status: 'active', parentName: 'H. Abdullah' },
        { id: 'stu-06', nis: '2502012', nisn: '0092233412', fullName: 'Ahmad Zidan Al-Farisi', classId: 'cls-xi-ips-2', className: 'XI IPS 2', status: 'active', parentName: 'Marwan Hamid' },
        { id: 'stu-07', nis: '2603021', nisn: '0103344521', fullName: 'Zahra Amelia Husna', classId: 'cls-x-a', className: 'X A', status: 'active', parentName: 'Hendra Kusuma' },
        { id: 'stu-08', nis: '2603022', nisn: '0103344522', fullName: 'Muhammad Farhan Hakim', classId: 'cls-x-a', className: 'X A', status: 'active', parentName: 'Subhan Hakim' }
      ],

      // Parent account usr-ortu-1 linked to 2 siblings across classes (multi-child Portal Ortu test)
      parentLinks: [
        { id: 'plink-1', userId: 'usr-ortu-1', studentId: 'stu-01', relation: 'ayah', parentName: 'H. Abdullah', phone: '081805551234', notificationWa: true },
        { id: 'plink-2', userId: 'usr-ortu-1', studentId: 'stu-05', relation: 'ayah', parentName: 'H. Abdullah', phone: '081805551234', notificationWa: true },
        { id: 'plink-3', userId: 'usr-ortu-2', studentId: 'stu-02', relation: 'ibu', parentName: 'Hj. Aminah', phone: '081907778899', notificationWa: true },
        { id: 'plink-4', userId: 'usr-ortu-3', studentId: 'stu-06', relation: 'ayah', parentName: 'Marwan Hamid', phone: '085239887766', notificationWa: true }
      ],

      rekeningList: [
        { id: 'rek-bsi', namaBank: 'BSI (Bank Syariah Indonesia)', nomorRekening: '7198223341', atasNama: 'KOMITE MAN 2 LOMBOK TIMUR', cabang: 'KC Selong', isActive: true, tampilPortalOrtu: true },
        { id: 'rek-bri', namaBank: 'BRI', nomorRekening: '015701004422531', atasNama: 'KOMITE MANDALOTIM', cabang: 'Unit Masbagik', isActive: true, tampilPortalOrtu: true },
        { id: 'rek-ntb', namaBank: 'Bank NTB Syariah', nomorRekening: '5010200088192', atasNama: 'KOMITE MAN 2 LOTIM', cabang: 'Selong', isActive: false, tampilPortalOrtu: false }
      ],

      qrisList: [
        { id: 'qris-utama', label: 'QRIS Utama Komite MandaApp', merchantName: 'KOMITE MAN 2 LOMBOK TIMUR', nmid: 'ID1026188904521', isActive: true, tampilPortalOrtu: true },
        { id: 'qris-cadangan', label: 'QRIS Loket Daftar Ulang', merchantName: 'KOMITE MANDALOTIM DU', nmid: 'ID1026188904998', isActive: false, tampilPortalOrtu: false }
      ],

      pengaturan: {
        modulAktif: true,
        prefixKuitansi: 'KMT/2026',
        waKonfirmasi: '081907711220',
        waNotifOtomatis: true,
        kontanPortalAktif: true,
        kasirBolehDiskon: true,
        maksDiskonKasirPersen: 20,
        minCicilanDspt: 100000
      },

      // Tagihan DSPT, SPP (+ Tunggakan Terdahulu), dan Daftar Ulang terpisah tegas
      tagihanSiswa: [
        // --- STU-01: M. Rizky Pratama (XII IPA 1) -> Tunggakan DSPT 700rb + Tunggakan SPP 150rb + SPP berjalan ---
        { id: 'tgh-01-dspt', studentId: 'stu-01', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Tahap Akhir Kelas XII', nominalAwal: 1000000, nominalDiskon: 0, nominalNetto: 1000000, nominalTerbayar: 300000, sisaTagihan: 700000, status: 'sebagian' },
        { id: 'tgh-01-spp-lalu', studentId: 'stu-01', academicYearId: 'ay-2025', tahunAjaran: '2025/2026', kategori: 'SPP', jenisSub: 'TUNGGAKAN_LALU', periodeKode: '2026-06', labelTagihan: 'Tunggakan SPP Juni 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },
        { id: 'tgh-01-spp-11', studentId: 'stu-01', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-11', labelTagihan: 'SPP November 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 150000, sisaTagihan: 0, status: 'lunas' },
        { id: 'tgh-01-spp-12', studentId: 'stu-01', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },
        { id: 'tgh-01-du', studentId: 'stu-01', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DAFTAR_ULANG', jenisSub: 'DAFTAR_ULANG', periodeKode: 'DU-26/27', labelTagihan: 'Daftar Ulang Kenaikan Kelas XII', nominalAwal: 350000, nominalDiskon: 0, nominalNetto: 350000, nominalTerbayar: 350000, sisaTagihan: 0, status: 'lunas' },

        // --- STU-02: Nadia Azzahra Putri (XII IPA 1) ---
        { id: 'tgh-02-dspt', studentId: 'stu-02', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Kelas XII', nominalAwal: 1000000, nominalDiskon: 100000, nominalNetto: 900000, nominalTerbayar: 450000, sisaTagihan: 450000, status: 'sebagian' },
        { id: 'tgh-02-spp-12', studentId: 'stu-02', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },
        { id: 'tgh-02-du', studentId: 'stu-02', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DAFTAR_ULANG', jenisSub: 'DAFTAR_ULANG', periodeKode: 'DU-26/27', labelTagihan: 'Daftar Ulang Kenaikan Kelas XII', nominalAwal: 350000, nominalDiskon: 0, nominalNetto: 350000, nominalTerbayar: 0, sisaTagihan: 350000, status: 'belum_lunas' },

        // --- STU-03: Lalu Muhammad Irfan (XII IPA 1) ---
        { id: 'tgh-03-dspt', studentId: 'stu-03', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Kelas XII', nominalAwal: 1000000, nominalDiskon: 0, nominalNetto: 1000000, nominalTerbayar: 1000000, sisaTagihan: 0, status: 'lunas' },
        { id: 'tgh-03-spp-11', studentId: 'stu-03', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-11', labelTagihan: 'SPP November 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 150000, sisaTagihan: 0, status: 'lunas' },
        { id: 'tgh-03-spp-12', studentId: 'stu-03', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 150000, sisaTagihan: 0, status: 'lunas' },

        // --- STU-04: Baiq Salsabila Khairani (XII IPA 1) ---
        { id: 'tgh-04-dspt', studentId: 'stu-04', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Kelas XII', nominalAwal: 1000000, nominalDiskon: 0, nominalNetto: 1000000, nominalTerbayar: 250000, sisaTagihan: 750000, status: 'sebagian' },
        { id: 'tgh-04-spp-lalu', studentId: 'stu-04', academicYearId: 'ay-2025', tahunAjaran: '2025/2026', kategori: 'SPP', jenisSub: 'TUNGGAKAN_LALU', periodeKode: '2026-05', labelTagihan: 'Tunggakan SPP Mei 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },
        { id: 'tgh-04-spp-12', studentId: 'stu-04', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },

        // --- STU-05: Dinda Permata Sari (XI IPS 2 — anak kedua H. Abdullah) ---
        { id: 'tgh-05-dspt', studentId: 'stu-05', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Kelas XI', nominalAwal: 1200000, nominalDiskon: 0, nominalNetto: 1200000, nominalTerbayar: 600000, sisaTagihan: 600000, status: 'sebagian' },
        { id: 'tgh-05-spp-12', studentId: 'stu-05', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 0, sisaTagihan: 150000, status: 'belum_lunas' },
        { id: 'tgh-05-du', studentId: 'stu-05', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DAFTAR_ULANG', jenisSub: 'DAFTAR_ULANG', periodeKode: 'DU-26/27', labelTagihan: 'Daftar Ulang Kelas XI', nominalAwal: 350000, nominalDiskon: 0, nominalNetto: 350000, nominalTerbayar: 0, sisaTagihan: 350000, status: 'belum_lunas' },

        // --- STU-06: Ahmad Zidan Al-Farisi (XI IPS 2) ---
        { id: 'tgh-06-dspt', studentId: 'stu-06', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Kelas XI', nominalAwal: 1200000, nominalDiskon: 0, nominalNetto: 1200000, nominalTerbayar: 400000, sisaTagihan: 800000, status: 'sebagian' },
        { id: 'tgh-06-spp-12', studentId: 'stu-06', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 150000, sisaTagihan: 0, status: 'lunas' },

        // --- STU-07: Zahra Amelia Husna (X A) ---
        { id: 'tgh-07-dspt', studentId: 'stu-07', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Peserta Didik Baru Kelas X', nominalAwal: 1500000, nominalDiskon: 0, nominalNetto: 1500000, nominalTerbayar: 750000, sisaTagihan: 750000, status: 'sebagian' },
        { id: 'tgh-07-du', studentId: 'stu-07', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DAFTAR_ULANG', jenisSub: 'DAFTAR_ULANG', periodeKode: 'DU-26/27', labelTagihan: 'Daftar Ulang Masuk Kelas X', nominalAwal: 450000, nominalDiskon: 50000, nominalNetto: 400000, nominalTerbayar: 400000, sisaTagihan: 0, status: 'lunas' },
        { id: 'tgh-07-spp-12', studentId: 'stu-07', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'SPP', jenisSub: 'SPP_BERJALAN', periodeKode: '2026-12', labelTagihan: 'SPP Desember 2026', nominalAwal: 150000, nominalDiskon: 0, nominalNetto: 150000, nominalTerbayar: 150000, sisaTagihan: 0, status: 'lunas' },

        // --- STU-08: Muhammad Farhan Hakim (X A) ---
        { id: 'tgh-08-dspt', studentId: 'stu-08', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DSPT', jenisSub: 'DSPT', periodeKode: 'TA-26/27', labelTagihan: 'DSPT Peserta Didik Baru Kelas X', nominalAwal: 1500000, nominalDiskon: 0, nominalNetto: 1500000, nominalTerbayar: 0, sisaTagihan: 1500000, status: 'belum_lunas' },
        { id: 'tgh-08-du', studentId: 'stu-08', academicYearId: 'ay-2026', tahunAjaran: '2026/2027', kategori: 'DAFTAR_ULANG', jenisSub: 'DAFTAR_ULANG', periodeKode: 'DU-26/27', labelTagihan: 'Daftar Ulang Masuk Kelas X', nominalAwal: 450000, nominalDiskon: 0, nominalNetto: 450000, nominalTerbayar: 0, sisaTagihan: 450000, status: 'belum_lunas' }
      ],

      // Unified Centralized Transactions (Diurutkan terbaru di UI)
      transaksi: [
        // Transaksi 14: Portal Ortu menunggu verifikasi (SPP Desember stu-02 + DSPT 250rb) -> belum mengurangi sisaTagihan!
        {
          id: 'tx-014', nomorTransaksi: 'KMT-202612-0014', tanggal: '2026-12-07 11:20',
          studentId: 'stu-02', studentName: 'Nadia Azzahra Putri', nis: '2401002', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT & SPP',
          items: [
            { tagihanId: 'tgh-02-dspt', kategori: 'DSPT', label: 'Cicilan DSPT Kelas XII', nominal: 250000, diskon: 0 },
            { tagihanId: 'tgh-02-spp-12', kategori: 'SPP', label: 'SPP Desember 2026', nominal: 150000, diskon: 0 }
          ],
          totalBruto: 400000, totalDiskon: 0, totalBayar: 400000,
          metode: 'QRIS', sumber: 'portal_ortu',
          petugasId: 'usr-ortu-2', petugasNama: 'Hj. Aminah (Wali Murid)', waliKelasId: null,
          statusPembayaran: 'menunggu_verifikasi', custodyStatus: 'tidak_relevan',
          kuitansiNomor: null, kuitansiUnlocked: false,
          onlineInfo: {
            pilihanMetode: 'qris', rekeningId: null, qrisId: 'qris-utama', namaPengirim: 'AMINAH / BSI MOBILE',
            tanggalTransfer: '2026-12-07 11:18', buktiNama: 'bukti_qris_nadia_0712.jpg', alasanPenolakan: ''
          }
        },
        // Transaksi 13: Portal Ortu Transfer menunggu verifikasi (stu-01 SPP Des + Tunggakan Juni 300rb)
        {
          id: 'tx-013', nomorTransaksi: 'KMT-202612-0013', tanggal: '2026-12-07 09:45',
          studentId: 'stu-01', studentName: 'M. Rizky Pratama', nis: '2401001', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'SPP',
          items: [
            { tagihanId: 'tgh-01-spp-lalu', kategori: 'SPP', label: 'Tunggakan SPP Juni 2026', nominal: 150000, diskon: 0 },
            { tagihanId: 'tgh-01-spp-12', kategori: 'SPP', label: 'SPP Desember 2026', nominal: 150000, diskon: 0 }
          ],
          totalBruto: 300000, totalDiskon: 0, totalBayar: 300000,
          metode: 'Transfer', sumber: 'portal_ortu',
          petugasId: 'usr-ortu-1', petugasNama: 'H. Abdullah (Wali Murid)', waliKelasId: null,
          statusPembayaran: 'menunggu_verifikasi', custodyStatus: 'tidak_relevan',
          kuitansiNomor: null, kuitansiUnlocked: false,
          onlineInfo: {
            pilihanMetode: 'transfer', rekeningId: 'rek-bsi', qrisId: null, namaPengirim: 'H. ABDULLAH',
            tanggalTransfer: '2026-12-07 09:42', buktiNama: 'struk_tf_bsi_rizky.png', alasanPenolakan: ''
          }
        },
        // Transaksi 12: Pembayaran melalui Wali Kelas XII IPA 1 (M. Rizky Pratama DSPT 300rb) - BELUM DISETOR!
        {
          id: 'tx-012', nomorTransaksi: 'KMT-202612-0012', tanggal: '2026-12-07 08:30',
          studentId: 'stu-01', studentName: 'M. Rizky Pratama', nis: '2401001', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-01-dspt', kategori: 'DSPT', label: 'Cicilan DSPT Kelas XII', nominal: 300000, diskon: 0 }
          ],
          totalBruto: 300000, totalDiskon: 0, totalBayar: 300000,
          metode: 'Tunai', sumber: 'wali_kelas',
          petugasId: 'usr-wali-1', petugasNama: 'Ahmad Fauzan, M.Pd.', waliKelasId: 'emp-wali-1',
          statusPembayaran: 'sah', custodyStatus: 'di_wali_kelas', setoranId: null,
          kuitansiNomor: 'KMT/2026/0012', kuitansiUnlocked: true
        },
        // Transaksi 11: Pembayaran melalui Wali Kelas XII IPA 1 (Baiq Salsabila DSPT 250rb) - BELUM DISETOR!
        {
          id: 'tx-011', nomorTransaksi: 'KMT-202612-0011', tanggal: '2026-12-06 11:15',
          studentId: 'stu-04', studentName: 'Baiq Salsabila Khairani', nis: '2401004', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-04-dspt', kategori: 'DSPT', label: 'Cicilan DSPT Kelas XII', nominal: 250000, diskon: 0 }
          ],
          totalBruto: 250000, totalDiskon: 0, totalBayar: 250000,
          metode: 'Tunai', sumber: 'wali_kelas',
          petugasId: 'usr-wali-1', petugasNama: 'Ahmad Fauzan, M.Pd.', waliKelasId: 'emp-wali-1',
          statusPembayaran: 'sah', custodyStatus: 'di_wali_kelas', setoranId: null,
          kuitansiNomor: 'KMT/2026/0011', kuitansiUnlocked: true
        },
        // Transaksi 10: Pembayaran via Kasir Daftar Ulang (Zahra Amelia DU + DSPT 750rb + diskon 50rb)
        {
          id: 'tx-010', nomorTransaksi: 'KMT-202612-0010', tanggal: '2026-12-06 10:05',
          studentId: 'stu-07', studentName: 'Zahra Amelia Husna', nis: '2603021', classId: 'cls-x-a', className: 'X A',
          academicYearId: 'ay-2026', kategoriUtama: 'Daftar Ulang & DSPT',
          items: [
            { tagihanId: 'tgh-07-du', kategori: 'DAFTAR_ULANG', label: 'Daftar Ulang Masuk Kelas X', nominal: 400000, diskon: 50000 },
            { tagihanId: 'tgh-07-dspt', kategori: 'DSPT', label: 'Cicilan I DSPT Kelas X', nominal: 750000, diskon: 0 }
          ],
          totalBruto: 1200000, totalDiskon: 50000, totalBayar: 1150000,
          metode: 'Tunai', sumber: 'kasir',
          petugasId: 'usr-kasir', petugasNama: 'M. Zaki Pratama, S.E.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0010', kuitansiUnlocked: true
        },
        // Transaksi 09: Pembayaran via Wali Kelas XI IPS 2 (Ahmad Zidan DSPT 400rb) -> SUDAH DIAJUKAN SETORAN (Menunggu Konfirmasi Bendahara)
        {
          id: 'tx-009', nomorTransaksi: 'KMT-202612-0009', tanggal: '2026-12-05 13:20',
          studentId: 'stu-06', studentName: 'Ahmad Zidan Al-Farisi', nis: '2502012', classId: 'cls-xi-ips-2', className: 'XI IPS 2',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-06-dspt', kategori: 'DSPT', label: 'Cicilan I DSPT Kelas XI', nominal: 400000, diskon: 0 }
          ],
          totalBruto: 400000, totalDiskon: 0, totalBayar: 400000,
          metode: 'Tunai', sumber: 'wali_kelas',
          petugasId: 'usr-wali-2', petugasNama: 'Siti Nurhaliza, S.Ag.', waliKelasId: 'emp-wali-2',
          statusPembayaran: 'sah', custodyStatus: 'menunggu_setoran', setoranId: 'set-003',
          kuitansiNomor: 'KMT/2026/0009', kuitansiUnlocked: true
        },
        // Transaksi 08: Portal Ortu TERVERIFIKASI (Dinda Permata Sari DSPT 600rb)
        {
          id: 'tx-008', nomorTransaksi: 'KMT-202612-0008', tanggal: '2026-12-04 15:40',
          studentId: 'stu-05', studentName: 'Dinda Permata Sari', nis: '2502011', classId: 'cls-xi-ips-2', className: 'XI IPS 2',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-05-dspt', kategori: 'DSPT', label: 'Cicilan DSPT Kelas XI', nominal: 600000, diskon: 0 }
          ],
          totalBruto: 600000, totalDiskon: 0, totalBayar: 600000,
          metode: 'Transfer', sumber: 'portal_ortu',
          petugasId: 'usr-bendahara', petugasNama: 'Hj. Baiq Rahmawati, S.Pd.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0008', kuitansiUnlocked: true,
          onlineInfo: {
            pilihanMetode: 'transfer', rekeningId: 'rek-bsi', qrisId: null, namaPengirim: 'H. ABDULLAH',
            tanggalTransfer: '2026-12-04 15:10', buktiNama: 'tf_dinda_0412.jpg', verifiedBy: 'Hj. Baiq Rahmawati, S.Pd.'
          }
        },
        // Transaksi 07: Pembayaran via Wali Kelas XII IPA 1 (Lalu M. Irfan SPP Nov+Des 300rb) -> SUDAH DISETOR & DIKONFIRMASI Bendahara
        {
          id: 'tx-007', nomorTransaksi: 'KMT-202612-0007', tanggal: '2026-12-03 09:15',
          studentId: 'stu-03', studentName: 'Lalu Muhammad Irfan', nis: '2401003', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'SPP',
          items: [
            { tagihanId: 'tgh-03-spp-11', kategori: 'SPP', label: 'SPP November 2026', nominal: 150000, diskon: 0 },
            { tagihanId: 'tgh-03-spp-12', kategori: 'SPP', label: 'SPP Desember 2026', nominal: 150000, diskon: 0 }
          ],
          totalBruto: 300000, totalDiskon: 0, totalBayar: 300000,
          metode: 'Tunai', sumber: 'wali_kelas',
          petugasId: 'usr-wali-1', petugasNama: 'Ahmad Fauzan, M.Pd.', waliKelasId: 'emp-wali-1',
          statusPembayaran: 'sah', custodyStatus: 'disetor_bendahara', setoranId: 'set-002',
          kuitansiNomor: 'KMT/2026/0007', kuitansiUnlocked: true
        },
        // Transaksi 06: Kasir (M. Rizky Pratama Daftar Ulang 350rb + SPP Nov 150rb)
        {
          id: 'tx-006', nomorTransaksi: 'KMT-202611-0006', tanggal: '2026-11-28 10:15',
          studentId: 'stu-01', studentName: 'M. Rizky Pratama', nis: '2401001', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'Daftar Ulang & SPP',
          items: [
            { tagihanId: 'tgh-01-du', kategori: 'DAFTAR_ULANG', label: 'Daftar Ulang Kenaikan Kelas XII', nominal: 350000, diskon: 0 },
            { tagihanId: 'tgh-01-spp-11', kategori: 'SPP', label: 'SPP November 2026', nominal: 150000, diskon: 0 }
          ],
          totalBruto: 500000, totalDiskon: 0, totalBayar: 500000,
          metode: 'Tunai', sumber: 'kasir',
          petugasId: 'usr-kasir', petugasNama: 'M. Zaki Pratama, S.E.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0006', kuitansiUnlocked: true
        },
        // Transaksi 05: Kasir (Nadia Azzahra DSPT 450rb + diskon 100rb)
        {
          id: 'tx-005', nomorTransaksi: 'KMT-202611-0005', tanggal: '2026-11-20 11:00',
          studentId: 'stu-02', studentName: 'Nadia Azzahra Putri', nis: '2401002', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-02-dspt', kategori: 'DSPT', label: 'Cicilan I DSPT Kelas XII (Keringanan Yatim)', nominal: 450000, diskon: 100000 }
          ],
          totalBruto: 550000, totalDiskon: 100000, totalBayar: 450000,
          metode: 'Tunai', sumber: 'kasir',
          petugasId: 'usr-bendahara', petugasNama: 'Hj. Baiq Rahmawati, S.Pd.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0005', kuitansiUnlocked: true
        },
        // Transaksi 04: Lalu Irfan DSPT Lunas via Kasir
        {
          id: 'tx-004', nomorTransaksi: 'KMT-202611-0004', tanggal: '2026-11-12 09:30',
          studentId: 'stu-03', studentName: 'Lalu Muhammad Irfan', nis: '2401003', classId: 'cls-xii-ipa-1', className: 'XII IPA 1',
          academicYearId: 'ay-2026', kategoriUtama: 'DSPT',
          items: [
            { tagihanId: 'tgh-03-dspt', kategori: 'DSPT', label: 'Pelunasan DSPT Kelas XII', nominal: 1000000, diskon: 0 }
          ],
          totalBruto: 1000000, totalDiskon: 0, totalBayar: 1000000,
          metode: 'Transfer', sumber: 'kasir',
          petugasId: 'usr-bendahara', petugasNama: 'Hj. Baiq Rahmawati, S.Pd.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0004', kuitansiUnlocked: true
        },
        // Transaksi 03: Ahmad Zidan & Zahra Amelia SPP Des
        {
          id: 'tx-003', nomorTransaksi: 'KMT-202611-0003', tanggal: '2026-11-10 10:40',
          studentId: 'stu-06', studentName: 'Ahmad Zidan Al-Farisi', nis: '2502012', classId: 'cls-xi-ips-2', className: 'XI IPS 2',
          academicYearId: 'ay-2026', kategoriUtama: 'SPP',
          items: [{ tagihanId: 'tgh-06-spp-12', kategori: 'SPP', label: 'SPP Desember 2026', nominal: 150000, diskon: 0 }],
          totalBruto: 150000, totalDiskon: 0, totalBayar: 150000,
          metode: 'QRIS', sumber: 'portal_ortu',
          petugasId: 'usr-bendahara', petugasNama: 'Hj. Baiq Rahmawati, S.Pd.', waliKelasId: null,
          statusPembayaran: 'sah', custodyStatus: 'tidak_relevan',
          kuitansiNomor: 'KMT/2026/0003', kuitansiUnlocked: true,
          onlineInfo: {
            pilihanMetode: 'qris', rekeningId: null, qrisId: 'qris-utama', namaPengirim: 'MARWAN HAMID',
            tanggalTransfer: '2026-11-10 10:25', buktiNama: 'qris_zidan_1011.jpg', verifiedBy: 'Hj. Baiq Rahmawati, S.Pd.'
          }
        },
        {
          id: 'tx-002', nomorTransaksi: 'KMT-202611-0002', tanggal: '2026-11-08 08:50',
          studentId: 'stu-07', studentName: 'Zahra Amelia Husna', nis: '2603021', classId: 'cls-x-a', className: 'X A',
          academicYearId: 'ay-2026', kategoriUtama: 'SPP',
          items: [{ tagihanId: 'tgh-07-spp-12', kategori: 'SPP', label: 'SPP Desember 2026', nominal: 150000, diskon: 0 }],
          totalBruto: 150000, totalDiskon: 0, totalBayar: 150000,
          metode: 'Tunai', sumber: 'wali_kelas',
          petugasId: 'usr-wali-3', petugasNama: 'L. Hendra Wijaya, S.Pd.', waliKelasId: 'emp-wali-3',
          statusPembayaran: 'sah', custodyStatus: 'disetor_bendahara', setoranId: 'set-001',
          kuitansiNomor: 'KMT/2026/0002', kuitansiUnlocked: true
        }
      ],

      // Penyetoran Wali Kelas ke Bendahara (Pemindahan penguasaan uang - BUKAN pemasukan baru)
      setoranWali: [
        {
          id: 'set-003', kodeSetoran: 'STR-202612-003',
          waliKelasId: 'emp-wali-2', waliKelasNama: 'Siti Nurhaliza, S.Ag.', className: 'XI IPS 2',
          tanggalSetor: '2026-12-06 14:00', metodeSetor: 'Transfer', buktiUrl: 'bukti_setor_bu_siti_0612.jpg',
          transaksiIds: ['tx-009'], totalNominal: 400000,
          status: 'menunggu_konfirmasi', catatanWali: 'Setoran cicilan DSPT Ahmad Zidan', catatanBendahara: '', penerimaNama: null, confirmedAt: null
        },
        {
          id: 'set-002', kodeSetoran: 'STR-202612-002',
          waliKelasId: 'emp-wali-1', waliKelasNama: 'Ahmad Fauzan, M.Pd.', className: 'XII IPA 1',
          tanggalSetor: '2026-12-03 13:45', metodeSetor: 'Tunai', buktiUrl: 'tanda_terima_0312.jpg',
          transaksiIds: ['tx-007'], totalNominal: 300000,
          status: 'diterima', catatanWali: 'Setoran SPP Lalu Irfan (Nov & Des)', catatanBendahara: 'Uang fisik diterima lengkap sesuai nota.', penerimaNama: 'Hj. Baiq Rahmawati, S.Pd.', confirmedAt: '2026-12-03 14:10'
        },
        {
          id: 'set-001', kodeSetoran: 'STR-202611-001',
          waliKelasId: 'emp-wali-3', waliKelasNama: 'L. Hendra Wijaya, S.Pd.', className: 'X A',
          tanggalSetor: '2026-11-09 10:00', metodeSetor: 'Tunai', buktiUrl: null,
          transaksiIds: ['tx-002'], totalNominal: 150000,
          status: 'diterima', catatanWali: 'Setoran SPP Desember Zahra', catatanBendahara: 'Diterima kas tunai komite.', penerimaNama: 'Hj. Baiq Rahmawati, S.Pd.', confirmedAt: '2026-11-09 10:15'
        }
      ],

      // Buku Arus Kas Terpadu (100% Konsisten dengan saldoAwal + transaksi sah + pengeluaran SNP + perpindahan kas)
      arusKas: [
        { id: 'ak-001', nomorJurnal: 'JRN-202611-001', tanggal: '2026-11-08 08:50', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_wali_kelas', kategoriArus: 'SPP', snpKode: null, arah: 'masuk', nominal: 150000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-002', keterangan: 'Pembayaran SPP Zahra Amelia (via Wali Kelas X A)', dibuatOleh: 'L. Hendra Wijaya, S.Pd.' },
        { id: 'ak-002', nomorJurnal: 'JRN-202611-002', tanggal: '2026-11-09 10:15', academicYearId: 'ay-2026', jenisMutasi: 'perpindahan_kas', akunKas: 'kas_bendahara_tunai', kategoriArus: 'PENYETORAN_WALI', snpKode: null, arah: 'masuk', nominal: 150000, isPendapatanRiil: false, refType: 'setoran', refId: 'set-001', keterangan: 'Konfirmasi Setoran Wali Kelas X A (STR-202611-001) — Pemindahan dari Kas Wali Kelas (Bukan Pendapatan Baru)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-003', nomorJurnal: 'JRN-202611-003', tanggal: '2026-11-10 10:40', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'bank_komite', kategoriArus: 'SPP', snpKode: null, arah: 'masuk', nominal: 150000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-003', keterangan: 'Verifikasi QRIS Portal Ortu — Ahmad Zidan Al-Farisi (SPP Des)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-004', nomorJurnal: 'JRN-202611-004', tanggal: '2026-11-12 09:30', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'bank_komite', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 1000000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-004', keterangan: 'Pelunasan DSPT Lalu Muhammad Irfan (Kasir Transfer)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-005', nomorJurnal: 'JRN-202611-005', tanggal: '2026-11-18 14:20', academicYearId: 'ay-2026', jenisMutasi: 'pengeluaran', akunKas: 'kas_bendahara_tunai', kategoriArus: 'PENGELUARAN_SNP', snpKode: 'SNP-5', arah: 'keluar', nominal: 1450000, isPendapatanRiil: false, refType: 'pengeluaran', refId: 'out-001', keterangan: 'Perbaikan LCD Proyektor & Instalasi Listrik Ruang XII IPA (Sarpras)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-006', nomorJurnal: 'JRN-202611-006', tanggal: '2026-11-20 11:00', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_bendahara_tunai', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 450000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-005', keterangan: 'Pembayaran DSPT Nadia Azzahra (Kasir Tunai, Diskon Yatim Rp100rb)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-007', nomorJurnal: 'JRN-202611-007', tanggal: '2026-11-28 10:15', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_bendahara_tunai', kategoriArus: 'DAFTAR_ULANG', snpKode: null, arah: 'masuk', nominal: 500000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-006', keterangan: 'Daftar Ulang (Rp350rb) & SPP Nov (Rp150rb) M. Rizky Pratama (Kasir)', dibuatOleh: 'M. Zaki Pratama, S.E.' },
        { id: 'ak-008', nomorJurnal: 'JRN-202612-008', tanggal: '2026-12-01 09:00', academicYearId: 'ay-2026', jenisMutasi: 'pengeluaran', akunKas: 'bank_komite', kategoriArus: 'PENGELUARAN_SNP', snpKode: 'SNP-4', arah: 'keluar', nominal: 2200000, isPendapatanRiil: false, refType: 'pengeluaran', refId: 'out-002', keterangan: 'Insentif Pembina Ekstrakurikuler & Riset Madrasah Bln Nov (PTK)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-009', nomorJurnal: 'JRN-202612-009', tanggal: '2026-12-03 09:15', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_wali_kelas', kategoriArus: 'SPP', snpKode: null, arah: 'masuk', nominal: 300000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-007', keterangan: 'Pembayaran SPP Nov+Des Lalu Muhammad Irfan (via Wali Kelas XII IPA 1)', dibuatOleh: 'Ahmad Fauzan, M.Pd.' },
        { id: 'ak-010', nomorJurnal: 'JRN-202612-010', tanggal: '2026-12-03 14:10', academicYearId: 'ay-2026', jenisMutasi: 'perpindahan_kas', akunKas: 'kas_bendahara_tunai', kategoriArus: 'PENYETORAN_WALI', snpKode: null, arah: 'masuk', nominal: 300000, isPendapatanRiil: false, refType: 'setoran', refId: 'set-002', keterangan: 'Konfirmasi Setoran Wali Kelas XII IPA 1 (STR-202612-002) — Pemindahan ke Kas Bendahara (Bukan Pendapatan Baru)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-011', nomorJurnal: 'JRN-202612-011', tanggal: '2026-12-04 15:40', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'bank_komite', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 600000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-008', keterangan: 'Verifikasi Transfer Portal Ortu — Dinda Permata Sari (DSPT)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-012', nomorJurnal: 'JRN-202612-012', tanggal: '2026-12-05 13:20', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_wali_kelas', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 400000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-009', keterangan: 'Cicilan DSPT Ahmad Zidan (via Wali Kelas XI IPS 2)', dibuatOleh: 'Siti Nurhaliza, S.Ag.' },
        { id: 'ak-013', nomorJurnal: 'JRN-202612-013', tanggal: '2026-12-06 10:05', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_bendahara_tunai', kategoriArus: 'DAFTAR_ULANG', snpKode: null, arah: 'masuk', nominal: 1150000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-010', keterangan: 'Daftar Ulang & DSPT Zahra Amelia (Kasir Tunai, Diskon Rp50rb)', dibuatOleh: 'M. Zaki Pratama, S.E.' },
        { id: 'ak-014', nomorJurnal: 'JRN-202612-014', tanggal: '2026-12-06 11:15', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_wali_kelas', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 250000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-011', keterangan: 'Cicilan DSPT Baiq Salsabila (via Wali Kelas XII IPA 1 — Belum Disetor)', dibuatOleh: 'Ahmad Fauzan, M.Pd.' },
        { id: 'ak-015', nomorJurnal: 'JRN-202612-015', tanggal: '2026-12-06 15:30', academicYearId: 'ay-2026', jenisMutasi: 'pengeluaran', akunKas: 'kas_bendahara_tunai', kategoriArus: 'PENGELUARAN_SNP', snpKode: 'SNP-3', arah: 'keluar', nominal: 850000, isPendapatanRiil: false, refType: 'pengeluaran', refId: 'out-003', keterangan: 'Bantuan Transport & Pendaftaran Kontingen KSM Provinsi (SKL)', dibuatOleh: 'Hj. Baiq Rahmawati, S.Pd.' },
        { id: 'ak-016', nomorJurnal: 'JRN-202612-016', tanggal: '2026-12-07 08:30', academicYearId: 'ay-2026', jenisMutasi: 'pemasukan', akunKas: 'kas_wali_kelas', kategoriArus: 'DSPT', snpKode: null, arah: 'masuk', nominal: 300000, isPendapatanRiil: true, refType: 'transaksi', refId: 'tx-012', keterangan: 'Cicilan DSPT M. Rizky Pratama (via Wali Kelas XII IPA 1 — Belum Disetor)', dibuatOleh: 'Ahmad Fauzan, M.Pd.' }
      ],

      auditLogs: [
        { id: 'aud-1', waktu: '2026-12-07 08:30', aktor: 'Ahmad Fauzan, M.Pd. (Wali Kelas)', aksi: 'CATAT_PEMBAYARAN_WALI', detail: 'Mencatat pembayaran DSPT M. Rizky Pratama sebesar Rp300.000 (KMT-202612-0012)' },
        { id: 'aud-2', waktu: '2026-12-06 14:00', aktor: 'Siti Nurhaliza, S.Ag. (Wali Kelas)', aksi: 'AJUKAN_SETORAN_WALI', detail: 'Mengajukan batch setoran STR-202612-003 senilai Rp400.000 via Transfer' },
        { id: 'aud-3', waktu: '2026-12-06 10:05', aktor: 'M. Zaki Pratama, S.E. (Kasir)', aksi: 'DISKON_KASIR', detail: 'Memberikan diskon Rp50.000 (11,1%) pada Daftar Ulang Zahra Amelia Husna' },
        { id: 'aud-4', waktu: '2026-12-04 15:40', aktor: 'Hj. Baiq Rahmawati, S.Pd. (Bendahara)', aksi: 'VERIFIKASI_PORTAL_ORTU', detail: 'Menyetujui bukti transfer KMT-202612-0008 (Dinda Permata Sari) & membuka kuitansi' }
      ],

      waLogs: [
        { id: 'wa-1', waktu: '2026-12-07 08:31', tujuan: '081805551234', status: 'Terkirim (Fonnte)', pesan: 'Pembayaran DSPT an. M. Rizky Pratama Rp300.000 diterima Wali Kelas XII IPA 1. No.Ref: KMT/2026/0012.' },
        { id: 'wa-2', waktu: '2026-12-04 15:41', tujuan: '081805551234', status: 'Terkirim (Fonnte)', pesan: 'Bukti transfer DSPT an. Dinda Permata Sari Rp600.000 telah DIVERIFIKASI Komite. Kuitansi resmi kini dapat diunduh di Portal Orang Tua.' }
      ]
    };
  }

  global.KOMITE_SEED = {
    STORAGE_KEY,
    ROLES,
    SNP_CATEGORIES,
    createSeedState
  };
})(window);
