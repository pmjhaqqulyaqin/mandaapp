import React from 'react';
import {
  Home,
  Newspaper,
  Calendar,
  CalendarDays,
  CalendarRange,
  CreditCard,
  Image as ImageIcon,
  MessageSquare,
  FileText,
  ListTree,
  Settings as SettingsIcon,
  Users,
  UserSquare2,
  Hash,
  User as UserIcon,
  ClipboardCheck,
  QrCode,
  GraduationCap,
  Star,
  LayoutGrid,
  BookOpen,
  NotebookPen,
  ClipboardList,
  Database,
  ArrowLeftRight,
  Shield,
  ShieldAlert,
  ChevronRight,
  Eye,
  Pencil,
  Printer,
  ArrowLeft,
  History,
  Palette,
  DoorOpen,
  ListChecks,
  FileSpreadsheet,
  MapPin,
  Link,
  Globe,
  Wrench,
  Monitor,
  ScrollText,
  Lock,
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  BarChart3,
  Trophy,
  LayoutDashboard,
  Megaphone,
  Download,
  Plug,
  FileCheck2,
  Sparkles,
  BookTemplate,
  StickyNote,
  HelpCircle,
  Wallet,
  UserCheck,
  HeartHandshake,
  Compass,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════
// MENU CONFIGURATION
// Extracted from DashboardLayout for better maintainability.
// ═══════════════════════════════════════════════════════════════

export interface SubMenuItem {
  key: string;
  label: string;
  href: string;
  exact?: boolean;
  icon: React.ReactNode;
  roles?: string[];
  excludeRoles?: string[];
}

export interface MenuItemConfig {
  key: string;
  label: string;
  desc: string;
  href: string;
  exact?: boolean;
  icon: React.ReactNode;
  group: 'main' | 'master' | 'system';
  subItems?: SubMenuItem[];
}

export interface DashboardOutletContext {
  allowedMenuKeys: string[];
  visibleMenuItems: MenuItemConfig[];
  permissionsLoaded: boolean;
  canSwitchPeriod: boolean;
  isPeriodSwitcherOpen: boolean;
  openPeriodSwitcher: () => void;
}

const STUDENT_CARD_SUB_ITEMS: SubMenuItem[] = [
  { key: 'preview', label: 'Preview Kartu', href: '/dashboard/student-card', exact: true, icon: <Eye size={16} /> },
  { key: 'edit', label: 'Edit Identitas', href: '/dashboard/student-card/edit', icon: <Pencil size={16} /> },
  { key: 'settings', label: 'Pengaturan Layout', href: '/dashboard/student-card/settings', icon: <SettingsIcon size={16} />, roles: ['admin', 'kepala_madrasah', 'wakil_kepala'] },
  { key: 'batch', label: 'Cetak Batch', href: '/dashboard/student-card/batch', icon: <Printer size={16} />, excludeRoles: ['orang_tua'] },
  { key: 'history', label: 'Riwayat Cetak', href: '/dashboard/student-card/history', icon: <History size={16} />, excludeRoles: ['orang_tua'] },
  { key: 'templates', label: 'Template Kartu', href: '/dashboard/student-card/templates', icon: <Palette size={16} />, roles: ['admin', 'kepala_madrasah', 'wakil_kepala'] },
];

const EXAMS_SUB_ITEMS: SubMenuItem[] = [
  { key: 'master', label: 'Master Ujian', href: '/dashboard/exams', exact: true, icon: <ClipboardCheck size={16} /> },
  { key: 'jadwal', label: 'Jadwal Ujian', href: '/dashboard/exams/jadwal', icon: <Calendar size={16} /> },
  { key: 'pengawas', label: 'Pengawas', href: '/dashboard/exams/pengawas', icon: <Users size={16} /> },
  { key: 'ruang', label: 'Ruang & Peserta', href: '/dashboard/exams/ruang', icon: <DoorOpen size={16} /> },
  { key: 'kartu', label: 'Kartu & ID', href: '/dashboard/exams/kartu', icon: <CreditCard size={16} /> },
  { key: 'ba', label: 'Berita Acara', href: '/dashboard/exams/ba', icon: <FileText size={16} /> },
  { key: 'dh', label: 'Daftar Hadir', href: '/dashboard/exams/dh', icon: <ListChecks size={16} /> },
  { key: 'nilai', label: 'Format Nilai', href: '/dashboard/exams/nilai', icon: <FileSpreadsheet size={16} /> },
];

const LKH_SUB_ITEMS: SubMenuItem[] = [
  { key: 'dashboard', label: 'Dashboard LKH', href: '/dashboard/lkh-generator', exact: true, icon: <LayoutDashboard size={16} /> },
  { key: 'buat', label: 'Generator LKH', href: '/dashboard/lkh-generator/buat', icon: <Sparkles size={16} /> },
  { key: 'agenda', label: 'Agenda & Kalender', href: '/dashboard/lkh-generator/agenda', icon: <CalendarDays size={16} /> },
  { key: 'tugas', label: 'Tugas Tambahan', href: '/dashboard/lkh-generator/tugas', icon: <ClipboardList size={16} /> },
  { key: 'template', label: 'Template Laporan', href: '/dashboard/lkh-generator/template', icon: <BookTemplate size={16} /> },
  { key: 'catatan', label: 'Catatan Manual', href: '/dashboard/lkh-generator/catatan', icon: <StickyNote size={16} /> },
  { key: 'riwayat', label: 'Riwayat LKH', href: '/dashboard/lkh-generator/riwayat', icon: <History size={16} /> },
  { key: 'laporan', label: 'Laporan & Ekspor', href: '/dashboard/lkh-generator/laporan', icon: <FileSpreadsheet size={16} /> },
  { key: 'pengaturan', label: 'Pengaturan LKH', href: '/dashboard/lkh-generator/pengaturan', icon: <SettingsIcon size={16} /> },
  { key: 'bantuan', label: 'Bantuan & FAQ', href: '/dashboard/lkh-generator/bantuan', icon: <HelpCircle size={16} /> },
];

const GURU_WALI_SUB_ITEMS: SubMenuItem[] = [
  { key: 'dashboard', label: 'Dashboard Guru Wali', href: '/dashboard/guru-wali', exact: true, icon: <LayoutDashboard size={16} /> },
  { key: 'murid', label: 'Murid Dampingan', href: '/dashboard/guru-wali/murid', icon: <Users size={16} /> },
  { key: 'jurnal', label: 'Jurnal & Jadwal', href: '/dashboard/guru-wali/jurnal', icon: <NotebookPen size={16} /> },
  { key: 'perkembangan', label: 'Target PDP & Monitoring', href: '/dashboard/guru-wali/perkembangan', icon: <Sparkles size={16} /> },
  { key: 'studi-lanjut', label: 'Studi Lanjut & Karier', href: '/dashboard/guru-wali/studi-lanjut', icon: <GraduationCap size={16} /> },
  { key: 'portofolio', label: 'Portofolio & Kelulusan', href: '/dashboard/guru-wali/portofolio', icon: <Trophy size={16} /> },
  { key: 'laporan', label: 'Laporan Guru Wali', href: '/dashboard/guru-wali/laporan', icon: <FileSpreadsheet size={16} /> },
  { key: 'pengaturan', label: 'Penetapan & Mapping', href: '/dashboard/guru-wali/pengaturan', icon: <SettingsIcon size={16} />, roles: ['admin', 'operator', 'kepala_madrasah', 'wakil_kepala'] },
];

export function getVisibleSubItems(item: MenuItemConfig, userRole?: string): SubMenuItem[] {
  if (!item.subItems || item.subItems.length === 0) return [];
  return item.subItems.filter((sub) => {
    if (sub.excludeRoles && userRole && sub.excludeRoles.includes(userRole)) return false;
    return !sub.roles || (userRole ? sub.roles.includes(userRole) : false);
  });
}

// All menu items definition with their route paths, descriptions and icons
export const ALL_MENU_ITEMS: MenuItemConfig[] = [
  {
    key: 'overview',
    label: 'Overview',
    desc: 'Monitor kelas real-time, KPI madrasah & aktivitas',
    href: '/dashboard',
    exact: true,
    icon: <Home size={16} />,
    group: 'main',
  },
  {
    key: 'academic-periods',
    label: 'Tahun Ajaran & Semester',
    desc: 'Master periode aktif, semester, kode NIS & transisi tahun pelajaran',
    href: '/dashboard/academic-periods',
    icon: <CalendarRange size={16} />,
    group: 'master',
    subItems: [
      { key: 'periods', label: 'Periode & Semester', href: '/dashboard/academic-periods', exact: true, icon: <Calendar size={16} /> },
      { key: 'transition', label: 'Transisi & Kenaikan Kelas', href: '/dashboard/academic-periods/transition', icon: <RefreshCw size={16} /> },
    ],
  },
  {
    key: 'classes',
    label: 'Kelas & Rombel',
    desc: 'Manajemen rombongan belajar, wali kelas & jurusan',
    href: '/dashboard/students/classes',
    icon: <LayoutGrid size={16} />,
    group: 'main',
  },
  {
    key: 'guru-wali',
    label: 'Guru Wali',
    desc: 'Pendampingan potensi, target PDP, jurnal & perencanaan studi murid (X–XII)',
    href: '/dashboard/guru-wali',
    icon: <Compass size={16} />,
    group: 'main',
    subItems: GURU_WALI_SUB_ITEMS,
  },
  {
    key: 'wali-kelas',
    label: 'Wali Kelas',
    desc: 'Kelas binaan, EWS siswa, koreksi absensi H+3, pengurus & pembinaan',
    href: '/dashboard/wali-kelas',
    icon: <Users size={16} />,
    group: 'main',
  },
  {
    key: 'guru-piket',
    label: 'Guru Piket',
    desc: 'Operasional harian, QR keterlambatan, izin keluar, kelas kosong & buku tamu',
    href: '/dashboard/guru-piket',
    icon: <DoorOpen size={16} />,
    group: 'main',
  },
  {
    key: 'bimbingan-konseling',
    label: 'Bimbingan Konseling',
    desc: 'Inbox rujukan, sesi konseling privat, home visit, psikotes & penerimaan PT',
    href: '/dashboard/bimbingan-konseling',
    icon: <HeartHandshake size={16} />,
    group: 'main',
  },
  {
    key: 'kesiswaan-bk',
    label: 'Supervisi Kesiswaan',
    desc: 'Penetapan SP Kamad, koreksi >H+3, kamus poin, petugas & kebijakan privasi',
    href: '/dashboard/kesiswaan-bk',
    icon: <ShieldAlert size={16} />,
    group: 'main',
  },
  {
    key: 'news',
    label: 'Manajemen Berita',
    desc: 'Kelola publikasi berita & artikel portal informasi madrasah',
    href: '/dashboard/news',
    icon: <Newspaper size={16} />,
    group: 'main',
  },
  {
    key: 'gallery',
    label: 'Galeri Sekolah',
    desc: 'Foto kegiatan & arsip visual madrasah',
    href: '/dashboard/gallery',
    icon: <ImageIcon size={16} />,
    group: 'main',
  },
  {
    key: 'calendar',
    label: 'Jadwal Kegiatan Madrasah',
    desc: 'Agenda semester, ujian & hari libur madrasah',
    href: '/dashboard/calendar',
    icon: <Calendar size={16} />,
    group: 'main',
  },
  {
    key: 'teacher-duties',
    label: 'Jadwal Tugas Guru',
    desc: 'Jadwal piket, tugas tambahan & jam mengajar guru',
    href: '/dashboard/teacher-duties',
    icon: <ClipboardList size={16} />,
    group: 'main',
  },
  {
    key: 'student-card',
    label: 'Kartu Pelajar',
    desc: 'Desain & cetak massal kartu pelajar QR',
    href: '/dashboard/student-card',
    icon: <CreditCard size={16} />,
    group: 'main',
    subItems: STUDENT_CARD_SUB_ITEMS,
  },
  {
    key: 'employees',
    label: 'Data Pegawai',
    desc: 'Direktori GTK, NIP & status kepegawaian',
    href: '/dashboard/employees',
    icon: <UserSquare2 size={16} />,
    group: 'main',
  },
  {
    key: 'subjects',
    label: 'Mata Pelajaran',
    desc: 'Daftar mapel aktif per kurikulum & jurusan',
    href: '/dashboard/subjects',
    icon: <BookOpen size={16} />,
    group: 'master',
  },
  {
    key: 'attendance',
    label: 'Presensi Siswa',
    desc: 'Scanner QR, input manual, rekap harian & pengingat',
    href: '/dashboard/attendance',
    icon: <QrCode size={16} />,
    group: 'main',
  },
  {
    key: 'presensi-kegiatan',
    label: 'Presensi Kegiatan',
    desc: 'Presensi GPS geofence + selfie langsung kegiatan dinas luar',
    href: '/dashboard/presensi-kegiatan',
    icon: <MapPin size={16} />,
    group: 'main',
  },
  {
    key: 'jurnal',
    label: 'Jurnal Mengajar',
    desc: 'Catat materi KBM berbasis jadwal real-time guru',
    href: '/dashboard/jurnal',
    icon: <NotebookPen size={16} />,
    group: 'main',
  },
  {
    key: 'lkh-generator',
    label: 'LKH Generator',
    desc: 'Laporan Kinerja Harian terintegrasi jadwal, agenda, tugas & offline PWA',
    href: '/dashboard/lkh-generator',
    icon: <FileCheck2 size={16} />,
    group: 'main',
    subItems: LKH_SUB_ITEMS,
  },
  {
    key: 'kbm',
    label: 'Pembagian Tugas KBM',
    desc: 'Distribusi jam mengajar, jadwal & tugas tambahan',
    href: '/dashboard/kbm',
    icon: <ClipboardList size={16} />,
    group: 'main',
    subItems: [
      { key: 'dashboard', label: 'Dashboard', href: '/dashboard/kbm', exact: true, icon: <BarChart3 size={16} /> },
      { key: 'distribusi', label: 'Distribusi Jam', href: '/dashboard/kbm/distribusi', icon: <BookOpen size={16} /> },
      { key: 'tugas', label: 'Tugas Tambahan', href: '/dashboard/kbm/tugas', icon: <Users size={16} /> },
      { key: 'jadwal', label: 'Jadwal', href: '/dashboard/kbm/jadwal', icon: <Calendar size={16} /> },
      { key: 'settings', label: 'Pengaturan', href: '/dashboard/kbm/settings', icon: <SettingsIcon size={16} /> },
    ],
  },
  {
    key: 'rapor',
    label: 'e-Nilai',
    desc: 'Input nilai sumatif, tujuan pembelajaran & konfigurasi rapor',
    href: '/dashboard/rapor',
    icon: <FileSpreadsheet size={16} />,
    group: 'main',
    subItems: [
      { key: 'input-nilai', label: 'Input Nilai Sumatif', href: '/dashboard/rapor', exact: true, icon: <FileSpreadsheet size={16} /> },
      { key: 'tp', label: 'Tujuan Pembelajaran', href: '/dashboard/rapor/tp', icon: <BookOpen size={16} /> },
      { key: 'config', label: 'Konfigurasi Bobot', href: '/dashboard/rapor/config', icon: <SettingsIcon size={16} /> },
    ],
  },
  {
    key: 'nis',
    label: 'Manajemen NIS',
    desc: 'Penomoran NIS terpusat, batch & tahun ajaran',
    href: '/dashboard/nis',
    icon: <Hash size={16} />,
    group: 'main',
    subItems: [
      { key: 'records', label: 'Bank Data NIS', href: '/dashboard/nis', exact: true, icon: <Hash size={16} /> },
      { key: 'batch', label: 'Generate Batch', href: '/dashboard/nis/batch', icon: <Users size={16} /> },
      { key: 'single', label: 'Entri Satuan', href: '/dashboard/nis/single', icon: <UserIcon size={16} /> },
    ],
  },
  {
    key: 'students',
    label: 'Manajemen Siswa & Buku Induk',
    desc: 'Buku induk, kelas/rombel, QR portal & data mandiri',
    href: '/dashboard/students',
    exact: true,
    icon: <Users size={16} />,
    group: 'main',
  },
  {
    key: 'alumni',
    label: 'Data Alumni',
    desc: 'Direktori alumni, tracer study & pengaturan alumni',
    href: '/dashboard/alumni',
    icon: <GraduationCap size={16} />,
    group: 'main',
    subItems: [
      { key: 'overview', label: 'Overview', href: '/dashboard/alumni', exact: true, icon: <LayoutDashboard size={16} /> },
      { key: 'directory', label: 'Daftar Alumni', href: '/dashboard/alumni/directory', icon: <Users size={16} /> },
      { key: 'tracer-study', label: 'Tracer Study', href: '/dashboard/alumni/tracer-study', icon: <ClipboardList size={16} /> },
      { key: 'settings', label: 'Pengaturan', href: '/dashboard/alumni/settings', icon: <SettingsIcon size={16} /> },
    ],
  },
  {
    key: 'mutasi',
    label: 'Data Mutasi',
    desc: 'Mutasi masuk, mutasi keluar, mutasi internal & laporan',
    href: '/dashboard/mutasi',
    icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.172-2.828l-6.536-6.536"/><path d="M12 13.7a4 4 0 0 1 1.172-2.828l6.536-6.536"/></svg>,
    group: 'main',
    subItems: [
      { key: 'overview', label: 'Overview', href: '/dashboard/mutasi', exact: true, icon: <LayoutDashboard size={16} /> },
      { key: 'directory', label: 'Daftar Siswa', href: '/dashboard/mutasi/directory', icon: <Users size={16} /> },
      { key: 'masuk', label: 'Mutasi Masuk', href: '/dashboard/mutasi/masuk', icon: <ArrowDownToLine size={16} /> },
      { key: 'keluar', label: 'Mutasi Keluar', href: '/dashboard/mutasi/keluar', icon: <ArrowUpFromLine size={16} /> },
      { key: 'internal', label: 'Mutasi Internal', href: '/dashboard/mutasi/internal', icon: <RefreshCw size={16} /> },
      { key: 'pegawai', label: 'Mutasi Pegawai (GTK)', href: '/dashboard/mutasi/pegawai', icon: <UserCheck size={16} /> },
      { key: 'laporan', label: 'Laporan', href: '/dashboard/mutasi/laporan', icon: <FileText size={16} /> },
    ],
  },

  {
    key: 'e-office',
    label: 'Korespondensi Dinas',
    desc: 'Penomoran surat otomatis, arsip keluar/masuk & disposisi',
    href: '/dashboard/e-office',
    icon: <FileText size={16} />,
    group: 'main',
  },
  {
    key: 'exams',
    label: 'Manajemen Ujian',
    desc: 'Master ujian, jadwal, pengawas, ruang, kartu & berita acara',
    href: '/dashboard/exams',
    icon: <ClipboardCheck size={16} />,
    group: 'main',
    subItems: EXAMS_SUB_ITEMS,
  },
  {
    key: 'ppdb',
    label: 'PMB / SIMPMB',
    desc: 'Pendaftaran peserta didik baru, verifikasi & seleksi',
    href: '/dashboard/ppdb',
    icon: <GraduationCap size={16} />,
    group: 'main',
    subItems: [
      { key: 'overview', label: 'Overview', href: '/dashboard/ppdb', exact: true, icon: <BarChart3 size={16} /> },
      { key: 'pendaftar', label: 'Data Pendaftar', href: '/dashboard/ppdb/pendaftar', icon: <Users size={16} /> },
      { key: 'daftar_ulang', label: 'Daftar Ulang', href: '/dashboard/ppdb/daftar_ulang', icon: <ClipboardList size={16} /> },
      { key: 'seleksi', label: 'Seleksi & Pengumuman', href: '/dashboard/ppdb/seleksi', icon: <Trophy size={16} /> },
      { key: 'konfigurasi', label: 'Konfigurasi', href: '/dashboard/ppdb/konfigurasi', icon: <SettingsIcon size={16} /> },
    ],
  },
  {
    key: 'penilaian-pmb',
    label: 'Penilaian PMB',
    desc: 'Input skor tes wawancara, BTQ & akademik calon siswa',
    href: '/dashboard/ppdb/penilaian',
    icon: <Star size={16} />,
    group: 'main',
  },
  {
    key: 'ijazah',
    label: 'Pengolahan Ijazah',
    desc: 'Pendataan ijazah per rombel, semester, validasi & ekspor',
    href: '/dashboard/ijazah',
    icon: <BookOpen size={16} />,
    group: 'main',
    subItems: [
      { key: 'students', label: 'Data Siswa XII', href: '/dashboard/ijazah', exact: true, icon: <Users size={16} /> },
      { key: 'settings', label: 'Pengaturan & Mapel', href: '/dashboard/ijazah/settings', icon: <SettingsIcon size={16} />, excludeRoles: ['wali_kelas'] },
      { key: 'global', label: 'Semester 1-2', href: '/dashboard/ijazah/global', icon: <BookOpen size={16} /> },
      { key: 'rombel', label: 'Per Rombel', href: '/dashboard/ijazah/rombel', icon: <FileSpreadsheet size={16} /> },
      { key: 'export', label: 'Ekspor Leger', href: '/dashboard/ijazah/export', icon: <FileText size={16} /> },
    ],
  },
  {
    key: 'komite',
    label: 'Keuangan Komite',
    desc: 'Tagihan DSPT/SPP, Kasir Daftar Ulang, Wali Kelas, Arus Kas 8 SNP & BKU',
    href: '/dashboard/komite',
    icon: <Wallet size={16} />,
    group: 'main',
    subItems: [
      { key: 'dashboard', label: 'Dashboard Komite', href: '/dashboard/komite', exact: true, icon: <LayoutDashboard size={16} /> },
      { key: 'tagihan', label: 'Tagihan DSPT & SPP', href: '/dashboard/komite/tagihan', icon: <Wallet size={16} /> },
      { key: 'kasir', label: 'Kasir Daftar Ulang', href: '/dashboard/komite/kasir', icon: <CreditCard size={16} /> },
      { key: 'transaksi', label: 'Pembayaran Siswa', href: '/dashboard/komite/transaksi', icon: <ScrollText size={16} /> },
      { key: 'arus_kas', label: 'Arus Kas & SNP', href: '/dashboard/komite/arus_kas', icon: <BarChart3 size={16} /> },
      { key: 'laporan', label: 'Laporan & BKU', href: '/dashboard/komite/laporan', icon: <FileSpreadsheet size={16} /> },
      { key: 'pengaturan', label: 'Pengaturan Komite', href: '/dashboard/komite/pengaturan', icon: <SettingsIcon size={16} /> },
    ],
  },
  {
    key: 'ptsp',
    label: 'Pusat Layanan',
    desc: 'Pelayanan terpadu satu pintu, loket & antrean tiket',
    href: '/dashboard/services',
    icon: <MessageSquare size={16} />,
    group: 'main',
  },
  {
    key: 'contacts',
    label: 'Pesan Kontak',
    desc: 'Kotak masuk pesan masyarakat & orang tua',
    href: '/dashboard/contacts',
    icon: <MessageSquare size={16} />,
    group: 'main',
  },
  {
    key: 'announcements',
    label: 'Popup Pengumuman',
    desc: 'Siaran pengumuman penting di portal & aplikasi',
    href: '/dashboard/announcements',
    icon: <Megaphone size={16} />,
    group: 'main',
  },
  {
    key: 'downloads',
    label: 'Unduhan',
    desc: 'Dokumen & berkas publik untuk diunduh',
    href: '/dashboard/downloads',
    icon: <Download size={16} />,
    group: 'main',
  },
  {
    key: 'pages',
    label: 'Manajemen Halaman',
    desc: 'Editor halaman statis website & portal dinamis',
    href: '/dashboard/pages',
    icon: <FileText size={16} />,
    group: 'system',
  },
  {
    key: 'menus',
    label: 'Manajemen Menu',
    desc: 'Susunan navigasi situs resmi madrasah',
    href: '/dashboard/menus',
    icon: <ListTree size={16} />,
    group: 'system',
  },
  {
    key: 'settings',
    label: 'Pengaturan Sistem',
    desc: 'Identitas madrasah, logo & kop surat, sosmed & sistem',
    href: '/dashboard/settings',
    icon: <SettingsIcon size={16} />,
    group: 'system',
    subItems: [
      { key: 'identity', label: 'Identitas Madrasah', href: '/dashboard/settings', exact: true, icon: <Home size={16} /> },
      { key: 'logo', label: 'Logo & Kop Dokumen', href: '/dashboard/settings/logo', icon: <ImageIcon size={16} /> },
      { key: 'social', label: 'Media Sosial', href: '/dashboard/settings/social', icon: <Globe size={16} /> },
      { key: 'map', label: 'Lokasi & Peta', href: '/dashboard/settings/map', icon: <MapPin size={16} /> },
      { key: 'links', label: 'Website Terkait', href: '/dashboard/settings/links', icon: <Link size={16} /> },
      { key: 'system', label: 'Pengaturan Sistem', href: '/dashboard/settings/system', icon: <Wrench size={16} /> },
    ],
  },
  {
    key: 'users',
    label: 'Manajemen Users',
    desc: 'Akun pegawai/siswa, hak akses menu, audit log & sesi aktif',
    href: '/dashboard/users',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
    ),
    group: 'system',
    subItems: [
      { key: 'list', label: 'Daftar Pengguna', href: '/dashboard/users', exact: true, icon: <Users size={16} /> },
      { key: 'registrations', label: 'Persetujuan Akun', href: '/dashboard/users/registrations', icon: <UserCheck size={16} /> },
      { key: 'permissions', label: 'Hak Akses Menu', href: '/dashboard/users/permissions', icon: <Lock size={16} /> },
      { key: 'audit', label: 'Audit Log', href: '/dashboard/users/audit', icon: <ScrollText size={16} /> },
      { key: 'sessions', label: 'Sessions Aktif', href: '/dashboard/users/sessions', icon: <Monitor size={16} /> },
    ],
  },
  {
    key: 'updates',
    label: 'Pusat Update',
    desc: 'Versi rilis Web, PWA & Android APK',
    href: '/dashboard/updates',
    icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>,
    group: 'system',
  },
  {
    key: 'integrations',
    label: 'Integrasi API',
    desc: 'Integrasi GTK, EMIS & layanan eksternal',
    href: '/dashboard/integrations',
    icon: <Plug size={16} />,
    group: 'system',
  },
  {
    key: 'wa-settings',
    label: 'Pengaturan WhatsApp',
    desc: 'Notifikasi WA otomatis presensi & info orang tua',
    href: '/dashboard/wa',
    icon: <MessageSquare size={16} />,
    group: 'system',
  },
];

// ── Colorful icon backgrounds for mobile bottom-sheet grid & Overview quick actions ──
export const MENU_ICON_COLORS: Record<string, { bg: string; text: string }> = {
  '__website__':         { bg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600',       text: 'text-white' },
  'website':             { bg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-blue-600',       text: 'text-white' },
  'overview':            { bg: 'bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600',     text: 'text-white' },
  'news':                { bg: 'bg-gradient-to-br from-orange-400 to-orange-500',              text: 'text-white' },
  'gallery':             { bg: 'bg-gradient-to-br from-pink-400 to-rose-500',                 text: 'text-white' },
  'calendar':            { bg: 'bg-gradient-to-br from-red-400 to-red-500',                   text: 'text-white' },
  'teacher-duties':      { bg: 'bg-gradient-to-br from-cyan-500 to-blue-600',                 text: 'text-white' },
  'student-card':        { bg: 'bg-gradient-to-br from-cyan-400 to-cyan-500',                 text: 'text-white' },
  'employees':           { bg: 'bg-gradient-to-br from-teal-400 to-teal-500',                 text: 'text-white' },
  'attendance':          { bg: 'bg-gradient-to-br from-violet-400 via-purple-500 to-indigo-600', text: 'text-white' },
  'presensi-kegiatan':   { bg: 'bg-gradient-to-br from-rose-400 via-rose-500 to-red-600',     text: 'text-white' },
  'jurnal':              { bg: 'bg-gradient-to-br from-amber-400 via-orange-500 to-orange-600', text: 'text-white' },
  'lkh-generator':       { bg: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600', text: 'text-white' },
  'kbm':                 { bg: 'bg-gradient-to-br from-amber-500 to-orange-500',              text: 'text-white' },
  'rapor':               { bg: 'bg-gradient-to-br from-emerald-500 to-teal-600',              text: 'text-white' },
  'subjects':            { bg: 'bg-gradient-to-br from-red-500 to-rose-600',                  text: 'text-white' },
  'nis':                 { bg: 'bg-gradient-to-br from-violet-400 to-violet-500',             text: 'text-white' },
  'students':            { bg: 'bg-gradient-to-br from-indigo-400 to-indigo-500',             text: 'text-white' },
  'buku-induk':          { bg: 'bg-gradient-to-br from-blue-400 to-cyan-500',                 text: 'text-white' },
  'classes':             { bg: 'bg-gradient-to-br from-purple-400 to-indigo-500',             text: 'text-white' },
  'e-office':            { bg: 'bg-gradient-to-br from-amber-400 to-amber-500',               text: 'text-white' },
  'exams':               { bg: 'bg-gradient-to-br from-purple-500 to-purple-600',             text: 'text-white' },
  'ppdb':                { bg: 'bg-gradient-to-br from-sky-400 to-sky-500',                   text: 'text-white' },
  'penilaian-pmb':       { bg: 'bg-gradient-to-br from-yellow-400 to-amber-500',              text: 'text-white' },
  'ijazah':              { bg: 'bg-gradient-to-br from-fuchsia-400 to-fuchsia-500',           text: 'text-white' },
  'ptsp':                { bg: 'bg-gradient-to-br from-blue-400 to-indigo-500',               text: 'text-white' },
  'contacts':            { bg: 'bg-gradient-to-br from-green-400 to-emerald-500',             text: 'text-white' },
  'announcements':       { bg: 'bg-gradient-to-br from-amber-400 to-orange-500',              text: 'text-white' },
  'alumni':              { bg: 'bg-gradient-to-br from-blue-400 to-indigo-500',               text: 'text-white' },
  'mutasi':              { bg: 'bg-gradient-to-br from-rose-400 to-red-500',                  text: 'text-white' },
  // Data Master
  'academic-periods':    { bg: 'bg-gradient-to-br from-emerald-500 to-teal-600',              text: 'text-white' },
  // System
  'pages':               { bg: 'bg-gradient-to-br from-slate-400 to-slate-500',               text: 'text-white' },
  'menus':               { bg: 'bg-gradient-to-br from-stone-400 to-stone-500',               text: 'text-white' },
  'settings':            { bg: 'bg-gradient-to-br from-gray-500 to-gray-600',                 text: 'text-white' },
  'users':               { bg: 'bg-gradient-to-br from-blue-500 to-indigo-600',               text: 'text-white' },
  'updates':             { bg: 'bg-gradient-to-br from-emerald-500 to-teal-600',              text: 'text-white' },
  'downloads':           { bg: 'bg-gradient-to-br from-sky-500 to-blue-600',                   text: 'text-white' },
  'integrations':        { bg: 'bg-gradient-to-br from-purple-500 to-indigo-600',             text: 'text-white' },
  'wa-settings':         { bg: 'bg-gradient-to-br from-emerald-500 to-green-600',              text: 'text-white' },
  'komite':              { bg: 'bg-gradient-to-br from-emerald-500 to-teal-700',              text: 'text-white' },
  'wali-kelas':          { bg: 'bg-gradient-to-br from-emerald-500 to-green-700',             text: 'text-white' },
  'guru-piket':          { bg: 'bg-gradient-to-br from-amber-500 to-orange-600',              text: 'text-white' },
  'bimbingan-konseling': { bg: 'bg-gradient-to-br from-teal-600 to-indigo-700',                text: 'text-white' },
  'kesiswaan-bk':        { bg: 'bg-gradient-to-br from-slate-700 to-emerald-800',             text: 'text-white' },
  'guru-wali':           { bg: 'bg-gradient-to-br from-indigo-400 via-indigo-500 to-teal-600', text: 'text-white' },
  'semua':               { bg: 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 dark:from-slate-500 dark:via-slate-600 dark:to-slate-800', text: 'text-white' },
  '__more__':            { bg: 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 dark:from-slate-500 dark:via-slate-600 dark:to-slate-800', text: 'text-white' },
};

// Map route segments to menu keys for route protection
export const ROUTE_TO_MENU_KEY: Record<string, string> = {
  '': 'overview',
  'news': 'news',
  'calendar': 'calendar',
  'teacher-duties': 'teacher-duties',
  'student-card': 'student-card',
  'gallery': 'gallery',
  'contacts': 'contacts',
  'pages': 'pages',
  'services': 'ptsp',
  'menus': 'menus',
  'e-office': 'e-office',
  'settings': 'settings',
  'users': 'users',
  'updates': 'updates',
  'students': 'students',
  'buku-induk': 'students',
  'ijazah': 'ijazah',
  'nis': 'nis',
  'academic-periods': 'academic-periods',
  'subjects': 'subjects',
  'employees': 'employees',
  'attendance': 'attendance',
  'presensi-kegiatan': 'presensi-kegiatan',
  'jurnal': 'jurnal',
  'lkh-generator': 'lkh-generator',
  'kbm': 'kbm',
  'komite': 'komite',
  'wali-kelas': 'wali-kelas',
  'guru-piket': 'guru-piket',
  'bimbingan-konseling': 'bimbingan-konseling',
  'kesiswaan-bk': 'kesiswaan-bk',
  'guru-wali': 'guru-wali',
  'rapor': 'rapor',
  'alumni': 'alumni',
  'mutasi': 'mutasi',
  'exams': 'exams',
  'ppdb': 'ppdb',
  'ppdb/penilaian': 'penilaian-pmb',
  'announcements': 'announcements',
  'downloads': 'downloads',
  'integrations': 'integrations',
  'wa': 'wa-settings',
};

// ── Sidebar category system ──
export type MenuCategory = 'app-master' | 'data-master' | 'mutasi-pmb' | 'alumni' | 'app-dashboard' | 'administrator';

export interface SidebarCategoryDef {
  key: MenuCategory;
  label: string;
  icon: React.ReactNode;
}

export const SIDEBAR_CATEGORIES: SidebarCategoryDef[] = [
  { key: 'app-master', label: 'APP MASTER', icon: <Home size={18} /> },
  { key: 'data-master', label: 'DATA MASTER', icon: <Database size={18} /> },
  { key: 'mutasi-pmb', label: 'MUTASI DAN PMB', icon: <ArrowLeftRight size={18} /> },
  { key: 'alumni', label: 'ALUMNI', icon: <GraduationCap size={18} /> },
  { key: 'app-dashboard', label: 'APP DASHBOARD', icon: <LayoutGrid size={18} /> },
  { key: 'administrator', label: 'ADMINISTRATOR', icon: <Shield size={18} /> },
];

export const MENU_CATEGORY_MAP: Record<string, MenuCategory> = {
  'overview': 'app-master',
  'academic-periods': 'data-master',
  'classes': 'data-master',
  'news': 'app-dashboard',
  'gallery': 'app-dashboard',
  'calendar': 'app-dashboard',
  'teacher-duties': 'data-master',
  'student-card': 'app-dashboard',
  'employees': 'data-master',
  'attendance': 'app-dashboard',
  'presensi-kegiatan': 'app-dashboard',
  'jurnal': 'app-dashboard',
  'lkh-generator': 'app-dashboard',
  'komite': 'app-dashboard',
  'wali-kelas': 'app-dashboard',
  'guru-piket': 'app-dashboard',
  'bimbingan-konseling': 'app-dashboard',
  'kesiswaan-bk': 'app-dashboard',
  'guru-wali': 'app-dashboard',
  'kbm': 'data-master',
  'rapor': 'app-dashboard',
  'subjects': 'data-master',
  'nis': 'data-master',
  'students': 'data-master',
  'alumni': 'alumni',
  'mutasi': 'mutasi-pmb',
  'e-office': 'app-dashboard',
  'exams': 'app-dashboard',
  'ppdb': 'mutasi-pmb',
  'penilaian-pmb': 'mutasi-pmb',
  'ijazah': 'app-dashboard',
  'ptsp': 'app-dashboard',
  'contacts': 'app-dashboard',
  'announcements': 'app-dashboard',
  'pages': 'administrator',
  'menus': 'administrator',
  'settings': 'administrator',
  'users': 'administrator',
  'updates': 'administrator',
  'downloads': 'app-dashboard',
  'integrations': 'administrator',
  'wa-settings': 'administrator',
};

// ── Sub-App Configurations for Contextual Sidebar ──
export interface SubAppItem {
  key: string;
  label: string;
  path: string;
  exact?: boolean;
  icon: React.ReactNode;
  roles?: string[];
}

export interface SubAppConfig {
  label: string;
  menuKey: string;
  icon: React.ReactNode;
  basePath: string;
  items: SubAppItem[];
}

export const SUB_APP_CONFIGS: SubAppConfig[] = [
  {
    label: 'KARTU PELAJAR',
    menuKey: 'student-card',
    icon: <CreditCard size={18} />,
    basePath: '/dashboard/student-card',
    items: STUDENT_CARD_SUB_ITEMS.map(({ href, ...rest }) => ({ ...rest, path: href })),
  },
  {
    label: 'MANAJEMEN UJIAN',
    menuKey: 'exams',
    icon: <ClipboardCheck size={18} />,
    basePath: '/dashboard/exams',
    items: EXAMS_SUB_ITEMS.map(({ href, ...rest }) => ({ ...rest, path: href })),
  },
  {
    label: 'LKH GENERATOR',
    menuKey: 'lkh-generator',
    icon: <FileCheck2 size={18} />,
    basePath: '/dashboard/lkh-generator',
    items: LKH_SUB_ITEMS.map(({ href, ...rest }) => ({ ...rest, path: href })),
  },
  {
    label: 'GURU WALI',
    menuKey: 'guru-wali',
    icon: <Compass size={18} />,
    basePath: '/dashboard/guru-wali',
    items: GURU_WALI_SUB_ITEMS.map(({ href, ...rest }) => ({ ...rest, path: href })),
  },
];

// ── Role-Based Mobile Bottom Bar Tabs (max 4 primary + 'menu' = 5 tabs) ──
// All staff roles share unified core tabs (Beranda, Jurnal, LKH Gen, Presensi + Semua),
// while guru_wali, guru_bk, & orang_tua keep dedicated role tabs.
export const ROLE_BOTTOM_BAR_KEYS: Record<string, string[]> = {
  admin: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  kepala_madrasah: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  wakil_kepala: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  guru: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  guru_bk: ['overview', 'bimbingan-konseling', 'jurnal', 'lkh-generator'],
  guru_wali: ['overview', 'guru-wali', 'jurnal', 'lkh-generator'],
  wali_kelas: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  kepala_tu: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  pegawai_tu: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  operator: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  pembina_ekstra: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  kepala_unit: ['overview', 'jurnal', 'lkh-generator', 'attendance'],
  orang_tua: ['overview', 'calendar', 'announcements', 'contacts'],
};

// ── Uniform Tactile 3D Dock icon styles for mobile BottomNav (Option 1) ──
export interface BottomNav3DStyle {
  gradient: string;
  glow: string;
  activeGlow: string;
  activeText: string;
  indicatorBg: string;
}

export const BOTTOM_NAV_3D_STYLES: Record<string, BottomNav3DStyle> = {
  overview: {
    gradient: 'bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(37,99,235,0.42)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(37,99,235,0.52)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-blue-600 dark:text-sky-400',
    indicatorBg: 'bg-blue-600 dark:bg-sky-400',
  },
  jurnal: {
    gradient: 'bg-gradient-to-br from-amber-400 via-orange-500 to-orange-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(249,115,22,0.42)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(249,115,22,0.52)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-orange-600 dark:text-amber-400',
    indicatorBg: 'bg-orange-600 dark:bg-amber-400',
  },
  'lkh-generator': {
    gradient: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(13,148,136,0.45)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(13,148,136,0.55)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-emerald-700 dark:text-emerald-400',
    indicatorBg: 'bg-emerald-600 dark:bg-emerald-400',
  },
  attendance: {
    gradient: 'bg-gradient-to-br from-violet-400 via-purple-500 to-indigo-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(124,58,237,0.42)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(124,58,237,0.52)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-violet-700 dark:text-violet-400',
    indicatorBg: 'bg-violet-600 dark:bg-violet-400',
  },
  'guru-wali': {
    gradient: 'bg-gradient-to-br from-indigo-400 via-indigo-500 to-teal-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(79,70,229,0.42)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(79,70,229,0.52)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-indigo-700 dark:text-indigo-400',
    indicatorBg: 'bg-indigo-600 dark:bg-indigo-400',
  },
  'bimbingan-konseling': {
    gradient: 'bg-gradient-to-br from-teal-500 via-cyan-600 to-indigo-600',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(13,148,136,0.42)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.58),inset_0_-3px_0_rgba(0,0,0,0.22),0_8px_16px_-3px_rgba(13,148,136,0.52)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-teal-700 dark:text-teal-400',
    indicatorBg: 'bg-teal-600 dark:bg-teal-400',
  },
  semua: {
    gradient: 'bg-gradient-to-br from-slate-600 via-slate-700 to-slate-900 dark:from-slate-500 dark:via-slate-600 dark:to-slate-800',
    glow: 'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.42),inset_0_-2.5px_0_rgba(0,0,0,0.26),0_4px_10px_-2px_rgba(51,65,85,0.4)]',
    activeGlow: 'shadow-[inset_0_2px_1.5px_rgba(255,255,255,0.5),inset_0_-3px_0_rgba(0,0,0,0.28),0_8px_16px_-3px_rgba(51,65,85,0.5)] ring-2 ring-white dark:ring-[#121D18]',
    activeText: 'text-slate-800 dark:text-slate-200',
    indicatorBg: 'bg-slate-700 dark:bg-slate-300',
  },
};

export const TACTILE_ICON_3D_BASE =
  'shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.48),inset_0_-2.5px_0_rgba(0,0,0,0.2),0_4px_10px_-2px_rgba(15,23,42,0.22)]';

/**
 * Mengembalikan kelas Tactile 3D (gradien, warna ikon, dan bevel shadow) yang konsisten
 * antara BottomNav, Drawer "Semua", dan Menu Pintas Overview.
 */
export function getMenuTactileTileProps(menuKey: string): {
  bg: string;
  text: string;
  shadow: string;
} {
  const bottomStyle = BOTTOM_NAV_3D_STYLES[menuKey];
  const colorCfg = MENU_ICON_COLORS[menuKey];
  return {
    bg: bottomStyle?.gradient || colorCfg?.bg || 'bg-gradient-to-br from-emerald-500 to-teal-600',
    text: colorCfg?.text || 'text-white',
    shadow: bottomStyle?.glow || TACTILE_ICON_3D_BASE,
  };
}

// ── Mobile Menu Sections for Searchable Launcher ──
export const MOBILE_MENU_SECTIONS = [
  { title: 'App Master & Layanan', keys: ['overview', 'guru-wali', 'wali-kelas', 'guru-piket', 'bimbingan-konseling', 'kesiswaan-bk', 'komite', 'lkh-generator', 'ptsp', 'e-office', 'teacher-duties'] },
  { title: 'Akademik & Presensi', keys: ['jurnal', 'attendance', 'presensi-kegiatan', 'kbm', 'rapor', 'exams', 'subjects'] },
  { title: 'Kesiswaan & Master Data', keys: ['academic-periods', 'students', 'classes', 'student-card', 'nis', 'employees'] },
  { title: 'Mutasi, PMB & Alumni', keys: ['ppdb', 'penilaian-pmb', 'mutasi', 'ijazah', 'alumni'] },
  { title: 'Portal & Publikasi', keys: ['news', 'announcements', 'calendar', 'gallery', 'downloads', 'contacts', 'pages', 'menus'] },
  { title: 'Sistem & Administrator', keys: ['users', 'settings', 'wa-settings', 'integrations', 'updates'] },
];
