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
