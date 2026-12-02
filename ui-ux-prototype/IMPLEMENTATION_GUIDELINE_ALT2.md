# Pedoman & Acuan Baku Implementasi UI/UX MandaApp — Alternatif 2: Modern Mobile App (*Manda Pocket*)

Dokumen ini adalah **konstitusi teknis dan acuan kerja resmi** untuk melaksanakan **Tahap 7 (Implementasi)** dan **Tahap 8 (Pengujian)** pada aplikasi utama MandaApp (`E:\Aantigravity\mandaapp`). Seluruh perubahan kode di `packages/ui` dan `apps/web` **wajib mengacu pada pedoman ini** agar tetap konsisten dengan desain terpilih (**Alternatif 2: Modern Mobile App**), hasil audit **Tahap 1**, serta **Design System v2** tanpa mengarang fitur baru atau merusak logika bisnis yang ada.

**Rujukan Visual & Token Resmi:**
- Prototype Alternatif 2: `ui-ux-prototype/alt2-modern-mobile-app/index.html`
- Design System v2: `ui-ux-prototype/design-system.html`
- Data Role & 34 Modul Baku: `ui-ux-prototype/shared/data.js`
- Ringkasan Audit Kode Sumber: `ui-ux-prototype/HANDOFF_AND_AUDIT.md`

---

## 1. Aturan Keras & Batasan Ruang Lingkup (Anti-Melenceng)

1. **Teknologi & Arsitektur Tetap:**
   - Tetap menggunakan **React 18.2**, **Vite 5.1.6**, **TailwindCSS 3.4.1**, **React Router 6.22.3**, **TanStack Query 5.90.21**, **Better Auth 1.5.4**, **Recharts 3.8.1**, **Sonner 2.0.7**, **Lucide React 0.344**, dan **Capacitor 6.2.1** (`apps/web/android`).
   - DILARANG mengganti framework, state library, atau membangun ulang arsitektur dari nol.
2. **Backend, Database, API & Logika Bisnis Tidak Disentuh:**
   - DILARANG mengubah skema database Drizzle/PostgreSQL, endpoint `apps/api`, mekanisme autentikasi (`/login`, OAuth Google, offline auth `offlineAuth.ts`, `/portal-ortu/login`, `/select-role`), guard otorisasi (`/users/role-permissions`), `ProtectedRoute`, maupun `apps/lapkin`.
   - Seluruh 34 menu utama, sub-aplikasi, 12 role, dan 12 rute cetak (`@media print` di `App.tsx`) wajib tetap berfungsi penuh.
   - DILARANG menambahkan fitur/menu fiktif atau menghapus fitur eksisting.
3. **Halaman Terlindungi — DILARANG DISENTUH / DIUBAH SAMA SEKALI:**
   Sesuai instruksi eksplisit pemilik proyek, halaman-halaman berikut **HARUS 100% TETAP ASLI (zero modification)**:
   - **Halaman Awal (`/`)**: `apps/web/src/pages/AppPortalHomePage.tsx`, `apps/web/src/pages/LandingPage.tsx`, dan komponen hero/portal publiknya.
   - **Halaman Login Pegawai (`/login` & alur pilih role)**: `apps/web/src/pages/LoginPage.tsx`, `apps/web/src/pages/SelectRolePage.tsx`, `apps/web/src/pages/NativeAuthCompletePage.tsx`.
   - **Halaman Orang Tua (`/portal-ortu/login` & `/portal-ortu`)**: `apps/web/src/pages/parent/ParentLoginPage.tsx` dan `apps/web/src/pages/parent/ParentPortal.tsx`.
   - **Lihat Detail Layanan & Halaman Layanan Publik**: `apps/web/src/components/FeaturesDetailDrawer.tsx`, `apps/web/src/data/appFeaturesData.ts`, `apps/web/src/pages/layanan/LayananPage.tsx`, `apps/web/src/pages/layanan/ServiceForm.tsx`, `apps/web/src/pages/layanan/ServicePageRoute.tsx`.
   - **Kebijakan Privasi (`/privacy`)**: `apps/web/src/pages/PrivacyPolicyPage.tsx`.
   - **Penghapusan Data (`/data-deletion`)**: `apps/web/src/pages/DataDeletionPage.tsx`.
   - **Website Publik & Komponen `@mandaapp/ui` Publik**: `mandaweb` (`mandualotim.sch.id`) serta `apps/web-public` (`HeroSection`, `Header`, `Footer`, `NewsSection`, `GallerySection`, `QuickLinksSection`, `StatsSection`, `ContactSection`, `PrintableStudentCard`). Token & styling tema Manda Pocket pada `index.css` **wajib di-scope ke area dashboard** (tidak menimpa latar `html` global milik halaman publik/login/policy).
   - Perubahan pada atom `@mandaapp/ui` (`Button`, `Input`, `Modal`, `DataTable`, `Breadcrumbs`, `FloatingActionButton`, `Badge`, `Skeleton`) harus *backward-compatible* bagi pemanggil di luar `/dashboard`.
4. **Kepatuhan Cetak (`@media print`):**
   - Seluruh tampilan mobile chrome (Bottom Navigation, Contextual FAB, App Bar, Sheet Overlay) **wajib memakai `print:hidden`** dan tersembunyi otomatis saat mencetak Buku Induk, Rapor, Kartu Pelajar, Lembar Disposisi e-Office, Berita Acara Ujian, dan Kalender Akademik.

---

## 2. Spesifikasi Visual & Token "Manda Pocket" (Design System Alt 2)

Implementasi harus menyatukan **4 palet warna yang selama ini bertabrakan** di kode lama (`#2563EB`, `#188e63`, `teal-700`, `indigo-violet`, dan `#005032`) ke dalam satu sistem token terpusat di `apps/web/tailwind.config.js` dan `apps/web/src/index.css`:

### 2.1 Palet Warna & Token Semantik
| Token CSS | Light Mode | Dark Mode | Penggunaan Baku |
| :--- | :--- | :--- | :--- |
| `--mp-primary` | `#059669` | `#34D399` | Tombol utama (CTA), fokus input, ikon utama |
| `--mp-primary-hover` | `#047857` | `#10B981` | Hover / active state tombol utama |
| `--mp-pill-bg` | `#D1FAE5` | `rgba(52, 211, 153, 0.22)` | Indikator pill bottom nav aktif, rail aktif, tonal button |
| `--mp-pill-text` | `#065F46` | `#6EE7B7` | Teks & ikon di atas `--mp-pill-bg` |
| `--mp-hero-gradient` | `135deg, #065F46 → #059669 → #0D9488` | `135deg, #064E3B → #047857` | Greeting Hero Dashboard & Header Profil Detail Siswa |
| `--mp-canvas` | `#F2F6F4` | `#0A110E` | Latar belakang aplikasi |
| `--mp-surface` | `#FFFFFF` | `#121D18` | Card, Bottom Bar, App Bar, Modal/Bottom Sheet |
| `--mp-surface-tint` | `#EAF4EF` | `#182921` | List item tint, kartu jadwal, ringkasan metrik |
| `--mp-border` | `#DCE5E0` | `#273B31` | Border card, divider, input border |
| **Status: Hadir / Aktif / Tersimpan** | `#DCFCE7` / `#166534` | `rgba(16,185,129,0.2)` / `#6EE7B7` | Presensi Hadir, Siswa Aktif, Jurnal Tersimpan, Kelas Terisi |
| **Status: Terlambat / Pending / Belum** | `#FEF3C7` / `#92400E` | `rgba(245,158,11,0.2)` / `#FCD34D` | Terlambat, Tiket PTSP Pending, Belum Data Mandiri, Menunggu PMB |
| **Status: Alpa / Mutasi / Kosong** | `#FEE2E2` / `#991B1B` | `rgba(239,68,68,0.2)` / `#FCA5A5` | Alpa, Mutasi, Kelas Kosong, Hapus / Ditolak |
| **Status: Info / Lulus / Surat** | `#DBEAFE` / `#1E40AF` | `rgba(59,130,246,0.2)` / `#93C5FD` | Lulus, Terverifikasi, Nomor Surat e-Office, Sedang Berlangsung |

*(Catatan: Pengaturan `primary_color` di `DashboardSettings.tsx` tetap dipertahankan sebagai variabel opsional atau dipetakan aman agar tidak memutus kontrak `useSettings`.)*

### 2.2 Tipografi, Touch Target & Aturan Mobile (`320px+`)
1. **Zero Micro-Text `< 12px`:** Menghilangkan bertahap 762 temuan `text-[7px]`–`text-[10px]`. Ukuran minimum badge/label/navigasi di mobile adalah **`11.5px–12px`** (`text-xs`), teks tubuh **`14px`**, judul kartu **`15px–16px`**, judul halaman **`20px`**.
2. **Anti-Zoom Input Mobile:** Seluruh `<input>`, `<select>`, dan `<textarea>` menggunakan **`text-base md:text-sm` (`16px` di HP, `14px` di desktop)** dan tinggi minimal **`44px–48px` (`min-h-[44px]`)** untuk mencegah *auto-zoom* pada Safari/WebView iOS & Android.
3. **Touch Target Minimal `44×44px`:** Semua tombol aksi, ikon tutup modal, tombol navigasi jam pelajaran (`Monitor Kelas`), pagination, dan tab chip wajib memiliki tinggi/area sentuh minimal `44px` di layar `<768px`.
4. **Zero Hover-Only Actions:** DILARANG keras menggunakan `opacity-0 group-hover:opacity-100` (28 temuan audit). Di HP, aksi baris tabel diakses via tombol terlihat **`⋯` (`ActionSheet`)**; di desktop tetap terlihat jelas sebagai tombol teks/ikon kecil rapi.
5. **`tabular-nums` Wajib:** Seluruh NIS, NISN, NIK, No. KK, jam pelajaran, skor rapor, statistik, dan nomor surat Kemenag wajib memakai `tabular-nums`.
6. **Zero Horizontal Overflow Mulai `320px`:**
   - Setiap flex/grid child yang berpotensi lebar wajib memakai `min-w-0`.
   - Grid 3 status *Monitor Kelas* (`Terisi`, `Kosong`, `Total`) mengganti `w-24 shrink-0` menjadi **`grid grid-cols-3 gap-2`** agar muat sempurna di layar `320px`.
   - Elemen chip/filter horizontal wajib memakai pembungkus scroll lokal `overflow-x-auto no-scrollbar`, bukan memaksa `body` melebar.

---

## 3. Arsitektur UI & Komponen Baru Alternatif 2

### 3.1 App Shell (`DashboardLayout.tsx` + `menuConfig.tsx`)
1. **Top App Bar (Sticky `h-14`, `print:hidden`):**
   - Kiri: Tombol App Launcher / Menu (`44×44px`) + Logo & Nama Konteks Halaman Aktif + Tombol Kembali kontekstual di halaman detail/bersub-tab.
   - Kanan: Indikator Status Jaringan/Offline ringkas (hanya ikon status + tooltip/banner saat offline), Toggle Tema (Terang/Gelap), Avatar Profil & Info Role aktif (`44×44px` tap area).
2. **Role-Aware Material 3 Bottom Navigation (`md:hidden`, tinggi `70px + env(safe-area-inset-bottom)`):**
   - Menggunakan indikator kapsul aktif (`52×30px`, warna `--mp-pill-bg`) dan **dilarang meletakkan lingkaran FAB menonjol di tengah bottom nav** yang sering menabrak konten atau memutus keseragaman M3.
   - Tab disesuaikan **secara dinamis dengan `user.role` dan `canAccessMenu()`**:
     - `admin` / `kepala_madrasah`: `Beranda | Siswa | Presensi | e-Office | Semua`
     - `wakil_kepala`: `Beranda | KBM | Jurnal | Presensi | Semua`
     - `guru`: `Beranda | Jurnal | Presensi | e-Nilai | Semua`
     - `wali_kelas`: `Beranda | Jurnal | Presensi | Siswa | Semua`
     - `kepala_tu` / `pegawai_tu`: `Beranda | e-Office | Siswa | PTSP | Semua`
     - `operator`: `Beranda | Siswa | NIS | Pengguna | Semua`
     - `pembina_ekstra`: `Beranda | Siswa | Presensi | Kalender | Semua`
     - `kepala_unit`: `Beranda | PTSP | Presensi | e-Office | Semua`
     - `student`: `Beranda | Presensi | Kartu Pelajar | Kalender | Semua`
     - `orang_tua`: Memakai tampilan khusus `ParentPortal` yang selaras dengan Manda Pocket.
3. **Searchable App Launcher Drawer ("Semua Modul"):**
   - Menggantikan grid 4 kolom teks terpotong 2 kata.
   - Berisi: **Kolom Pencarian Cepat** atas 34 modul & sub-tabnya + seluruh kategori resmi di `menuConfig.tsx` (termasuk semua item `ADMINISTRATOR` seperti `users`, `settings`, `wa-settings`, `integrations`, `updates` yang sebelumnya tidak masuk `MOBILE_MENU_SECTIONS`), ditampilkan sebagai card-row dengan **ikon + judul penuh (tanpa dipotong 2 kata) + deskripsi singkat + sub-item chips** bila modul punya sub-tab.
4. **Desktop & Tablet Companion Rail (`hidden md:flex`):**
   - Lebar nyaman (`256px` terbuka / `76px` ciut).
   - **Perbaikan Tablet:** Sub-menu/kategori yang ciut dibuka via **tap/click popover**, BUKAN hover-only `group-hover/cat`.
5. **Contextual Thumb-Zone FAB (Single Primary Action):**
   - Posisi kanan bawah di atas bottom nav (`bottom-[84px] right-4 md:bottom-7 md:right-7`), menampilkan aksi primer layar aktif (mis. `+ Scan QR` di Beranda/Presensi, `+ Siswa Baru` di Data Siswa, `+ Isi Jurnal` di Jurnal, `+ Ambil Nomor` di e-Office).
   - Koordinasi wajib dengan `@mandaapp/ui/FloatingActionButton`: saat user berada di `/dashboard`, fitur utilitas pada `FloatingActionButton` lama (ganti tema, fullscreen, kembali ke beranda publik) dipindahkan ke menu Profil/App Bar agar tidak pernah ada **dua FAB bertumpukan** di layar HP.

### 3.2 Komponen Reusable Baru / Diperbarui
| Komponen | Lokasi Target | Peran Baku |
| :--- | :--- | :--- |
| **`ResponsiveDataView`** | `apps/web/src/components/mobile/ResponsiveDataView.tsx` (atau `@mandaapp/ui`) | Merender **Table** rapi di `md:` (`>=768px`) dan otomatis merender **Mobile Action Cards** dengan tombol `⋯` di `<768px`, lengkap dengan *Empty State* ramah & pagination berbahasa Indonesia (`Tampil 1–10 dari 1.248 data`). |
| **`BottomSheet` / `Modal.tsx`** | `packages/ui/src/components/Modal.tsx` | Di `<640px` tampil sebagai *slide-up Bottom Sheet* dengan drag handle, rounded top `24px`, max-height `90dvh`, padding aman `16px`, dan tombol tutup `44×44px`; di `>=640px` tampil sebagai modal terpusat dengan margin layar `p-4`. |
| **`ActionSheet`** | `apps/web/src/components/mobile/ActionSheet.tsx` | Menu aksi baris pada Mobile Card (`Lihat Profil`, `Edit Data`, `Cetak PDF/QR`, `Ubah Status`, `Hapus`). |
| **`ConfirmSheet`** | `apps/web/src/components/mobile/ConfirmSheet.tsx` | Pengganti terstandar untuk **108 pemanggilan `confirm()` / `alert()` native** di aplikasi utama. |
| **`ModuleHeaderChips`** | `apps/web/src/components/mobile/ModuleHeaderChips.tsx` | Sub-navigasi terpadu untuk halaman bersub-tab (`PPDB`, `Ujian`, `KBM`, `Rapor`, `Mutasi`, `Ijazah`, `Alumni`, `Users`, `Settings`), menggantikan header `md:hidden sticky top-0` yang duplikat di tiap modul. |

### 3.3 Pembersihan CSS Legacy (`apps/web/src/index.css`)
- Blok `COMPACT DASHBOARD GLOBAL OVERRIDES` (`apps/web/src/index.css` baris 148–317) yang memakai `!important` pada `.rounded-2xl`, `#main-content .p-6`, `div[role="dialog"]`, dan `button[title]` **wajib dilepas secara bertahap dan dihapus tuntas di Fase 7** setelah seluruh modul bermigrasi ke komponen standar, agar tidak menimpa komponen Design System Manda Pocket.

---

## 4. Rencana Implementasi Bertahap (Tahap 7 — Checklist Eksekusi)

> **Aturan Kerja Per Fase:** Setiap selesai 1 fase, wajib menjalankan `npm run build` di `apps/web` (`tsc && vite build`) dan `npm run lint` di `packages/ui` (`tsc --noEmit`) sebelum lanjut ke fase berikutnya.

- **Fase 0 — Backup & Garis Dasar (Wajib Sebelum Edit Kode):**
  1. Verifikasi status git di `e:\Aantigravity\mandaapp` dan buat branch kerja khusus: `feat/ui-alt2-mobile-app` + snapshot backup `backup/pre-ui-alt2` (serta salin file kritikal bila ada perubahan lokal belum ter-commit).
  2. Jalankan baseline `npm run build` di `apps/web` untuk memastikan kondisi awal bersih.
- **Fase 1 — Token Tema & Komponen Inti (`packages/ui` & Komponen Mobile Baru):**
  1. Daftarkan token Manda Pocket (Light & Dark) di `apps/web/tailwind.config.js` & `apps/web/src/index.css` secara non-destruktif terhadap halaman publik.
  2. Upgrade `Button.tsx`, `Input.tsx`, `Modal.tsx`, `Breadcrumbs.tsx` (`<Link>` SPA + mobile compact back-bar), dan `Badge.tsx` di `packages/ui/src/components/`.
  3. Buat `ResponsiveDataView.tsx`, `ActionSheet.tsx`, `ConfirmSheet.tsx`, dan `ModuleHeaderChips.tsx`.
- **Fase 2 — App Shell Dashboard (`DashboardLayout.tsx` & `menuConfig.tsx`):**
  1. *(Halaman `LoginPage`, `ParentLoginPage`, `SelectRolePage`, `AppPortalHomePage`, `PrivacyPolicyPage`, `DataDeletionPage`, dan `FeaturesDetailDrawer` TETAP TIDAK DISENTUH sesuai Aturan 1.3).*
  2. Upgrade `DashboardLayout.tsx` + `menuConfig.tsx`: App Bar atas sticky Manda Pocket, Role-Aware Material 3 Bottom Bar (`md:hidden`), Searchable App Launcher Drawer untuk seluruh 34 modul & sub-itemnya, Desktop/Tablet Click-safe Companion Rail, serta konsolidasi `FloatingActionButton` di `/dashboard`.
- **Fase 3 — Dashboard Utama (`DashboardOverview.tsx`, `DashboardCharts.tsx`, `TeacherDutiesPage.tsx`):**
  1. Refactor `DashboardOverview.tsx`: Hero Pocket Card, Horizontal Quick Action Carousel, perbaikan grid 3-kolom *Monitor Kelas* (zero overflow `320px`), kartu *Aktivitas / IKM / Agenda* bergaya Manda Pocket, serta `DashboardCharts.tsx` yang responsif.
  2. Refactor `TeacherDutiesPage.tsx` agar serasi dengan gaya Manda Pocket (`ParentPortal.tsx` TETAP TIDAK DISENTUH).
- **Fase 4 — Direktori Siswa, Buku Induk & Data Master:**
  1. Refactor `DashboardStudents.tsx`: ganti tabel 9-kolom & aksi `opacity-0` dengan `ResponsiveDataView`, Chip Filter Status, Bulk Action Bar aman di atas bottom nav, pagination Indonesia, dan *Floating Action* `+ Siswa Baru`.
  2. Refactor `AddStudentModal.tsx` (1.052 baris → dibagi section/komponen form lebih bersih dengan *Bottom Sheet* / *Full Mobile Form* + *Sticky Save Bar*) dan `StudentDetailPage.tsx` (Hero Profil Siswa, horizontal Chip Tabs 8 bagian, dan Sticky Action Footer `Cetak PDF` / `Edit`).
  3. Terapkan `ResponsiveDataView` & `ConfirmSheet` pada `ClassMajorView.tsx`, `DashboardEmployees.tsx`, `DashboardSubjects.tsx`, `DashboardNIS.tsx`, dan `DashboardStudentCard.tsx` (jaga rute cetak kartu tetap utuh!).
- **Fase 5 — Modul Operasional Harian Internal Dashboard (Presensi, Jurnal, e-Office, Admin Layanan):**
  1. `attendance/*` (`DashboardAttendance.tsx` & 4 tab; jaga scanner publik jika terpisah sesuai kebutuhan): Scanner QR mobile card, input NIS `48px` anti-zoom, log harian kartu/tabel, dan `ConfirmSheet` pengisian retroaktif (menggantikan `confirm()`).
  2. `jurnal/*` (`DashboardJurnal.tsx`, `JurnalHome.tsx`, 5 tab): harmonisasi warna `#005032` lama ke token Emerald Manda Pocket, pertahankan UX aksesibel `16px`, dan buka input jurnal lewat sheet/layar nyaman.
  3. `eoffice/*` (`EOfficePage.tsx`, `GenerateSuratModal.tsx`, dkk.): konversi modal surat ke Bottom Sheet adaptif, kartu ekspedisi Surat Keluar/Masuk di mobile dengan tombol salin nomor 1-tap, jaga `LembarDisposisiPrint.tsx`.
  4. `dashboard/DashboardServices.tsx` (halaman manajemen layanan internal di dalam `/dashboard`, sedangkan `LayananPage.tsx`, `ServiceForm.tsx`, & `FeaturesDetailDrawer.tsx` publik TETAP TIDAK DISENTUH).
- **Fase 6 — Sub-Aplikasi Kompleks & Modul Administrator:**
  1. Terapkan `ModuleHeaderChips` + `ResponsiveDataView` + `ConfirmSheet` pada: `ppdb/*` (`PPDBAdminPage.tsx`, dkk.), `exams/*` (`ExamManagementPage.tsx` + 8 tab; jaga 9 komponen `exams/print/*`), `kbm/*`, `rapor/*`, `mutasi/*`, `ijazah/*`, `alumni/*`.
  2. Rapikan modul Portal/CMS & Admin: `DashboardUsers.tsx` (1.451 baris → pecah per tab lebih bersih), `DashboardSettings.tsx` (termasuk perbaikan duplikat key `footer_credit_text` di baris 97–98), `DashboardNews.tsx`, `DashboardAnnouncements.tsx`, `DashboardCalendar.tsx`, `DashboardDownloads.tsx`, `DashboardGallery.tsx`, `DashboardContacts.tsx`, `DashboardPages.tsx`, `DashboardMenus.tsx`, `WaSettingsPage.tsx`, `IntegrationsPage.tsx`, `SystemUpdateCenter.tsx`.
- **Fase 7 — Pembersihan CSS Legacy & Verifikasi Akhir Build:**
  1. Cabut blok `COMPACT DASHBOARD GLOBAL OVERRIDES` di `index.css` baris 148–317 dan pastikan nol regresi visual.
  2. Jalankan penuh `tsc && vite build` pada `apps/web`, `tsc --noEmit` pada `packages/ui`, dan cek `apps/web-public` jika memakai komponen `@mandaapp/ui`.

---

## 5. Matriks Pengujian Wajib (Tahap 8 — Kriteria Selesai)

Implementasi **belum dinyatakan selesai** sebelum seluruh checklist berikut diuji dan lulus:

1. **Uji Responsivitas Multi-Layar:**
   - `320×660px` (Compact Smartphone), `375×812px` (Standard Smartphone), `768×1024px` (Tablet Portrait/Landscape), dan `1280×800px+` (Desktop).
   - Wajib **`scrollWidth <= innerWidth`**, nol tombol/label terpotong, nol dual-FAB bertumpukan, dan nyaman dengan satu tangan di HP.
2. **Uji Autentikasi, Session & Role (12 Peran):**
   - Verifikasi alur Login/Logout (Pegawai & Portal Ortu tetap bekerja normal tanpa gangguan dari pembaruan dashboard), serta uji perubahan tampilan Bottom Nav & izin menu pada minimal 4 role utama (`admin`, `guru`, `pegawai_tu`, `student`).
   - Pastikan seluruh halaman terlindungi (`/`, `/login`, `/portal-ortu/login`, `/portal-ortu`, `/layanan`, `/services/*`, *Lihat Detail Layanan*, `/privacy`, `/data-deletion`) tetap 100% asli tanpa perubahan tampilan maupun perilaku.
3. **Uji Fungsional & Alur Kerja Nyata:**
   - Dashboard *Monitor Kelas* ganti `Jam ke-X` + filter `Terisi/Kosong`.
   - Pencarian, filter, pilih massal, *ActionSheet `⋯`*, Tambah/Edit Buku Induk, Detail 8-tab, & Hapus (`ConfirmSheet`) di **Data Siswa**.
   - Simpan **Jurnal Mengajar**, scan/input **Presensi**, ambil nomor surat **e-Office**, buka tab **Manajemen Ujian** & **PMB**.
4. **Uji Mode Cetak & Tema:**
   - Print preview pada minimal 2 dokumen (`PrintDetailPeserta` / `LembarDisposisiPrint` / `PrintableStudentCard`) memastikan bottom nav & app bar tidak ikut tercetak.
   - Uji **Dark Mode** dan **Light Mode** di seluruh komponen baru untuk kontras teks yang terbaca jelas.
