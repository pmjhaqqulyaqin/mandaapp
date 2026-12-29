---
name: kelas-rombel-siakad
description: >-
  Pedoman permanen penyempurnaan modul Kelas & Rombel (Opsi A+), Master Tingkat & Peminatan
  (EMIS 4.0 / KMA 450 Tahun 2024 Sistem Paket), validasi blokir keras kuota 36 siswa
  (Permendikbudristek 47/2023), jembatan PPDB Diterima/NIS, dan mutasi pindah kelas tengah semester
  pada MandaApp. Gunakan skill ini setiap kali membahas, melanjutkan, mengimplementasikan,
  atau memverifikasi menu Kelas & Rombel di E:\Aantigravity\mandaapp.
---

# Skill Penyempurnaan Kelas & Rombel MandaApp (Opsi A+)

## Langkah Wajib Sebelum Mengubah Kode
1. Baca dokumen induk lengkap dan checklist progres bertahap di:
   [kelas-rombel-architecture-blueprint.md](../../../docs/kelas-rombel-architecture-blueprint.md)
   *(dan selaraskan dengan [academic-period-architecture-blueprint.md](../../../docs/academic-period-architecture-blueprint.md))*
2. Periksa tahap dan item checklist pada Bagian 8 yang masih `[ ]`, pastikan meneruskan secara berurutan (**Tahap 1 → Tahap 2 → Tahap 3 → Tahap 4**) tanpa melanggar **Keputusan Pemilik Sistem (Bagian 1)**.
3. Patuhi empat aturan kunci yang sudah disetujui:
   - **Blokir Keras Kuota**: Default maksimal **36 siswa aktif/rombel** — tolak keras di backend & UI jika melebihi kapasitas rombel.
   - **Sistem Paket MA**: Kelas X (**Fase E**) & Kelas XI–XII (**Fase F**) berbentuk rombel paket tetap (tanpa *moving class* terpisah).
   - **Jembatan PPDB `Diterima` + NIS**: Sediakan pemetaan langsung kandidat PPDB diterima, Bank NIS, & siswa tanpa rombel di workspace `Kelas & Rombel`.
   - **Opsi A+ & Riwayat Mutasi Intra-Semester**: Pertahankan `classes.id` *reusable*, gunakan partial unique index `WHERE is_active = true` pada `student_enrollments`, catat mutasi tengah semester sebagai `'pindah'` (`tanggal_keluar`) + baris `'aktif'` baru, serta sinkronkan cache periode aktif & `AcademicPeriodContext`.
4. Jaga standar mobile-first & desktop MandaApp (`#121D18` / `#059669`, touch target `>= 44px`, modal clearance agar tidak menutupi bottomnav mobile).
5. Setelah setiap tahap selesai dan diverifikasi, perbarui tanda `[x]` pada checklist di `docs/kelas-rombel-architecture-blueprint.md`.
