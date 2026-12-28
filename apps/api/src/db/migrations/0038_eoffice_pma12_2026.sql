-- Migration 0038: Pembaruan E-Office / Korespondensi Dinas Sesuai PMA Nomor 12 Tahun 2026
-- Aman dan idempoten: TIDAK mengubah riwayat nomor_lengkap pada surat_keluars yang sudah terbit.

CREATE TABLE IF NOT EXISTS "eoffice_settings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "kode_jabatan_default" varchar(60) NOT NULL DEFAULT 'MA.18.07',
  "baris_kankemenag" varchar(255) NOT NULL DEFAULT 'KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR',
  "nama_madrasah_resmi" varchar(255) NOT NULL DEFAULT 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR',
  "alamat_kop" text NOT NULL DEFAULT 'Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur 83611',
  "telepon_kop" varchar(100) DEFAULT '(0376) 21xxx',
  "website_kop" varchar(150) DEFAULT 'www.mandualotim.sch.id',
  "nama_kamad_tanpa_gelar" varchar(150),
  "nip_kamad" varchar(60),
  "nama_kaur_tu_tanpa_gelar" varchar(150),
  "nip_kaur_tu" varchar(60),
  "use_leading_zero" boolean NOT NULL DEFAULT false,
  "leading_zero_length" integer NOT NULL DEFAULT 3,
  "kka_kesiswaan_default" varchar(50) NOT NULL DEFAULT 'KS.05',
  "updated_by" text REFERENCES "user"("id") ON DELETE SET NULL,
  "updated_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "eoffice_kode_jabatans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "kode" varchar(60) NOT NULL UNIQUE,
  "nama_jabatan" varchar(180) NOT NULL,
  "jabatan_tampil" varchar(180) NOT NULL,
  "is_mandat_default" boolean NOT NULL DEFAULT false,
  "is_default" boolean NOT NULL DEFAULT false,
  "aktif" boolean NOT NULL DEFAULT true,
  "urutan" integer NOT NULL DEFAULT 1,
  "created_at" timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "eoffice_disposisi_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "surat_masuk_id" uuid NOT NULL REFERENCES "surat_masuk"("id") ON DELETE CASCADE,
  "dari_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "dari_jabatan" varchar(120) NOT NULL,
  "kepada_unit_list" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "kepada_user_ids" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "petunjuk_list" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "catatan" text,
  "status_tindak_lanjut" varchar(30) NOT NULL DEFAULT 'terkirim',
  "batas_waktu" date,
  "catatan_penyelesaian" text,
  "diselesaikan_oleh_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
  "diselesaikan_at" timestamp,
  "created_at" timestamp DEFAULT now()
);

ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kategori_pma" varchar(60) DEFAULT 'korespondensi_eksternal';
ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kode_naskah" varchar(30);
ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "butuh_mandat" boolean DEFAULT true;
ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "digit_urut_mode" varchar(30) DEFAULT 'global_setting';
ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kode_kka_default" varchar(50);
ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "keterangan" text;

ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "mandat_jenis" varchar(20) DEFAULT 'langsung';
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "kode_jabatan_mandat" varchar(60);
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "sifat" varchar(30) DEFAULT 'Biasa';
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "jumlah_lampiran" integer DEFAULT 0;
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "satuan_lampiran" varchar(30) DEFAULT 'lembar';
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "nomor_salinan" varchar(50);
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "keterangan_akses" text;
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "paraf_logs_json" jsonb DEFAULT '[]'::jsonb;
ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now();

ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "status_dokumen" varchar(20) DEFAULT 'Asli';
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "lampiran_text" varchar(120);
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "kka_kode" varchar(50);
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "unit_tujuan" varchar(150);
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "sumber_media" varchar(30) DEFAULT 'fisik';
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "status_disposisi" varchar(30) DEFAULT 'menunggu';
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "catatan_pimpinan" text;
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "tanggal_penyelesaian" date;
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "tanggal_diajukan_kembali" date;
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "penerima_ekspedisi" varchar(150);
ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now();

ALTER TABLE "master_kka" ADD COLUMN IF NOT EXISTS "bidang" varchar(80) DEFAULT 'Umum';
ALTER TABLE "master_kka" ADD COLUMN IF NOT EXISTS "is_kesiswaan" boolean DEFAULT false;

ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_kka_kode" varchar(50) DEFAULT 'KS.05';
ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_derajat_kode" varchar(20) DEFAULT 'B';

CREATE INDEX IF NOT EXISTS "idx_surat_keluars_tahun_urut" ON "surat_keluars" ("tahun", "nomor_urut");
CREATE INDEX IF NOT EXISTS "idx_surat_masuk_tahun_urut" ON "surat_masuk" ("tahun", "nomor_urut");
CREATE INDEX IF NOT EXISTS "idx_disposisi_logs_masuk" ON "eoffice_disposisi_logs" ("surat_masuk_id", "created_at");
