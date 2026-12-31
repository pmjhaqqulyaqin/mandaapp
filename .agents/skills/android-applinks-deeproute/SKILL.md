---
name: android-applinks-deeproute
description: >-
  Pedoman permanen pengembangan & pemeliharaan Android App Links (https://app.mandualotim.sch.id),
  Digital Asset Links (/.well-known/assetlinks.json), deep link cold/warm start Capacitor MainActivity,
  pemulihan rute pasca-login (termasuk OAuth Custom Tabs), dan notifikasi penolakan hak akses
  pada MandaApp. Gunakan skill ini setiap kali membahas atau mengubah App Links, routing APK,
  atau redirect proteksi rute di E:\Aantigravity\mandaapp.
---

# Skill Android App Links & Deep Link Navigasi Menu MandaApp

## Prosedur Wajib Sebelum Mengubah Kode
1. Baca dokumen induk & checklist progresnya di:
   [android-applinks-deeproute-blueprint.md](../../../docs/android-applinks-deeproute-blueprint.md)
2. Periksa Bagian 5 checklist `[ ]` -> `[x]` untuk melihat status fase terkini.
3. Patuhi ketentuan kunci di `AGENTS.md`:
   - Hanya klaim `app.mandualotim.sch.id` dengan path UI terkurasi; **kecualikan** `/api/` dan `/.well-known/` agar OAuth Google Custom Tabs (`/api/native-auth/callback`) tidak terganggu.
   - `/.well-known/assetlinks.json` wajib HTTP `200 OK` JSON (kecualikan di Nginx & Service Worker `sw.ts`) dan sertakan **Play App Signing SHA-256** + Upload Key SHA-256.
   - Simpan rute tujuan (`pendingRedirect`) saat belum login/logout/`401` dan pulihkan otomatis sesudah login Email/Google/Portal Ortu.
   - Jangan melakukan silent redirect pada rute tanpa hak akses; wajib blokir render konten dan tampilkan notifikasi yang jelas.
4. Perbarui checklist `[ ]` -> `[x]` di `docs/android-applinks-deeproute-blueprint.md` setelah setiap fase terverifikasi.
