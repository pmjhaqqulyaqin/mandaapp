# Audit UI/UX, Design System & Handoff Prototype — MandaApp

Dokumen ini dibuat sebagai **paket handoff lengkap** ke workspace **`E:\Aantigravity\mandaapp`** agar seluruh konteks, prompt awal, hasil audit **Tahap 1**, **Design System (Tahap 5)**, **3 Prototype Interaktif (Tahap 2–4)**, dan **Perbandingan & Rekomendasi (Tahap 6)** dapat langsung dilanjutkan dari jendela `mandaapp` tanpa mengulang dari awal.

---

## 1. Prompt Awal Pengguna (Verbatim)

> Bertindaklah sebagai Senior UI/UX Designer, Mobile App Designer, Frontend Developer, dan Software Architect.
>
> PROYEK: MandaApp  
> URL: https://app.mandualotim.sch.id/
>
> Saya ingin memperbarui tampilan MandaApp agar modern, menarik, intuitif, mudah dioperasikan, dan nyaman digunakan melalui smartphone. Aplikasi harus mobile-first dan responsif, tetapi tetap optimal di tablet dan desktop.
>
> TAHAP 1 — AUDIT: Periksa source code dan aplikasi melalui browser. Analisis framework, halaman login, dashboard, seluruh modul, menu, sidebar, tabel, formulir, modal, notifikasi, role pengguna, routing, dan alur kerja. Identifikasi masalah UI/UX, terutama halaman yang padat, navigasi membingungkan, tabel tidak responsif, tombol kecil, dan formulir yang sulit digunakan di HP. Jangan mengarang fitur yang tidak ditemukan.
>
> TAHAP 2 — TIGA ALTERNATIF DESAIN:
> 1. Modern Minimalist: bersih, sederhana, elegan, banyak ruang kosong yang proporsional.
> 2. Modern Mobile App: pengalaman seperti aplikasi Android modern, bottom navigation jika sesuai, card-based interface, drawer adaptif, tombol mudah dijangkau.
> 3. Professional Admin Dashboard: sidebar modern, informasi terorganisasi, statistik relevan, tabel dan formulir profesional.
> Ketiganya harus benar-benar berbeda secara visual dan disesuaikan dengan fitur nyata aplikasi.
>
> TAHAP 3 — PROTOTYPE: Buat prototype HTML/CSS/JavaScript atau teknologi yang sesuai. Tampilkan halaman login, dashboard, navigasi, daftar data, formulir, dan halaman detail. Sediakan versi smartphone dan desktop. Buat tombol, menu, dan navigasi yang dapat dicoba. Buat ketiga alternatif terpisah dan halaman untuk membandingkannya. Simpan dalam folder terpisah seperti /ui-ux-prototype/. Jangan menimpa aplikasi utama.
>
> TAHAP 4 — MOBILE DESIGN: Pastikan responsif pada layar mulai 320px, tablet, laptop, dan desktop. Perhatikan ukuran tombol, keterbacaan, navigasi, tabel, form, modal, dropdown, empty state, loading, feedback interaksi, aksesibilitas, dan performa.
>
> TAHAP 5 — DESIGN SYSTEM: Buat palet warna, tipografi, spacing, radius, shadow, ikon, tombol, input, card, tabel, modal, dan komponen reusable yang konsisten.
>
> TAHAP 6 — PERBANDINGAN: Buat tabel perbandingan ketiga alternatif berdasarkan estetika, kemudahan penggunaan, kenyamanan mobile, navigasi, keterbacaan, kesesuaian aplikasi administratif, dan kemudahan pemeliharaan. Berikan rekomendasi berdasarkan analisis.
>
> TAHAP 7 — IMPLEMENTASI: Jangan menerapkan desain ke aplikasi utama sebelum saya memilih dan menyetujuinya. Setelah persetujuan, implementasikan bertahap, backup terlebih dahulu, pertahankan backend, database, API, autentikasi, role, seluruh fitur, dan logika bisnis yang ada. Jangan mengganti framework atau menghapus fitur tanpa persetujuan.
>
> TAHAP 8 — PENGUJIAN: Uji berbagai ukuran layar, login, logout, navigasi, formulir, tabel, tombol, modal, CRUD, hak akses, dan seluruh fungsi lama. Pastikan tidak ada elemen terpotong atau keluar layar.
>
> BATASAN: Fokus hanya pada MandaApp di app.mandualotim.sch.id. Jangan mengganggu website publik mandualotim.sch.id. Jangan langsung mengubah aplikasi utama, jangan membangun ulang aplikasi, dan jangan mengubah database tanpa persetujuan.
>
> MULAI DENGAN AUDIT UI/UX, kemudian buat tiga alternatif desain dan prototype interaktif yang dapat saya lihat melalui browser. Untuk tahap pertama, hanya analisis, desain, dan prototype. Tunggu persetujuan saya sebelum implementasi.
>
> nanti sebelum saya memilih salah satunya perlihatkan saya bagaimana desain tersebut diterapkan pada halaman login, menu, tabel, formulir, detail data, dan halaman lainnya.

*(Catatan kredensial uji baca-saja yang diberikan user untuk live `https://app.mandualotim.sch.id/`: `admin@mandalotim.id` — hanya digunakan untuk inspeksi UI/UX apabila Chrome remote debugging aktif.)*

---

## 2. Ringkasan Audit Kode Sumber (`apps/web` & `packages/ui`)

- **Arsitektur & Stack:** Monorepo npm (`apps/web`, `apps/api`, `apps/lapkin`, `apps/web-public`, `packages/ui`). Frontend `@mandaapp/web` memakai React 18.2, Vite 5.1.6, TailwindCSS 3.4.1, React Router 6.22.3, TanStack Query 5.90.21, Better Auth 1.5.4, Recharts 3.8.1, Sonner 2.0.7, Lucide React 0.344, dan Capacitor 6.2.1 (`MAN2LOTIM-v1.3-debug.apk` & `v1.4`).
- **Skala Fitur Nyata:** 216 file `.tsx/.ts` di `apps/web/src`, 34 menu tingkat atas pada `src/layouts/menuConfig.tsx` dalam 6 kategori (`APP MASTER`, `DATA MASTER`, `MUTASI DAN PMB`, `ALUMNI`, `APP DASHBOARD`, `ADMINISTRATOR`), 12 role (`admin`, `kepala_madrasah`, `wakil_kepala`, `kepala_unit`, `wali_kelas`, `pembina_ekstra`, `guru`, `kepala_tu`, `pegawai_tu`, `operator`, `orang_tua`, `student`), Portal Orang Tua (`/portal-ortu`), dan 12 rute cetak.
- **Temuan Masalah UI/UX Utama:**
  1. **Konflik 4 sistem warna primer + CSS `!important` global:** `#2563EB` (`tailwind.config.js`), `#188e63` (`brand`), `teal-700` (`LoginPage.tsx`), `indigo-violet` (`DashboardOverview.tsx`), `#005032` (`index.css` Jurnal). `src/index.css` baris 204–316 melakukan override `!important` pada `select`, `input`, `button[title]`, dan `div[role="dialog"]`.
  2. **Navigasi Sidebar & Mobile Bottom Nav tidak sinkron / tidak ramah sentuh:**
     - Sidebar desktop ciut menggunakan *hover-only flyouts* (`group-hover/cat:block` di `DashboardLayout.tsx`).
     - Bottom nav mobile di `DashboardLayout.tsx` baris 813–882 meng-hardcode 5 menu (`Beranda`, `Jurnal`, `Menu`, `Presensi`, `e-Nilai`) tanpa filter role.
     - Grid drawer Menu HP baris 907–984 memotong nama menu menjadi 2 kata pertama pada ukuran `text-[10px]`, sementara menu Administrator tidak tercantum di `MOBILE_MENU_SECTIONS`.
     - Sub-aplikasi seperti `PPDBAdminPage.tsx`, `ExamManagementPage.tsx`, dan `DashboardUsers.tsx` membuat navigasi `md:hidden` terpisah di dalam konten.
  3. **Overflow di Layar `320px`:** Pada *Monitor Kelas* (`DashboardOverview.tsx` baris 233–277), tiga kartu status memakai lebar tetap `w-24 shrink-0` (`312px`) yang melampaui area konten bersih `256px` di layar `320px`.
  4. **Tabel Tidak Responsif & Aksi Tersembunyi:** Terdapat **111 `<table`** dibanding **75 `overflow-x-auto`**, dan `packages/ui/src/components/DataTable.tsx` belum memiliki tampilan kartu mobile. Pada `DashboardStudents.tsx` baris 414, tombol aksi baris disembunyikan via `opacity-0 group-hover:opacity-100`; teks pagination bercampur bahasa Inggris (`Showing 1-10 of ...`); plus **762 pemakaian teks mikro `7–10px`** dan **28 aksi hover-only** di seluruh codebase.
  5. **Formulir Gemuk, Modal & Dialog Native:** `PPDBAdminPage.tsx` (1.706 baris), `DashboardStudentCard.tsx` (1.554 baris), `DashboardUsers.tsx` (1.451 baris), `DashboardSettings.tsx` (1.195 baris), `StudentDetailPage.tsx` (1.145 baris), `AddStudentModal.tsx` (1.052 baris). `packages/ui/src/components/Modal.tsx` menempel ke tepi layar di mobile tanpa padding luar dan tombol tutup kecil. Terdapat **108 pemanggilan native `confirm()` / `alert()`**.

*(Catatan: inspeksi live browser melalui `chrome_devtools` ke `https://app.mandualotim.sch.id/` belum sempat berjalan karena timeout menunggu izin remote debugging Chrome; seluruh audit di atas 100% berbasis source code nyata).*

---

## 3. File Prototype & Design System di Folder Ini (`ui-ux-prototype/`)

- `ui-ux-prototype/index.html` — Hub perbandingan Side-by-Side (`375px` & `320px`), ringkasan audit, & tabel matriks 7 kriteria.
- `ui-ux-prototype/design-system.html` — Dokumentasi Design System v2 & playground komponen reusable (`44px+` touch target, `16px` mobile input, skeleton, empty state, bottom sheet, toast).
- `ui-ux-prototype/alt1-modern-minimalist/index.html` — **Alternatif 1: Modern Minimalist** (*Clean Editorial Civic*, Deep Teal `#0F766E`).
- `ui-ux-prototype/alt2-modern-mobile-app/index.html` — **Alternatif 2: Modern Mobile App** (*Manda Pocket*, Android Material You Emerald `#059669`, bottom nav adaptif role, FAB, bottom sheet).
- `ui-ux-prototype/alt3-pro-admin-dashboard/index.html` — **Alternatif 3: Professional Admin Dashboard** (*MandaCore Workspace*, Sidebar Navy `#0F172A`, Command Search `Ctrl+K` ke 34 modul, tabel + bulk action + card stack mobile).
- `ui-ux-prototype/shared/data.js`, `shared/icons.js`, `shared/preview-shell.js`, `assets/logo.png` — Data domain nyata (34 modul, 12 role, siswa, monitor kelas, jurnal, presensi, e-Office, SIMPMB/PTSP), ikon SVG inline offline-ready, & switcher viewport `Desktop / 768px / 375px / 320px`.

**Status Verifikasi Prototype:**
- Sintaks JS/HTML, seluruh link relatif, dan pemetaan 12 role × 34 modul terverifikasi valid.
- Uji Puppeteer Headless Chrome (`320×660`, `375×812`, `768×1024`, `1280×800`) mencatat **116 pengecekan dengan 0 kegagalan** (`zero horizontal overflow`, `zero console.error`, `zero 404`).

---

## 4. Langkah Selanjutnya (Tahap 7 — Menunggu Persetujuan Anda)

Belum ada perubahan pada kode aplikasi utama (`apps/` atau `packages/`) atau database. Setelah memilih desain (mis. **Alternatif 1**, **Alternatif 2**, **Alternatif 3**, atau **Hybrid Rekomendasi: Alt 3 Desktop + pola mobile Alt 2**), implementasi di aplikasi utama siap dijalankan bertahap mulai dari backup dan penguatan Design System (`packages/ui` & `apps/web`).
