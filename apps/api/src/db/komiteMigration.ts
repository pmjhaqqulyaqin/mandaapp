import { sql } from "drizzle-orm";
import { db } from "./index";
import logger from "../lib/logger";

/**
 * Idempotent SQL table & index creation for Modul Komite MandaApp.
 * Runs safely at server startup inside runAutoMigration() without disturbing existing tables.
 */
export async function ensureKomiteTables() {
  logger.info("Checking Komite Keuangan tables...");

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_pengaturan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "modul_aktif" boolean DEFAULT true NOT NULL,
      "prefix_kuitansi" varchar(40) DEFAULT 'KMT' NOT NULL,
      "wa_konfirmasi" varchar(50),
      "wa_notif_otomatis" boolean DEFAULT true NOT NULL,
      "kontan_portal_aktif" boolean DEFAULT true NOT NULL,
      "kontan_batas_hari" integer DEFAULT 3 NOT NULL,
      "updated_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_petugas_akses" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "user_id" text UNIQUE NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "jabatan_komite" varchar(40) DEFAULT 'kasir_komite' NOT NULL,
      "can_view_dashboard" boolean DEFAULT true NOT NULL,
      "can_manage_tagihan" boolean DEFAULT false NOT NULL,
      "can_kasir" boolean DEFAULT false NOT NULL,
      "can_discount" boolean DEFAULT false NOT NULL,
      "can_verify_online" boolean DEFAULT false NOT NULL,
      "can_confirm_setoran" boolean DEFAULT false NOT NULL,
      "can_arus_kas" boolean DEFAULT false NOT NULL,
      "can_koreksi" boolean DEFAULT false NOT NULL,
      "can_laporan" boolean DEFAULT true NOT NULL,
      "can_pengaturan" boolean DEFAULT false NOT NULL,
      "is_active" boolean DEFAULT true NOT NULL,
      "assigned_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_rekening" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "nama_bank" varchar(100) NOT NULL,
      "nomor_rekening" varchar(80) NOT NULL,
      "atas_nama" varchar(150) NOT NULL,
      "cabang" varchar(100),
      "is_active" boolean DEFAULT true NOT NULL,
      "tampil_portal_ortu" boolean DEFAULT true NOT NULL,
      "urutan" integer DEFAULT 1 NOT NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_qris" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "label_qris" varchar(150) NOT NULL,
      "merchant_name" varchar(150) NOT NULL,
      "nmid" varchar(80),
      "image_url" text,
      "is_active" boolean DEFAULT true NOT NULL,
      "tampil_portal_ortu" boolean DEFAULT true NOT NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_tarif_master" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "kategori" varchar(30) NOT NULL,
      "nama_tarif" varchar(180) NOT NULL,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE RESTRICT,
      "angkatan_kode" varchar(30),
      "tingkat" varchar(20),
      "nominal_default" integer NOT NULL CHECK ("nominal_default" >= 0),
      "is_active" boolean DEFAULT true NOT NULL,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_tagihan_siswa" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE RESTRICT,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE RESTRICT,
      "tarif_id" uuid REFERENCES "komite_tarif_master"("id") ON DELETE SET NULL,
      "class_id_snapshot" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "kategori" varchar(30) NOT NULL,
      "jenis_sub" varchar(30) NOT NULL,
      "periode_kode" varchar(40) NOT NULL,
      "periode_urut" integer DEFAULT 0 NOT NULL,
      "label_tagihan" varchar(200) NOT NULL,
      "nominal_awal" integer NOT NULL CHECK ("nominal_awal" >= 0),
      "nominal_diskon" integer DEFAULT 0 NOT NULL CHECK ("nominal_diskon" >= 0),
      "nominal_netto" integer NOT NULL CHECK ("nominal_netto" >= 0),
      "nominal_terbayar" integer DEFAULT 0 NOT NULL CHECK ("nominal_terbayar" >= 0),
      "sisa_tagihan" integer NOT NULL CHECK ("sisa_tagihan" >= 0),
      "status" varchar(30) DEFAULT 'belum_lunas' NOT NULL,
      "nonaktif_alasan" text,
      "nonaktif_at" timestamp,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_transaksi" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "nomor_transaksi" varchar(50) UNIQUE NOT NULL,
      "idempotency_key" varchar(120) UNIQUE NOT NULL,
      "student_id" uuid REFERENCES "student_profiles"("id") ON DELETE RESTRICT,
      "class_id_snapshot" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE RESTRICT,
      "tanggal_transaksi" timestamp DEFAULT now() NOT NULL,
      "sumber_penerimaan" varchar(30) NOT NULL,
      "metode_pembayaran" varchar(30) NOT NULL,
      "rekening_id" uuid REFERENCES "komite_rekening"("id") ON DELETE SET NULL,
      "qris_id" uuid REFERENCES "komite_qris"("id") ON DELETE SET NULL,
      "petugas_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "wali_kelas_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "parent_link_id" uuid REFERENCES "parent_links"("id") ON DELETE SET NULL,
      "total_bruto" integer NOT NULL CHECK ("total_bruto" >= 0),
      "total_diskon" integer DEFAULT 0 NOT NULL CHECK ("total_diskon" >= 0),
      "total_bayar" integer NOT NULL CHECK ("total_bayar" > 0),
      "alasan_diskon" text,
      "status_pembayaran" varchar(30) DEFAULT 'sah' NOT NULL,
      "custody_status" varchar(30) DEFAULT 'tidak_relevan' NOT NULL,
      "correction_of_id" uuid,
      "alasan_koreksi" text,
      "catatan" text,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_transaksi_detail" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "transaksi_id" uuid NOT NULL REFERENCES "komite_transaksi"("id") ON DELETE CASCADE,
      "tagihan_id" uuid NOT NULL REFERENCES "komite_tagihan_siswa"("id") ON DELETE RESTRICT,
      "kategori" varchar(30) NOT NULL,
      "label_snapshot" varchar(200) NOT NULL,
      "nominal_dibayar" integer NOT NULL CHECK ("nominal_dibayar" >= 0),
      "nominal_diskon" integer DEFAULT 0 NOT NULL CHECK ("nominal_diskon" >= 0)
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_pembayaran_online" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "transaksi_id" uuid UNIQUE NOT NULL REFERENCES "komite_transaksi"("id") ON DELETE CASCADE,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE RESTRICT,
      "parent_user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "pilihan_metode" varchar(20) NOT NULL,
      "rekening_id" uuid REFERENCES "komite_rekening"("id") ON DELETE SET NULL,
      "qris_id" uuid REFERENCES "komite_qris"("id") ON DELETE SET NULL,
      "nominal_diajukan" integer NOT NULL CHECK ("nominal_diajukan" > 0),
      "nama_pengirim" varchar(150),
      "tanggal_bayar_ortu" timestamp DEFAULT now(),
      "kontan_deadline_at" timestamp,
      "kontan_kode_booking" varchar(40),
      "bukti_url" text,
      "status_verifikasi" varchar(30) DEFAULT 'menunggu_verifikasi' NOT NULL,
      "verified_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "verified_at" timestamp,
      "alasan_penolakan" text,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_setoran_wali" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "kode_setoran" varchar(40) UNIQUE NOT NULL,
      "wali_kelas_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE RESTRICT,
      "class_id_snapshot" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "penerima_bendahara_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "tanggal_setor" timestamp DEFAULT now() NOT NULL,
      "total_nominal" integer NOT NULL CHECK ("total_nominal" > 0),
      "metode_setor" varchar(30) DEFAULT 'tunai' NOT NULL,
      "bukti_setor_url" text,
      "status" varchar(30) DEFAULT 'menunggu_konfirmasi' NOT NULL,
      "catatan_wali" text,
      "catatan_bendahara" text,
      "confirmed_at" timestamp,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_setoran_wali_item" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "setoran_id" uuid NOT NULL REFERENCES "komite_setoran_wali"("id") ON DELETE CASCADE,
      "transaksi_id" uuid NOT NULL REFERENCES "komite_transaksi"("id") ON DELETE RESTRICT,
      "nominal" integer NOT NULL CHECK ("nominal" > 0),
      "is_active_claim" boolean DEFAULT true NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_kuitansi" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "transaksi_id" uuid UNIQUE NOT NULL REFERENCES "komite_transaksi"("id") ON DELETE CASCADE,
      "nomor_kuitansi" varchar(60) UNIQUE NOT NULL,
      "verifikasi_hash" varchar(80) UNIQUE NOT NULL,
      "petugas_nama_snapshot" varchar(150),
      "petugas_signature_url" text,
      "snapshot_json" jsonb NOT NULL,
      "is_active" boolean DEFAULT true NOT NULL,
      "print_count" integer DEFAULT 0 NOT NULL,
      "issued_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "komite_arus_kas" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "nomor_jurnal" varchar(40) UNIQUE NOT NULL,
      "tanggal_mutasi" timestamp DEFAULT now() NOT NULL,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE RESTRICT,
      "jenis_mutasi" varchar(30) NOT NULL,
      "akun_kas" varchar(30) NOT NULL,
      "kategori_arus" varchar(40) NOT NULL,
      "snp_kode" varchar(20),
      "arah" varchar(10) NOT NULL,
      "nominal" integer NOT NULL CHECK ("nominal" > 0),
      "is_pendapatan_riil" boolean DEFAULT true NOT NULL,
      "referensi_type" varchar(30),
      "referensi_id" uuid,
      "lampiran_url" text,
      "keterangan" text NOT NULL,
      "dibuat_oleh" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  // Indexes & Integrity Constraints
  try {
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_komite_tagihan_student_item ON komite_tagihan_siswa(student_id, academic_year_id, kategori, periode_kode);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_tagihan_student ON komite_tagihan_siswa(student_id, status);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_tagihan_fifo ON komite_tagihan_siswa(student_id, kategori, periode_urut);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_tx_student ON komite_transaksi(student_id, tanggal_transaksi DESC);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_tx_wali ON komite_transaksi(wali_kelas_id, custody_status);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_online_status ON komite_pembayaran_online(status_verifikasi, student_id);`);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS uq_komite_setoran_item_active ON komite_setoran_wali_item(transaksi_id) WHERE is_active_claim = true;`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_arus_tanggal ON komite_arus_kas(tanggal_mutasi DESC);`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS idx_komite_arus_snp ON komite_arus_kas(jenis_mutasi, snp_kode);`);
  } catch (e) {
    logger.warn({ err: e }, "Komite index setup skipped/already exists");
  }

  // Ensure default singleton config row exists
  await db.execute(sql`
    INSERT INTO "komite_pengaturan" ("modul_aktif", "prefix_kuitansi", "wa_notif_otomatis", "kontan_portal_aktif", "kontan_batas_hari")
    SELECT true, 'KMT', true, true, 3
    WHERE NOT EXISTS (SELECT 1 FROM "komite_pengaturan");
  `);

  logger.info("Komite Keuangan tables ready.");
}
