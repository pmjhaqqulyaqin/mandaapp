---
name: academic-period-siakad
description: >-
  Pedoman permanen arsitektur Tahun Ajaran, Semester, Penempatan Rombel (Opsi A),
  Restrukturisasi Menu Identitas/Data Master, Mode Arsip, dan Wizard Kenaikan Kelas
  MandaApp. Gunakan skill ini setiap kali membahas, melanjutkan, mengimplementasikan,
  atau memverifikasi sistem Tahun Ajaran & Semester di E:\Aantigravity\mandaapp.
---

# Skill Arsitektur Periode Akademik MandaApp (SIAKAD)

## Langkah Wajib Sebelum Mengubah Kode
1. Baca dokumen induk lengkap dan checklist progres bertahap di:
   [academic-period-architecture-blueprint.md](../../../docs/academic-period-architecture-blueprint.md)
2. Periksa fase dan item checklist pada Bagian 6 yang masih `[ ]`, pastikan meneruskan dari fase yang disetujui tanpa melanggar **Keputusan Pemilik Sistem (Bagian 1)**.
3. Pastikan arsitektur **Opsi A** terjaga: master `classes` reusable, histori `student_enrollments` & wali kelas dipisah per periode, namun `student_profiles.classId`/`className` dan `classes.homeroomTeacherId` tetap disinkronkan sebagai cache periode aktif demi `roleSyncService.ts` dan modul terkait.
4. Dilarang membuat hardcode tahun ajaran atau semester di UI/backend (`'genap'`, `'2025/2026'`, dll.) maupun memutus sinkronisasi `site_settings` / `card_settings`.
5. Jaga standar mobile-first & desktop MandaApp (`#121D18` / `#059669`, touch target `>= 44px`, modal clearance agar tidak menutupi bottomnav mobile).
6. Setelah setiap fase atau sub-tahap selesai dan diverifikasi, perbarui tanda `[x]` pada checklist di `docs/academic-period-architecture-blueprint.md`.
