import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  BookOpenCheck,
  Brain,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Globe,
  GraduationCap,
  Hash,
  HeartHandshake,
  HelpCircle,
  Home,
  Image as ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  ListTree,
  Lock,
  Mail,
  Megaphone,
  MessageSquare,
  MessageSquareText,
  Newspaper,
  NotebookPen,
  PieChart,
  Plug,
  Printer,
  QrCode,
  ReceiptText,
  RefreshCw,
  ScanLine,
  ScrollText,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  TrendingUp,
  UserCheck,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react';

export interface FeatureCardItem {
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface ModuleDetailItem {
  title: string;
  description: string;
  icon: LucideIcon;
}

export interface ModuleGroupItem {
  id: string;
  title: string;
  subtitle: string;
  modules: ModuleDetailItem[];
}

export const STAFF_FEATURES: FeatureCardItem[] = [
  {
    title: 'Akademik, Kelas, dan Pembelajaran',
    description:
      'Dashboard, data siswa, kelas, plotting, pembagian tugas KBM & jadwal, pusat akademik, kalender pendidikan, jurnal mengajar, agenda kelas/guru, absensi QR, nilai harian, e-Nilai/Rapor, tahfidz, RPPM, CKH, dan dokumen TPG tersedia untuk alur kerja harian.',
    icon: GraduationCap,
  },
  {
    title: 'Kesiswaan, BK, dan Pendampingan',
    description:
      'Kelas binaan, riwayat dan koreksi absensi, perizinan, kedisiplinan, monitoring kedisiplinan, BK, psikotes, TKA, dan penerimaan PT berada dalam satu ruang koordinasi.',
    icon: UsersRound,
  },
  {
    title: 'Administrasi, HR, dan Koordinasi',
    description:
      'Guru dan pegawai, penugasan, monitoring penugasan, rapat, korespondensi dinas (E-Office) & surat keluar, PPL, buku tamu, jadwal tugas guru/piket, monitoring agenda, dan analitik membantu pekerjaan lintas unit.',
    icon: ClipboardList,
  },
  {
    title: 'Keuangan Komite dan Kas',
    description:
      'Daftar ulang, riwayat transaksi, DSPT, tunggakan SPP, export Excel, kas keluar, laporan keuangan, dan pengaturan komite tersedia untuk petugas berwenang.',
    icon: PieChart,
  },
  {
    title: 'Sistem, Notifikasi, dan WhatsApp',
    description:
      'Pengaturan aplikasi, manajemen fitur & hak akses role, audit log, integrasi API, broadcast, notifikasi terjadwal, pusat update, dan pengiriman WhatsApp mendukung operasional digital madrasah.',
    icon: Settings,
  },
  {
    title: 'Layanan Orang Tua dari Dashboard',
    description:
      'Akun NISN & cetak kartu QR login orang tua, pengumuman orang tua, notifikasi WhatsApp presensi real-time, dan kotak saran orang tua bisa dikelola dari dashboard, tersambung dengan Portal Orang Tua.',
    icon: Megaphone,
  },
  {
    title: 'Ujian, Ijazah, Mutasi, Alumni & NIS',
    description:
      'Manajemen ujian terpadu (jadwal inline, rotasi pengawas, kartu peserta/login, berita acara, denah duduk), pengolahan ijazah, bank data NIS, mutasi siswa, serta direktori dan tracer study alumni.',
    icon: ClipboardCheck,
  },
  {
    title: 'Publikasi Website, Kartu Pelajar & PTSP',
    description:
      'Manajemen berita, galeri sekolah, popup pengumuman, pusat unduhan, pesan kontak, cetak batch kartu pelajar, serta layanan satu pintu (PTSP) dan survei IKM.',
    icon: Globe,
  },
];

export const PARENT_FEATURES: FeatureCardItem[] = [
  {
    title: 'Beranda Profil Siswa',
    description:
      'Orang tua melihat identitas anak, kelas, NISN, ringkasan cepat, kontak wali kelas, serta tombol koordinasi WhatsApp.',
    icon: Home,
  },
  {
    title: 'Pengumuman Sekolah',
    description:
      'Orang tua menerima informasi resmi yang ditargetkan untuk semua wali murid, angkatan, atau kelas tertentu.',
    icon: BellRing,
  },
  {
    title: 'Jadwal Kelas Harian',
    description:
      'Jadwal pelajaran Senin sampai Sabtu tampil per jam, termasuk guru pengampu, status hari ini, libur, atau pengecualian KBM.',
    icon: CalendarCheck2,
  },
  {
    title: 'Kehadiran dan Kedisiplinan',
    description:
      'Ringkasan hadir, izin, sakit, alfa, catatan terbaru, poin pelanggaran, level pendampingan, dan tindak lanjut sekolah dapat dipantau.',
    icon: BookOpenCheck,
  },
  {
    title: 'Akademik dan Nilai Semester',
    description:
      'Rata-rata akademik dan nilai semester dapat dibuka sampai rincian mata pelajaran saat data nilai tersedia.',
    icon: GraduationCap,
  },
  {
    title: 'Keuangan DSPT dan SPP',
    description:
      'Portal menampilkan target, pembayaran, diskon, sisa DSPT, tunggakan SPP lama, status tagihan, dan riwayat pembayaran.',
    icon: Wallet,
  },
  {
    title: 'Pembayaran QRIS / Transfer',
    description:
      'Orang tua dapat memilih nominal DSPT, memakai QRIS atau rekening aktif, mencatat pembayaran, lalu mengupload bukti.',
    icon: QrCode,
  },
  {
    title: 'Kuitansi dan Bukti Bayar',
    description:
      'Bukti yang masuk bisa dipantau statusnya, dan kuitansi dapat dibuka setelah pembayaran diverifikasi komite.',
    icon: ReceiptText,
  },
  {
    title: 'Notifikasi dan Pemanggilan',
    description:
      'Peringatan penting, tindak lanjut BK, pemanggilan orang tua, dan respons hadir atau penjadwalan ulang tampil di portal.',
    icon: ShieldAlert,
  },
  {
    title: 'Kotak Saran Orang Tua',
    description:
      'Orang tua dapat mengirim saran berdasarkan kategori, melihat riwayat, dan memantau status tindak lanjut sekolah.',
    icon: MessageSquareText,
  },
  {
    title: 'Panduan Halaman',
    description:
      'Tour bantuan tersedia per tab agar orang tua mudah memahami bagian beranda, jadwal, kehadiran, nilai, keuangan, dan saran.',
    icon: HelpCircle,
  },
  {
    title: 'Login NISN & Kartu Akses QR',
    description:
      'Wali murid dapat masuk langsung memakai NISN anak atau scan QR pada Kartu Akses Portal Ortu tanpa harus membuat email, lengkap dengan fitur ganti password mandiri.',
    icon: ScanLine,
  },
  {
    title: 'Jurnal Kelas & Tren Kehadiran',
    description:
      'Orang tua dapat melihat riwayat materi jurnal mengajar guru di kelas anak serta grafik tren kehadiran bulanan selama 6 bulan terakhir.',
    icon: TrendingUp,
  },
  {
    title: 'Multi-Anak & Notifikasi Real-Time',
    description:
      'Satu akun dapat menautkan beberapa anak sekaligus serta mengatur preferensi notifikasi kehadiran otomatis via Email dan WhatsApp.',
    icon: Bell,
  },
];

export const MODULE_GROUPS: ModuleGroupItem[] = [
  {
    id: 'pramubakti',
    title: 'Pramubakti',
    subtitle: 'Kelompok modul dashboard pegawai MANDALOTIM App.',
    modules: [
      {
        title: 'Pelaporan Pramubakti',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: ClipboardList,
      },
      {
        title: 'Monitoring Pramubakti',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Activity,
      },
      {
        title: 'Pengaturan Pramubakti',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Settings,
      },
    ],
  },
  {
    id: 'data-master',
    title: 'Data Master',
    subtitle: 'Fondasi data madrasah: siswa, NIS, guru/pegawai, kelas, mapel, dan plotting.',
    modules: [
      {
        title: 'Siswa',
        description:
          'Tempat menyimpan data siswa secara lengkap, mulai dari biodata, foto, buku induk, tahun masuk, import Excel, promosi massal, akun orang tua, sampai status siswa aktif atau keluar.',
        icon: Users,
      },
      {
        title: 'Guru & Pegawai',
        description:
          'Mengelola akun guru dan pegawai, termasuk data profil, role akses, reset password, import data, dan foto pegawai.',
        icon: UserCheck,
      },
      {
        title: 'Kelas',
        description:
          'Membantu mengatur rombel, wali kelas, anggota kelas, mapel per kelas, perpindahan siswa, kelas binaan BK, sampai blanko absensi yang siap dicetak.',
        icon: LayoutGrid,
      },
      {
        title: 'Mata Pelajaran',
        description:
          'Mengelola master mata pelajaran, kode mapel, kelompok kurikulum, dan pemetaan pengajar di madrasah.',
        icon: BookOpen,
      },
      {
        title: 'Manajemen NIS',
        description:
          'Bank Data NIS lengkap dengan generator batch otomatis per tahun ajaran, entri satuan, riwayat aktivitas, dan penarikan NIS siswa.',
        icon: Hash,
      },
      {
        title: 'Identitas Sekolah',
        description:
          'Mengatur identitas resmi madrasah, NPSN, pimpinan, tahun aktif, serta logo dan kop dokumen resmi.',
        icon: Building2,
      },
      {
        title: 'Plotting & Kenaikan',
        description:
          'Ruang kerja untuk menyusun siswa baru, penjurusan, pembagian kelas, plotting massal, dan proses kelulusan dengan lebih tertib.',
        icon: Layers,
      },
      {
        title: 'Master Ekstrakurikuler',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Sparkles,
      },
      {
        title: 'PMB / SIMPMB (Penerimaan Baru)',
        description:
          'Penerimaan murid baru terintegrasi: pendaftaran online, data pendaftar, penilaian PMB, seleksi & pengumuman, daftar ulang, hingga verifikasi QR bukti kelulusan.',
        icon: GraduationCap,
      },
    ],
  },
  {
    id: 'tugas-harian-guru',
    title: 'Tugas Harian Guru & KBM',
    subtitle: 'Pembagian KBM, jurnal mengajar, agenda, dokumen kerja, absensi, e-Nilai, dan penugasan guru.',
    modules: [
      {
        title: 'Pembagian Tugas KBM',
        description:
          'Dashboard KBM, distribusi jam mengajar per guru/mapel, tugas tambahan, generator jadwal kelas otomatis, dan pengaturan pola jam KBM.',
        icon: FolderKanban,
      },
      {
        title: 'Jurnal Mengajar',
        description:
          'Guru mencatat jurnal mengajar harian per sesi dan materi pembelajaran lengkap dengan riwayat, rekap, monitoring kelas, serta batas waktu pengisian.',
        icon: NotebookPen,
      },
      {
        title: 'Agenda Guru',
        description:
          'Guru mencatat agenda mengajar dan materi pembelajaran, sementara guru piket dapat mengisi agenda piket harian.',
        icon: CalendarCheck2,
      },
      {
        title: 'Catatan Siswa',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: FileText,
      },
      {
        title: 'Agenda Kelas',
        description:
          'TU dapat memeriksa dan mencetak agenda kelas harian atau bulanan sesuai format resmi dengan data agenda guru dan absensi siswa.',
        icon: BookOpenCheck,
      },
      {
        title: 'CKH Generator',
        description:
          'Menyusun catatan kinerja harian pegawai dari template, agenda, tugas, dan catatan manual untuk kebutuhan administrasi kerja.',
        icon: ClipboardCheck,
      },
      {
        title: 'RPPM Generator',
        description:
          'Membantu guru membuat RPPM dari data pembelajaran dan mencetak dokumen rencana pembelajaran mingguan.',
        icon: ScrollText,
      },
      {
        title: 'Absensi Siswa',
        description:
          'Guru & petugas piket dapat scan QR/barcode kamera atau scanner publik, input manual, mengisi absensi per sesi dengan dukungan mode offline auto-sync, serta mengunduh laporan PDF dan Excel.',
        icon: QrCode,
      },
      {
        title: 'Nilai Harian',
        description:
          'Guru bisa membuat sesi penilaian, mengisi nilai siswa, mengatur KKM, dan melihat rata-rata nilai harian per kelas.',
        icon: Award,
      },
      {
        title: 'e-Nilai / Rapor',
        description:
          'Pengelolaan tujuan pembelajaran (TP), input nilai sumatif siswa, serta konfigurasi bobot penilaian rapor digital.',
        icon: FileSpreadsheet,
      },
      {
        title: 'Penugasan',
        description:
          'Memudahkan guru atau pegawai mendelegasikan tugas, menerima tugas masuk, dan melihat pekerjaan yang sudah dikirim.',
        icon: Briefcase,
      },
      {
        title: 'Ekstrakurikuler',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Compass,
      },
    ],
  },
  {
    id: 'ujian-mutasi-ijazah-alumni',
    title: 'Ujian, Mutasi, Ijazah & Alumni',
    subtitle: 'Manajemen ujian, kartu pelajar, pengolahan ijazah, data mutasi, dan alumni MANDALOTIM App.',
    modules: [
      {
        title: 'Manajemen Ujian',
        description:
          'Pengelolaan master ujian, inline editing jadwal, rotasi pengawas (Latin Square), ruang & peserta, cetak kartu peserta/login/ID pegawai, berita acara, pakta integritas, daftar hadir, format nilai, dan denah duduk.',
        icon: ClipboardCheck,
      },
      {
        title: 'Kartu Pelajar',
        description:
          'Preview kartu, edit identitas siswa, pengaturan layout & template kartu, cetak batch massal, riwayat cetak, hingga layanan cetak kartu pelajar mandiri.',
        icon: CreditCard,
      },
      {
        title: 'Pengolahan Ijazah',
        description:
          'Mengelola data siswa kelas XII, pengaturan mapel ijazah, nilai semester 1–2, rekap per rombel, dan ekspor leger nilai ijazah.',
        icon: Award,
      },
      {
        title: 'Data Mutasi',
        description:
          'Mengelola overview, daftar siswa mutasi, mutasi masuk, mutasi keluar, mutasi internal antar kelas, dan laporan mutasi.',
        icon: ArrowLeftRight,
      },
      {
        title: 'Data Alumni & Tracer Study',
        description:
          'Direktori alumni publik, survei Tracer Study lulusan, analitik sebaran alumni, dan pengaturan portal alumni.',
        icon: GraduationCap,
      },
      {
        title: 'Update Data Mandiri Siswa',
        description:
          'Tautan layanan mandiri bagi siswa dan wali untuk memperbarui biodata dan data kontak secara aman dan terstruktur.',
        icon: CheckCircle2,
      },
    ],
  },
  {
    id: 'monitoring-akademik',
    title: 'Monitoring Akademik',
    subtitle: 'Pusat akademik, kalender pendidikan, jadwal tugas guru, dan analitik akademik.',
    modules: [
      {
        title: 'Pusat Akademik',
        description:
          'Pusat pengaturan mapel, guru mengajar, jadwal kelas, jadwal guru, import jadwal ASC, dan pembagian guru piket bergilir.',
        icon: Database,
      },
      {
        title: 'Kalender Pendidikan',
        description:
          'Mengelola kalender pendidikan, jadwal kegiatan madrasah, hari efektif, libur, sumber kalender resmi, pengecualian KBM, serta cetak kalender akademik.',
        icon: CalendarDays,
      },
      {
        title: 'Jadwal Tugas Guru',
        description:
          'Mengatur dan menampilkan jadwal tugas guru seperti pembina upacara, petugas piket, dan kegiatan imtaq per tahun ajaran.',
        icon: Calendar,
      },
      {
        title: 'Analitik Akademik',
        description:
          'Membantu membaca data nilai untuk kebutuhan ranking, kelulusan, SNBP, SPAN, ijazah, dan ekspor hasil analisis.',
        icon: BarChart3,
      },
      {
        title: 'Insight & Verifikasi Siswa',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: TrendingUp,
      },
    ],
  },
  {
    id: 'monitoring-rekap',
    title: 'Monitoring & Rekap',
    subtitle: 'Monitoring agenda, penugasan, kedisiplinan, absensi, dan nilai.',
    modules: [
      {
        title: 'Monitoring Agenda',
        description:
          'Pimpinan dan admin dapat memantau agenda guru, rekap kehadiran mengajar, agenda piket, serta mencetak laporan.',
        icon: ListChecks,
      },
      {
        title: 'Audit Akses Agenda',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: ShieldCheck,
      },
      {
        title: 'Monitoring Penugasan',
        description:
          'Menampilkan pekerjaan yang sedang didelegasikan, siapa pengirimnya, siapa penerimanya, dan bagaimana statusnya.',
        icon: FolderKanban,
      },
      {
        title: 'Rekap Absensi',
        description:
          'Menyajikan rekap kehadiran siswa agar wali kelas, TU, wakamad, dan pimpinan bisa melihat kondisi absensi dengan cepat.',
        icon: ClipboardList,
      },
      {
        title: 'Rekap Nilai',
        description:
          'Dipakai untuk memasukkan dan mengecek nilai akademik dari Excel, lalu melihat rekap nilai siswa dengan lebih rapi.',
        icon: FileSpreadsheet,
      },
    ],
  },
  {
    id: 'program-khusus',
    title: 'Program Khusus',
    subtitle: 'Program khusus madrasah seperti tahfidz.',
    modules: [
      {
        title: "Tahfidz Qur'an",
        description:
          'Mencatat perkembangan hafalan siswa, setoran ayat, nilai per juz, riwayat setoran, laporan, dan analitik program tahfidz.',
        icon: BookOpen,
      },
    ],
  },
  {
    id: 'kesiswaan-bk',
    title: 'Kesiswaan & BK',
    subtitle: 'Kelas binaan, izin, kedisiplinan, BK, psikotes, TKA, dan penerimaan PT.',
    modules: [
      {
        title: 'Kelas Binaan',
        description:
          'Wali kelas memantau siswa binaan, absensi, catatan, komunikasi orang tua, serta membuat pemanggilan atau tindak lanjut.',
        icon: UsersRound,
      },
      {
        title: 'Riwayat & Koreksi Absensi',
        description:
          'Wali kelas dapat melihat riwayat dan mengoreksi status akhir harian tanpa mengubah detail absensi asli yang disimpan guru.',
        icon: RefreshCw,
      },
      {
        title: 'Jadwal Guru Piket',
        description:
          'Mengatur siapa saja guru piket setiap hari dan shift, sehingga pencatatan piket harian punya dasar yang jelas.',
        icon: CalendarCheck2,
      },
      {
        title: 'Perizinan Siswa',
        description:
          'Mencatat izin siswa, baik tidak masuk, keluar, maupun izin di jam pelajaran, lengkap dengan alasan dan status kembali.',
        icon: FileText,
      },
      {
        title: 'Kedisiplinan',
        description:
          'Mencatat dan memantau riwayat pelanggaran, poin, sanksi, analitik risiko, kamus pelanggaran, dan tindak lanjut siswa.',
        icon: ShieldAlert,
      },
      {
        title: 'Surat Peringatan (SP)',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Mail,
      },
      {
        title: 'Bimbingan Konseling',
        description:
          'Guru BK dapat mengelola kelas binaan, topik bimbingan, rekaman masalah siswa, sesi konseling, home visit, dan tindak lanjut.',
        icon: HeartHandshake,
      },
      {
        title: 'Psikotes & Minat',
        description:
          'Mengelola hasil psikotes siswa seperti IQ, gaya belajar, bakat-minat, RIASEC, MBTI, dan rekomendasi jurusan.',
        icon: Brain,
      },
      {
        title: 'TKA',
        description:
          'Mengatur pilihan mapel TKA, mengimpor hasil tes, mencocokkan nama siswa, melihat daftar hasil, dan membaca analitik nilai.',
        icon: BarChart3,
      },
      {
        title: 'Penerimaan PT',
        description:
          'Mencatat siswa kelas 12 yang diterima di perguruan tinggi berdasarkan jalur, kampus, status, dan hasil import data.',
        icon: GraduationCap,
      },
    ],
  },
  {
    id: 'administrasi-hr',
    title: 'Administrasi, HR & Layanan',
    subtitle: 'E-Office, layanan satu pintu (PTSP), dokumen TPG, surat, rapat, PPL, dan buku tamu.',
    modules: [
      {
        title: 'Korespondensi Dinas (E-Office)',
        description:
          'Mengelola arsip surat masuk & surat keluar dinas, lembar disposisi, cetak disposisi resmi, dan ekspor rekap Excel.',
        icon: Mail,
      },
      {
        title: 'Pusat Layanan (PTSP)',
        description:
          'Sistem Aplikasi Layanan Satu Pintu (SALAM MANDA) untuk pengajuan tiket layanan publik madrasah dan pemantauan Indeks Kepuasan Masyarakat (IKM).',
        icon: MessageSquare,
      },
      {
        title: 'Cuti Guru',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: Calendar,
      },
      {
        title: 'Dokumen TPG',
        description:
          'Mengelola dokumen TPG, unggahan S36, periode dokumen, rekap pegawai, dan cetak CKH pendukung pencairan.',
        icon: FileText,
      },
      {
        title: 'Dokumentasi',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: ImageIcon,
      },
      {
        title: 'Surat Keluar',
        description:
          'Membuat dan menyimpan arsip surat keluar, seperti SPPD, surat tugas, keterangan aktif, pindah, undangan, dan surat lainnya.',
        icon: Printer,
      },
      {
        title: 'Undangan Rapat',
        description:
          'Membuat undangan rapat, memilih peserta, menerima konfirmasi kehadiran, mengirim ulang undangan, dan memberi pengingat.',
        icon: Users,
      },
      {
        title: 'Kelola PPL',
        description:
          'Menghubungkan guru PPL dengan guru utama dan mapel–kelas agar akses KBM PPL sesuai penugasan.',
        icon: UserCheck,
      },
      {
        title: 'Buku Tamu',
        description:
          'Mencatat kunjungan tamu individu atau instansi, termasuk foto, tujuan kunjungan, daftar tamu hari ini, dan monitoring kunjungan.',
        icon: BookOpenCheck,
      },
    ],
  },
  {
    id: 'publikasi-konten',
    title: 'Publikasi & Konten Informasi',
    subtitle: 'Berita, galeri sekolah, popup pengumuman, pusat unduhan, halaman, menu, dan kotak kontak.',
    modules: [
      {
        title: 'Manajemen Berita',
        description:
          'Menulis, mengedit, dan menerbitkan berita serta informasi kegiatan madrasah lengkap dengan unggahan gambar dan dokumen.',
        icon: Newspaper,
      },
      {
        title: 'Galeri Sekolah',
        description:
          'Mengelola album foto kegiatan dan dokumentasi resmi madrasah yang terhubung ke halaman publik.',
        icon: ImageIcon,
      },
      {
        title: 'Popup Pengumuman',
        description:
          'Mengatur banner atau popup pengumuman penting yang tampil otomatis kepada pengunjung dan pengguna aplikasi.',
        icon: Megaphone,
      },
      {
        title: 'Pusat Unduhan',
        description:
          'Mengelola berkas resmi, formulir, SK, dan dokumen publik yang dapat diunduh langsung oleh siswa, wali, dan masyarakat.',
        icon: Download,
      },
      {
        title: 'Manajemen Halaman & Menu',
        description:
          'Mengatur halaman konten dinamis beserta struktur menu navigasi yang tampil pada website resmi madrasah.',
        icon: ListTree,
      },
      {
        title: 'Pesan Kontak',
        description:
          'Menampung pesan, pertanyaan, dan masukan dari masyarakat melalui formulir kontak website.',
        icon: MessageSquareText,
      },
    ],
  },
  {
    id: 'komite',
    title: 'Komite',
    subtitle: 'Daftar ulang, transaksi, DSPT, SPP, export, kas keluar, laporan, dan pengaturan komite.',
    modules: [
      {
        title: 'Pengajuan & SPB',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: FileText,
      },
      {
        title: 'RAPBM',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: PieChart,
      },
      {
        title: 'Tagihan DSPT & SPP',
        description:
          'Mengelola DSPT dan tunggakan SPP terdahulu sebagai item tagihan terpisah dalam satu fitur.',
        icon: Wallet,
      },
      {
        title: 'Kasir Daftar Ulang',
        description:
          'Kasir untuk proses daftar ulang, pembayaran DSPT, pemberian diskon, transaksi, dan cetak kuitansi.',
        icon: CreditCard,
      },
      {
        title: 'Pembayaran Siswa',
        description:
          'Menampilkan riwayat seluruh transaksi keuangan dari berbagai sumber, diurutkan dari transaksi terbaru.',
        icon: ReceiptText,
      },
      {
        title: 'Arus Kas',
        description:
          'Mengelola arus kas DSPT, SPP, pemasukan manual, pengeluaran SNP, dan analitik keuangan.',
        icon: TrendingUp,
      },
      {
        title: 'Laporan & BKU',
        description:
          'Menyediakan laporan keuangan dari transaksi, tagihan, pembayaran, kas keluar, dan rekap dalam periode tertentu.',
        icon: BarChart3,
      },
      {
        title: 'Pengaturan Komite',
        description:
          'Mengatur rekening komite, QRIS, WhatsApp konfirmasi, dan metode pembayaran yang tampil di Portal Orang Tua.',
        icon: Settings,
      },
    ],
  },
  {
    id: 'sistem',
    title: 'Sistem, WhatsApp & Integrasi',
    subtitle: 'Pengaturan, hak akses, WhatsApp, akun QR ortu, API integrasi, broadcast, dan update.',
    modules: [
      {
        title: 'Pengaturan Aplikasi',
        description:
          'Tempat mengatur tahun ajaran, jurusan, pola jam pelajaran, tahun aktif, logo & kop dokumen, media sosial, peta lokasi, mode pemeliharaan, dan konfigurasi dasar aplikasi.',
        icon: Settings,
      },
      {
        title: 'Manajemen Users & Hak Akses',
        description:
          'Mengatur daftar pengguna, hak akses fitur tiap role, membuat role khusus, override akses user, audit log, active sessions, dan bottom nav mobile.',
        icon: Lock,
      },
      {
        title: 'Manajemen Fitur',
        description:
          'Mengatur fitur apa saja yang boleh diakses tiap role, membuat role khusus, override akses user, dan bottom nav mobile.',
        icon: Shield,
      },
      {
        title: 'Pengaturan WhatsApp',
        description:
          'Integrasi gateway WhatsApp (Fonnte) untuk notifikasi presensi anak real-time ke wali murid, template pesan kustom, log pengiriman, dan pemantauan cakupan nomor.',
        icon: MessageSquare,
      },
      {
        title: 'Akun & Kartu QR Orang Tua',
        description:
          'Generate massal akun NISN orang tua, reset password, ekspor akun ke Excel, dan cetak Kartu Login QR untuk Portal Orang Tua.',
        icon: KeyRound,
      },
      {
        title: 'Integrasi API',
        description:
          'Mengelola API Key untuk aplikasi pihak ketiga seperti mesin absensi fingerprint atau sistem perpustakaan.',
        icon: Plug,
      },
      {
        title: 'Pusat Update',
        description:
          'Pusat pembaruan versi aplikasi dan sinkronisasi PWA agar seluruh pengguna selalu menjalankan rilis terbaru.',
        icon: RefreshCw,
      },
      {
        title: 'Log Aktivitas',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: ScrollText,
      },
      {
        title: 'Broadcast',
        description:
          'Mengirim pengumuman atau broadcast ke pengguna tertentu melalui notifikasi aplikasi.',
        icon: Megaphone,
      },
      {
        title: 'Mobile App',
        description:
          'Aplikasi Android (APK) dan dukungan PWA dengan mode offline serta auto-sync untuk kemudahan penggunaan di lapangan.',
        icon: Smartphone,
      },
      {
        title: 'Pengumuman Ortu',
        description:
          'Membuat pengumuman untuk Portal Orang Tua dengan target semua wali, angkatan, atau kelas tertentu.',
        icon: BellRing,
      },
      {
        title: 'Kotak Saran Ortu',
        description:
          'Meninjau, memproses, dan menindaklanjuti saran yang dikirim orang tua melalui portal.',
        icon: MessageSquareText,
      },
      {
        title: 'Monitoring Login Ortu',
        description: 'Modul kerja MANDALOTIM App untuk mendukung operasional madrasah.',
        icon: QrCode,
      },
    ],
  },
  {
    id: 'lainnya',
    title: 'Lainnya',
    subtitle: 'Modul tambahan dashboard pegawai termasuk overview real-time dan ekspor keuangan.',
    modules: [
      {
        title: 'Dashboard',
        description:
          'Halaman awal untuk melihat ringkasan pekerjaan, monitor ruang kelas per jam pelajaran, grafik kehadiran mingguan, agenda mendatang, indeks IKM, pintasan menu, dan informasi penting sesuai peran pengguna.',
        icon: LayoutDashboard,
      },
      {
        title: 'DSPT & SPP Nonaktif',
        description:
          'View terpisah untuk keuangan siswa lulus, pindah, keluar, dan status nonaktif lainnya.',
        icon: Wallet,
      },
      {
        title: 'Export Excel',
        description:
          'Mengekspor data DSPT dan SPP ke Excel dengan pilihan kolom dan sumber data yang fleksibel.',
        icon: FileSpreadsheet,
      },
    ],
  },
];
