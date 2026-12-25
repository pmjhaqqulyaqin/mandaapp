/**
 * Data Asli Metode Pembelajaran & Konteks Jurnal Mengajar MandaApp
 * Disalin verbatim sesuai tampilan aplikasi produksi (media screenshot & skema API/DB)
 * tanpa normalisasi, penggabungan, atau penghapusan duplikasi.
 */

window.JURNAL_AUDIT_DATA = {
  user: {
    name: 'Muhammad',
    fullName: 'Muhammad Yusri',
    roleLabel: 'Wakil Kepala',
    initials: 'MY',
  },

  /**
   * 24 Metode Pembelajaran aktual dari tabel `teaching_methods` (urutan alfabetis SQL).
   * Dipertahankan 100% sesuai teks asli (termasuk huruf kapital, spasi, typo, dan entri gabungan).
   */
  teachingMethods: [
    {
      id: 'tm-01',
      name: 'Cooperative/Collaborative Learning',
      categoryId: 'kolaboratif',
      auditNote: 'Standar • Teks panjang 2 baris',
    },
    {
      id: 'tm-02',
      name: 'Demonstrasi dan Latihan',
      categoryId: 'langsung',
      auditNote: 'Mirip makna dengan Demonstrasi/Eksperimen',
    },
    {
      id: 'tm-03',
      name: 'Demonstrasi/Eksperimen',
      categoryId: 'langsung',
      auditNote: 'Mirip makna dengan Demonstrasi dan Latihan',
    },
    {
      id: 'tm-04',
      name: 'Direct Instruction(untuk teknik)',
      categoryId: 'langsung',
      auditNote: 'Tanpa spasi sebelum tanda kurung',
    },
    {
      id: 'tm-05',
      name: 'Diskusi',
      categoryId: 'kolaboratif',
      auditNote: 'Standar • Singkat',
    },
    {
      id: 'tm-06',
      name: 'Flipped Classroom',
      categoryId: 'aktif',
      auditNote: 'Standar',
    },
    {
      id: 'tm-07',
      name: 'Gamifikasi',
      categoryId: 'aktif',
      auditNote: 'Standar',
    },
    {
      id: 'tm-08',
      name: 'Inquiry/Discovery Learning',
      categoryId: 'penyelidikan',
      auditNote: 'Duplikat parsial dengan "discovery learning"',
    },
    {
      id: 'tm-09',
      name: 'Outdoor Learning',
      categoryId: 'kontekstual',
      auditNote: 'Standar',
    },
    {
      id: 'tm-10',
      name: 'PBL',
      categoryId: 'masalah',
      auditNote: 'Juga muncul di item komposit terbawah',
    },
    {
      id: 'tm-11',
      name: 'Penilaian Sumatif 1',
      categoryId: 'kontekstual',
      auditNote: 'Jenis asesmen (non-metode) tersimpan di master',
    },
    {
      id: 'tm-12',
      name: 'PjBL',
      categoryId: 'masalah',
      auditNote: 'Standar (Project-Based Learning)',
    },
    {
      id: 'tm-13',
      name: 'Tacticals Games Models',
      categoryId: 'aktif',
      auditNote: 'Duplikat variasi ejaan dengan "Taktical Games Model"',
    },
    {
      id: 'tm-14',
      name: 'Taktical Games Model',
      categoryId: 'aktif',
      auditNote: 'Duplikat variasi ejaan dengan "Tacticals Games Models"',
    },
    {
      id: 'tm-15',
      name: 'Tanya Jawab',
      categoryId: 'kolaboratif',
      auditNote: 'Standar',
    },
    {
      id: 'tm-16',
      name: 'ceramah',
      categoryId: 'langsung',
      auditNote: 'Diawali huruf kecil (urut setelah huruf kapital di DB)',
    },
    {
      id: 'tm-17',
      name: 'demontrasi,Latihan(drill),Resiprokal (saling mengoreksi)',
      categoryId: 'langsung',
      auditNote: 'Gabungan 3 metode + typo "demontrasi" (55 karakter)',
    },
    {
      id: 'tm-18',
      name: 'discovery learning',
      categoryId: 'penyelidikan',
      auditNote: 'Duplikat huruf kecil dari "Inquiry/Discovery Learning"',
    },
    {
      id: 'tm-19',
      name: 'drill,peer teaching(tutor sebaya),teachinggames for understanding (TGFU )',
      categoryId: 'langsung',
      auditNote: 'Terpotong & menindih chip di UI produksi (72 karakter)',
    },
    {
      id: 'tm-20',
      name: 'jawab mandiri',
      categoryId: 'kontekstual',
      auditNote: 'Diawali huruf kecil',
    },
    {
      id: 'tm-21',
      name: 'joyful Learning',
      categoryId: 'aktif',
      auditNote: 'Kapitalisasi campuran',
    },
    {
      id: 'tm-22',
      name: 'meaningfull learning',
      categoryId: 'kontekstual',
      auditNote: 'Typo "meaningfull" + mirip "mearning learning"',
    },
    {
      id: 'tm-23',
      name: 'mearning learning',
      categoryId: 'kontekstual',
      auditNote: 'Duplikat typo dari "meaningfull learning"',
    },
    {
      id: 'tm-24',
      name: 'teaching games for understanding(TGFU)Drill,pembelajaran berbasisMasalah (PBL).',
      categoryId: 'masalah',
      auditNote: '79 karakter • Keluar batas kartu & menabrak "+ Lainnya" di UI lama',
    },
  ],

  /** 6 Pengelompokan logis untuk kebutuhan tampilan Prototype C (Categorized Accordion) */
  methodCategories: [
    {
      id: 'kolaboratif',
      title: 'Pembelajaran Kolaboratif',
      subtitle: 'Kerja kelompok, diskusi kelas & interaksi dua arah',
      icon: 'users',
    },
    {
      id: 'masalah',
      title: 'Pembelajaran Berbasis Masalah dan Proyek',
      subtitle: 'PBL, PjBL & pemecahan masalah nyata',
      icon: 'lightbulb',
    },
    {
      id: 'penyelidikan',
      title: 'Pembelajaran Berbasis Penyelidikan',
      subtitle: 'Inquiry & Discovery Learning',
      icon: 'compass',
    },
    {
      id: 'langsung',
      title: 'Pembelajaran Langsung dan Demonstrasi',
      subtitle: 'Ceramah, Direct Instruction, praktik & latihan (drill)',
      icon: 'presentation',
    },
    {
      id: 'aktif',
      title: 'Pembelajaran Aktif dan Interaktif',
      subtitle: 'Gamifikasi, Flipped Classroom, TGFU & Joyful Learning',
      icon: 'sparkles',
    },
    {
      id: 'kontekstual',
      title: 'Pembelajaran Kontekstual dan Lainnya',
      subtitle: 'Outdoor Learning, refleksi bermakna & asesmen',
      icon: 'layers',
    },
  ],

  /** Jadwal simulasi selaras struktur /jurnal/schedule-today */
  schedulesToday: [
    {
      id: 'sched-1',
      classId: 'cls-xi-agm',
      subjectId: 'subj-arab',
      subjectName: 'Bahasa Arab',
      className: 'XI AGAMA',
      jamKe: '1-2',
      waktuMulai: '07:30',
      waktuSelesai: '09:00',
      status: 'sedang_berlangsung',
      badge: 'Sedang Berlangsung',
      alreadyFilled: false,
    },
    {
      id: 'sched-2',
      classId: 'cls-xii-ipa1',
      subjectId: 'subj-fiqih',
      subjectName: 'Fiqih',
      className: 'XII IPA 1',
      jamKe: '3-4',
      waktuMulai: '09:15',
      waktuSelesai: '10:45',
      status: 'bisa_diisi',
      badge: 'Belum Dijurnal',
      alreadyFilled: false,
    },
    {
      id: 'sched-3',
      classId: 'cls-x-1',
      subjectId: 'subj-akidah',
      subjectName: 'Akidah Akhlak',
      className: 'X-1',
      jamKe: '5-6',
      waktuMulai: '11:00',
      waktuSelesai: '12:30',
      status: 'tersimpan',
      badge: 'Sudah Diisi',
      alreadyFilled: true,
    },
  ],

  /** Daftar siswa per kelas untuk menguji Section 3 Absensi Siswa */
  studentsByClass: {
    'cls-xi-agm': [
      { id: 's-01', fullName: 'ABDUL HAMID', nis: '240002', status: 'Hadir' },
      { id: 's-02', fullName: 'AFGAN HADI', nis: '240005', status: 'Hadir' },
      { id: 's-03', fullName: 'AHMAD FAOZI', nis: '240066', status: 'Izin', officialPerm: 'Dispensasi Lomba (Disetujui)' },
      { id: 's-04', fullName: 'ALFIAN', nis: '240010', status: 'Hadir' },
      { id: 's-05', fullName: 'ALVIAN DANI', nis: '240011', status: 'Hadir' },
      { id: 's-06', fullName: 'ARIPIN', nis: '240012', status: 'Sakit' },
      { id: 's-07', fullName: 'BAIQ AULIA RAMADHANI PUTRI', nis: '240015', status: 'Hadir' },
      { id: 's-08', fullName: 'MUHAMMAD ZAINUL HASAN', nis: '240018', status: 'Hadir' },
    ],
    'cls-xii-ipa1': [
      { id: 's-11', fullName: 'ADIB MAWARDI', nis: '240004', status: 'Hadir' },
      { id: 's-12', fullName: 'AHMAD ROSHAL WALDI', nis: '240007', status: 'Hadir' },
      { id: 's-13', fullName: 'DEWI MAHARANI', nis: '240019', status: 'Hadir' },
      { id: 's-14', fullName: 'HIDAYATULLAH', nis: '240024', status: 'Hadir' },
      { id: 's-15', fullName: 'M. HAFIZURRAHMAN', nis: '240029', status: 'Alpa' },
      { id: 's-16', fullName: 'NURUL HIKMAH', nis: '240033', status: 'Hadir' },
      { id: 's-17', fullName: 'SITI AMINAH', nis: '240038', status: 'Izin', officialPerm: 'Izin Keluarga (Wali Kelas)' },
      { id: 's-18', fullName: 'ZULKIFLI AKBAR', nis: '240042', status: 'Hadir' },
    ],
  },

  /** Temuan audit untuk ditampilkan transparan di Design Lab */
  auditFindings: [
    {
      jenis: 'Teks Komposit Sangat Panjang',
      contoh: 'teaching games for understanding(TGFU)Drill,pembelajaran berbasisMasalah (PBL). (79 kar.) • drill,peer teaching(tutor sebaya)... (72 kar.)',
      dampak: 'Di UI produksi (h-12 rounded-full), teks menumpuk vertikal menindih chip di bawahnya dan meluber keluar kartu sebelah kanan.',
    },
    {
      jenis: 'Duplikasi Variasi Ejaan & Kapitalisasi',
      contoh: 'Tacticals Games Models vs Taktical Games Model • meaningfull learning vs mearning learning • Inquiry/Discovery Learning vs discovery learning',
      dampak: 'Daftar membengkak hingga 24 chip berjajar ke bawah; huruf kecil otomatis terurut di bagian bawah oleh PostgreSQL.',
    },
    {
      jenis: 'Entri Campuran Asesmen & Bebas',
      contoh: 'Penilaian Sumatif 1 • Direct Instruction(untuk teknik) • jawab mandiri',
      dampak: 'Tabel shared teaching_methods belum memiliki kategori atau pencegahan duplikat saat guru klik "+ Lainnya".',
    },
    {
      jenis: 'Batas Kolom Database (Catatan Backend)',
      contoh: 'jurnal_entries.metode = varchar(255) (schema.ts:941)',
      dampak: 'Jika guru memilih >= 4 metode sekaligus terutama entri panjang (79+72+55 kar.), string gabungan bisa melampaui 255 karakter saat implementasi final.',
    },
  ],
};
