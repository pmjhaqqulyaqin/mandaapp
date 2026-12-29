# Pedoman Permanen Pengembangan MandaApp

## Aturan Khusus Modul Korespondensi Dinas (`E-Office`) — PMA Nomor 12 Tahun 2026

Setiap kali mengerjakan fitur, perbaikan bug, database migration, UI/UX, atau integrasi modul **Korespondensi Dinas (`E-Office`)** (`apps/api/src/modules/eoffice/`, `apps/web/src/pages/eoffice/`, serta integrasinya di `apps/api/src/modules/kesiswaan-bk/`), Anda **WAJIB** terlebih dahulu membaca dan mematuhi dokumen acuan permanen:

- `docs/eoffice-pma12-2026-blueprint.md`

### Ringkasan Ketentuan Wajib (Sudah Disetujui Pemilik Sistem — Jangan Ditanyakan Ulang)
1. **Regulasi Resmi**: Mengacu pada **PMA Nomor 12 Tahun 2026 tentang Tata Naskah Dinas pada Kementerian Agama**.
2. **Kode Jabatan & Mandat**:
   - Kode jabatan default adalah **`MA.18.07`**, namun wajib configurable dari Pengaturan E-Office mengikuti penetapan Kanwil Kemenag Provinsi.
   - Mendukung daftar kode jabatan internal madrasah untuk skema penandatanganan **`a.n.`** (2 kode jabatan: pemberi mandat/pelaksana), **`u.b.`**, **`Plt.`**, dan **`Plh.`**.
3. **Format & Seri Penomoran**:
   - Pemisah keamanan memakai **`/`** (bukan `-`), mis. `B/1/MA.18.07/HM.01/12/2026`.
   - Penulisan `nomor_urut` mengikuti PMA 12/2026 (angka arab tanpa nol di depan secara default, namun configurable per template).
   - Gunakan **1 seri utama** per tahun takwim untuk seluruh jenis naskah, **kecuali `SK` (Surat Keputusan) tetap terpisah**.
   - **Dilarang mengubah `nomor_lengkap` arsip `surat_keluars` yang sudah pernah terbit sebelum pembaruan.**
4. **Klasifikasi Keamanan & Pengendalian**:
   - Wajib 4 tingkat: **`SR`**, **`R`**, **`T` (Terbatas)**, dan **`B`**. Akses arsip `SR`/`R`/`T` wajib dibatasi secara RBAC/kepemilikan di backend.
   - `R` & `SR` mendukung penomoran salinan (`SALINAN`, `SALINAN 1`, dst.).
5. **Kop Dinas & Lembar Disposisi**:
   - Kop resmi Madrasah Negeri: **1 Logo Kemenag di sebelah kiri** (tanpa logo kanan), 4 baris simetris font Arial `14pt / 12pt / 11pt / 9pt` (mencantumkan baris `KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR`).
   - Lembar Disposisi wajib mencantumkan kalimat: *`PERHATIAN: Dilarang memisahkan naskah yang tergabung dalam berkas ini`*, checkbox status/sifat/keamanan, dan nama penandatangan **tanpa gelar**.
6. **Integrasi BK (`kesiswaan-bk`)**:
   - `pullEofficeNumberForSp` wajib menggunakan **KKA Kesiswaan** yang dapat diatur di Pengaturan BK (`kbk_pengaturan`) dan mengirimkan kode jabatan serta derajat keamanan lengkap ke `EOfficeService.generateNomor`.
7. **Fokus & Mockup Generator/TTE**:
   - Fokus implementasi nyata pada penomoran, agenda keluar/masuk, arsip upload, disposisi digital, cetak Lembar Disposisi + Buku Agenda, integrasi BK, dan RBAC.
   - Fitur **Pratinjau / Generator Draf Surat + QR TTE** dibangun dalam bentuk **Mockup UI interaktif** (diberi label jelas Mockup) untuk pengembangan penuh tahap berikutnya.
8. **Pemeliharaan Progres**:
   - Setiap kali ada progres pengerjaan E-Office, wajib memperbarui checklist `[ ]` -> `[x]` pada bagian akhir `docs/eoffice-pma12-2026-blueprint.md`.

---

## Aturan Khusus Sistem Periode Akademik (`Tahun Ajaran, Semester, Rombel & Transisi`)

Setiap kali mengerjakan fitur, perbaikan bug, migrasi database, restrukturisasi menu, atau integrasi modul yang berkaitan dengan **Tahun Ajaran, Semester, Identitas Sekolah, Kelas & Rombel, Kenaikan Kelas/Kelulusan, Pembagian Tugas KBM, Rapor, Kartu Pelajar, Ujian, Ijazah, Absensi, Jurnal, Komite, BK, Guru Wali, dan Manajemen NIS**, Anda **WAJIB** terlebih dahulu membaca dan mematuhi dokumen acuan permanen:

- `docs/academic-period-architecture-blueprint.md`

### Ringkasan Ketentuan Wajib (Sudah Disetujui Pemilik Sistem — Jangan Ditanyakan Ulang)
1. **Pola Eksekusi Bertahap**: Kerjakan bertahap per fase (**Fase 1 → Fase 2 → Fase 3 → Fase 4**) dengan verifikasi QA di setiap akhir fase sebelum lanjut ke fase berikutnya.
2. **Restrukturisasi UI/UX Menu**:
   - Menu **`Identitas Sekolah`** digabung ke dalam **`ADMINISTRATOR → Pengaturan Sistem`** sebagai tab/sub-menu pertama (`Identitas Madrasah`), dan field input manual `Tahun Ajaran Aktif` serta `Semester Aktif` **dihapus** dari form Identitas Madrasah (diganti kartu status read-only + tombol pintas ke Master Periode).
   - Menu baru **`Tahun Ajaran & Semester`** (`/dashboard/academic-periods`) ditempatkan tersendiri di posisi paling atas kelompok **`DATA MASTER`** sebagai pusat kendali periode aktif, semester, kode NIS, kunci arsip, dan Wizard Transisi.
3. **Strategi Rombel & Siswa (`Opsi A`)**:
   - Master `classes` (`X-1`, `XI-IPA 1`, dst.) dipertahankan sebagai daftar rombel yang dapat dipakai ulang antar tahun ajaran, sedangkan keanggotaan siswa (`student_enrollments`) dan wali kelas (`class_homeroom_assignments`) dicatat terpisah per `(academicYearId, semester)`.
   - `student_profiles.classId`, `student_profiles.className`, dan `classes.homeroomTeacherId` wajib tetap disinkronkan otomatis sebagai cache periode aktif berjalan agar kompatibel dengan QR Presensi, Portal Ortu, dan `roleSyncService.ts`.
4. **Sinkronisasi Otomatis Kartu Pelajar & Ujian**:
   - `card_settings.academicYear` dan default buat ujian di `ujian` wajib otomatis mengikuti Master Periode Aktif Global (dengan opsi override khusus bila diperlukan untuk cetak susulan/arsip).
5. **Single Source of Truth & Keamanan Data Historis**:
   - Dilarang menambah hardcode tahun/semester baru di frontend maupun backend; wajib membaca dari Master Periode Aktif Global.
   - Dilarang mengubah/menghapus riwayat transaksi akademik periode sebelumnya saat pergantian semester atau tahun ajaran.
6. **Pemeliharaan Progres**:
   - Setiap kali ada progres pengerjaan pada fase mana pun, wajib memperbarui checklist `[ ]` -> `[x]` pada Bagian 6 `docs/academic-period-architecture-blueprint.md`.

---

## Aturan Khusus Penyempurnaan Kelas & Rombel (`Opsi A+` — Standar EMIS 4.0 / KMA 450 / Permen 47)

Setiap kali mengerjakan fitur, perbaikan bug, migrasi database, UI/UX, atau integrasi modul yang berkaitan dengan **Menu Kelas & Rombel (`/dashboard/students/classes`), Tingkat & Fase Kurikulum Merdeka, Jurusan/Peminatan, Kapasitas Rombel, Anggota Rombel (`student_enrollments`), Pemetaan Siswa Baru (PPDB/NIS), atau Mutasi Pindah Kelas Tengah Semester**, Anda **WAJIB** terlebih dahulu membaca dan mematuhi dokumen acuan permanen:

- `docs/kelas-rombel-architecture-blueprint.md`

### Ringkasan Ketentuan Wajib (Sudah Disetujui Pemilik Sistem — Jangan Ditanyakan Ulang)
1. **Batas Kuota Blokir Keras (Permendikbudristek No. 47/2023)**:
   - Kapasitas default setiap rombel MA adalah **36 peserta didik** (`classes.kapasitas = 36`).
   - Penambahan anggota, pemetaan siswa baru, atau mutasi pindah kelas yang membuat anggota berstatus `aktif` melebihi `kapasitas` rombel **WAJIB DIBLOKIR KERAS (*Hard Limit*)** di Backend API (`HTTP 400`) maupun UI (hanya bisa dilonggarkan jika admin mengubah kapasitas eksplisit di pengaturan rombel).
2. **Kurikulum Merdeka Sistem Paket (KMA No. 450/2024)**:
   - **Kelas X (`10`)** menggunakan **Fase E** (umum/eksplorasi); **Kelas XI & XII (`11` & `12`)** menggunakan **Fase F** dengan **Sistem Paket / Rombel Tetap** (`jenis_rombel = 'reguler'`), bukan *moving class* mapel pilihan terpisah.
3. **Jembatan Langsung PPDB `Diterima` & Manajemen NIS**:
   - Menu `Kelas & Rombel` menyediakan tab/panel pemetaan langsung bagi calon siswa berstatus **`diterima` dari PPDB/SIMPMB**, kandidat **Bank NIS**, maupun siswa aktif yang belum memperoleh rombel pada periode berjalan (anti-duplikasi NISN).
4. **Arsitektur Opsi A+ & Mutasi Tengah Semester**:
   - Pertahankan master `classes.id` *reusable* dan rute kanonik `/dashboard/students/classes` (berstatus 3 tab + drawer Kelola Anggota Rombel), serta hubungkan penuh ke `AcademicPeriodContext` & `<ArchiveModeBanner />`.
   - `student_enrollments` menggunakan **Partial Unique Index** (`WHERE is_active = true`) sehingga 1 siswa maksimal hanya memiliki **1 rombel aktif** per periode, sekaligus menyimpan riwayat **Pindah Kelas Tengah Semester** (`enrollment_status = 'pindah'`, `is_active = false`, `tanggal_keluar`) tanpa merusak catatan absensi dan jurnal sebelumnya.
   - Cache `student_profiles.classId`, `student_profiles.className`, dan `classes.homeroomTeacherId` tetap disinkronkan untuk periode aktif berjalan.
5. **Pola Eksekusi Bertahap & Pemeliharaan Checklist**:
   - Eksekusi bertahap (**Tahap 1 → Tahap 2 → Tahap 3 → Tahap 4**) dan perbarui checklist `[ ]` -> `[x]` pada Bagian 8 `docs/kelas-rombel-architecture-blueprint.md` setiap kali sub-tahap selesai.
