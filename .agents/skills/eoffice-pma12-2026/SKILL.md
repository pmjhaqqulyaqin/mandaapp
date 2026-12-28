---
name: eoffice-pma12-2026
description: >-
  Pedoman permanen pengembangan dan penyelesaian modul Korespondensi Dinas (E-Office)
  MandaApp sesuai PMA Nomor 12 Tahun 2026. Gunakan skill ini setiap kali mengerjakan,
  melanjutkan, mengaudit, atau memverifikasi E-Office di E:\Aantigravity\mandaapp.
---

# Skill Pengembangan E-Office MandaApp (PMA No. 12 Tahun 2026)

## Langkah Wajib Sebelum Mengubah Kode
1. Baca dokumen induk lengkap dan checklist progres di:
   [eoffice-pma12-2026-blueprint.md](../../../docs/eoffice-pma12-2026-blueprint.md)
2. Periksa item checklist mana pada Bagian 6 yang masih `[ ]` dan pastikan Anda meneruskan dari status terakhir tanpa mengulang atau melanggar **Keputusan Pemilik Sistem (Bagian 1)**.
3. Jaga konsistensi desain mobile-first & desktop MandaApp (palette `#121D18` / `#059669`, touch target `>= 44px`, modal clearance agar tidak menutupi bottomnav mobile).
4. Pastikan integrasi `kesiswaan-bk` (`pullEofficeNumberForSp`) memakai **KKA Kesiswaan** dan fitur **Pratinjau/Generator + QR TTE** dibuat dalam bentuk **Mockup**.
5. Setelah setiap implementasi & verifikasi selesai, perbarui tanda `[x]` pada checklist di `docs/eoffice-pma12-2026-blueprint.md`.
