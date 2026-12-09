import { sql } from "drizzle-orm";
import { db } from "../../db";
import logger from "../../lib/logger";

export async function ensureGuruWaliTables() {
  try {
    // 1. Seed role 'guru_wali' idempotently
    await db.execute(sql`
      INSERT INTO "master_roles" (
        "slug", "name", "description", "color",
        "is_system", "is_staff_role", "is_assignable_tugas_tambahan",
        "is_exclusive", "is_auto_from_class", "sort_order"
      )
      VALUES (
        'guru_wali',
        'Guru Wali',
        'Pendamping perkembangan potensi, target diri, jurnal pendampingan, dan studi lanjut murid (X-XII)',
        'indigo',
        true, true, true, false, false, 9
      )
      ON CONFLICT ("slug") DO UPDATE SET
        "is_system" = true,
        "is_staff_role" = true,
        "is_assignable_tugas_tambahan" = true,
        "is_exclusive" = false,
        "is_auto_from_class" = false;
    `);

    // 2. Seed 'Guru Wali' ke tugas_tambahan_master dengan 0 JTM (Keputusan #1)
    await db.execute(sql`
      INSERT INTO "tugas_tambahan_master" ("nama_tugas", "kategori", "default_setara_jam", "is_active")
      SELECT 'Guru Wali', 'kurikulum', 0, true
      WHERE NOT EXISTS (
        SELECT 1 FROM "tugas_tambahan_master" WHERE LOWER("nama_tugas") = 'guru wali'
      );
    `);

    // 3. Create 16 gw_* tables idempotently
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_penugasan_guru_wali" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "guru_employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "academic_year_mulai_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "nomor_sk" varchar(120),
        "tanggal_sk" date,
        "tanggal_mulai" date NOT NULL,
        "tanggal_selesai" date,
        "status" varchar(30) NOT NULL DEFAULT 'aktif',
        "alasan_pengalihan" text,
        "assigned_by" text REFERENCES "user"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_gw_penugasan_active_student"
      ON "gw_penugasan_guru_wali" ("student_id") WHERE "status" = 'aktif';
    `);
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS "idx_gw_penugasan_guru_status"
      ON "gw_penugasan_guru_wali" ("guru_employee_id", "status");
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_profil_minat_potensi" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "updated_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "mapel_diminati" jsonb DEFAULT '[]'::jsonb,
        "mapel_sulit" jsonb DEFAULT '[]'::jsonb,
        "bidang_akademik" jsonb DEFAULT '[]'::jsonb,
        "bidang_nonakademik" jsonb DEFAULT '[]'::jsonb,
        "hobi_aktivitas" text,
        "keterampilan" jsonb DEFAULT '[]'::jsonb,
        "pengalaman_organisasi" jsonb DEFAULT '[]'::jsonb,
        "kegiatan_sosial_keagamaan" text,
        "prestasi_ringkas" jsonb DEFAULT '[]'::jsonb,
        "cita_cita" varchar(255),
        "bidang_pekerjaan_minat" varchar(255),
        "hal_ingin_dikembangkan" text,
        "refleksi_murid" text,
        "catatan_observasi_gw" text,
        "diisi_mandiri_at" timestamp,
        "ditinjau_gw_at" timestamp,
        "sumber_isian" varchar(30) NOT NULL DEFAULT 'guru_wali',
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_profil_student" ON "gw_profil_minat_potensi" ("student_id", "updated_at");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_jurnal_pendampingan" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "penugasan_id" uuid REFERENCES "gw_penugasan_guru_wali"("id") ON DELETE SET NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "guru_employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "referral_bk_kasus_id" uuid REFERENCES "kbk_bk_masalah_kasus"("id") ON DELETE SET NULL,
        "lkh_entry_id" uuid REFERENCES "lkh_entries"("id") ON DELETE SET NULL,
        "semester" varchar(15) NOT NULL DEFAULT 'Ganjil',
        "tanggal" date NOT NULL,
        "metode_pertemuan" varchar(40) NOT NULL DEFAULT 'tatap_muka',
        "topik_pembahasan" varchar(255) NOT NULL,
        "kondisi_perkembangan" text NOT NULL,
        "hal_positif" text NOT NULL,
        "kendala_dihadapi" text,
        "arahan_rekomendasi" text,
        "kesepakatan_murid" text,
        "rencana_tindak_lanjut" text,
        "jadwal_pertemuan_berikutnya" date,
        "status_penyelesaian" varchar(30) NOT NULL DEFAULT 'selesai',
        "perlu_perhatian_khusus" boolean NOT NULL DEFAULT false,
        "bagikan_ringkasan_ortu" boolean NOT NULL DEFAULT false,
        "synced_to_lkh" boolean NOT NULL DEFAULT false,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_jurnal_stu_tgl" ON "gw_jurnal_pendampingan" ("student_id", "tanggal");`);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_jurnal_guru_next" ON "gw_jurnal_pendampingan" ("guru_employee_id", "jadwal_pertemuan_berikutnya");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_target_pengembangan" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "guru_employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "created_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "jangka" varchar(20) NOT NULL DEFAULT 'menengah',
        "kategori" varchar(60) NOT NULL DEFAULT 'akademik',
        "nama_target" varchar(200) NOT NULL,
        "latar_belakang" text,
        "kondisi_awal" text,
        "target_capai" text NOT NULL,
        "langkah_kegiatan" text,
        "dukungan_diperlukan" text,
        "indikator_keberhasilan" text,
        "mulai_tanggal" date,
        "target_tanggal" date,
        "persentase_progres" integer NOT NULL DEFAULT 0,
        "status" varchar(30) NOT NULL DEFAULT 'aktif',
        "hasil_evaluasi" text,
        "catatan_guru_wali" text,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_target_stu_status" ON "gw_target_pengembangan" ("student_id", "status");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_progres_target" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "target_id" uuid NOT NULL REFERENCES "gw_target_pengembangan"("id") ON DELETE CASCADE,
        "dicatat_oleh_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "tanggal" date NOT NULL,
        "persentase" integer NOT NULL DEFAULT 0,
        "catatan_progres" text NOT NULL,
        "hambatan" text,
        "bukti_ref" text,
        "created_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_progres_target" ON "gw_progres_target" ("target_id", "tanggal");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_monitoring_periode" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "guru_employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
        "academic_year_id" uuid NOT NULL REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "semester" varchar(15) NOT NULL,
        "aspek_data" jsonb DEFAULT '{}'::jsonb,
        "snapshot_akademik" jsonb DEFAULT '{}'::jsonb,
        "snapshot_kehadiran" jsonb DEFAULT '{}'::jsonb,
        "catatan_umum_periode" text,
        "rekomendasi_periode_depan" text,
        "disetujui_pada" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE UNIQUE INDEX IF NOT EXISTS "uq_gw_monitoring_stu_ay_sem" ON "gw_monitoring_periode" ("student_id", "academic_year_id", "semester");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_master_pt_prodi" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "nama_pt" varchar(200) NOT NULL,
        "jenis_pt" varchar(30) NOT NULL DEFAULT 'PTN',
        "provinsi" varchar(100),
        "kota" varchar(100),
        "fakultas" varchar(150),
        "program_studi" varchar(200) NOT NULL,
        "jenjang" varchar(20) NOT NULL DEFAULT 'S1',
        "kategori_bidang" varchar(100) NOT NULL,
        "akreditasi" varchar(40),
        "mapel_pendukung" jsonb DEFAULT '[]'::jsonb,
        "jalur_tersedia" jsonb DEFAULT '[]'::jsonb,
        "perkiraan_ukt_biaya" text,
        "info_beasiswa" text,
        "persyaratan_ringkas" text,
        "tautan_resmi" text,
        "status_verifikasi" varchar(30) NOT NULL DEFAULT 'perlu_pemeriksaan',
        "verified_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "verified_at" timestamp,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_pt_bidang_jenis" ON "gw_master_pt_prodi" ("kategori_bidang", "jenis_pt", "is_active");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_master_jalur_seleksi" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "kode" varchar(40) NOT NULL,
        "nama_jalur" varchar(150) NOT NULL,
        "kategori" varchar(50) NOT NULL DEFAULT 'SNPMB',
        "persyaratan_umum" text,
        "jadwal_buka" date,
        "jadwal_tutup" date,
        "checklist_template" jsonb DEFAULT '[]'::jsonb,
        "tautan_resmi" text,
        "status_verifikasi" varchar(30) NOT NULL DEFAULT 'perlu_pemeriksaan',
        "verified_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "verified_at" timestamp,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_master_beasiswa" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "nama_beasiswa" varchar(200) NOT NULL,
        "penyelenggara" varchar(150) NOT NULL,
        "jenis" varchar(60) NOT NULL DEFAULT 'Nasional',
        "persyaratan_ringkas" text,
        "jadwal_pendaftaran" varchar(150),
        "tautan_resmi" text,
        "status_verifikasi" varchar(30) NOT NULL DEFAULT 'perlu_pemeriksaan',
        "verified_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "verified_at" timestamp,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_rencana_studi" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "pt_prodi_id" uuid REFERENCES "gw_master_pt_prodi"("id") ON DELETE SET NULL,
        "jalur_seleksi_id" uuid REFERENCES "gw_master_jalur_seleksi"("id") ON DELETE SET NULL,
        "updated_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "prioritas_pilihan" varchar(20) NOT NULL DEFAULT 'utama',
        "jalur_pasca_lulus" varchar(60) NOT NULL DEFAULT 'Belum Menentukan Pilihan',
        "kategori_bidang_utama" varchar(100),
        "kategori_bidang_alternatif" varchar(100),
        "nama_pt_custom" varchar(200),
        "nama_prodi_minat" varchar(200),
        "alasan_memilih" text,
        "mapel_pendukung" jsonb DEFAULT '[]'::jsonb,
        "kemampuan_perlu_ditingkatkan" text,
        "aspirasi_karier" varchar(200),
        "tingkat_keyakinan" integer NOT NULL DEFAULT 3,
        "pertanyaan_konsultasi" text,
        "catatan_konsultasi_gw" text,
        "status_tahap" varchar(40) NOT NULL DEFAULT 'eksplorasi',
        "status_persetujuan_ortu" varchar(30) NOT NULL DEFAULT 'belum_dibagikan',
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_rencana_student" ON "gw_rencana_studi" ("student_id", "prioritas_pilihan");`);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_riwayat_perubahan_rencana" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "rencana_studi_id" uuid NOT NULL REFERENCES "gw_rencana_studi"("id") ON DELETE CASCADE,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "changed_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "snapshot_sebelum" jsonb,
        "snapshot_sesudah" jsonb NOT NULL,
        "alasan_perubahan" text,
        "catatan_murid" text,
        "catatan_guru_wali" text,
        "created_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_persiapan_studi" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "rencana_studi_id" uuid REFERENCES "gw_rencana_studi"("id") ON DELETE SET NULL,
        "jalur_seleksi_id" uuid REFERENCES "gw_master_jalur_seleksi"("id") ON DELETE SET NULL,
        "item_kode" varchar(50) NOT NULL,
        "nama_item" varchar(200) NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'belum',
        "catatan_kelengkapan" text,
        "verified_by_gw_at" timestamp,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_pendampingan_beasiswa" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "beasiswa_id" uuid NOT NULL REFERENCES "gw_master_beasiswa"("id") ON DELETE CASCADE,
        "status_kelayakan_awal" varchar(40) NOT NULL DEFAULT 'perlu_verifikasi',
        "status_pendaftaran" varchar(30) NOT NULL DEFAULT 'minat',
        "hasil_seleksi" varchar(100),
        "catatan_pendampingan" text,
        "attachment_id" uuid REFERENCES "kbk_private_attachments"("id") ON DELETE SET NULL,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_konsultasi_ortu" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "parent_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "guru_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "rencana_studi_id" uuid REFERENCES "gw_rencana_studi"("id") ON DELETE SET NULL,
        "jenis_aktivitas" varchar(40) NOT NULL DEFAULT 'konfirmasi_rencana',
        "tanggapan_status" varchar(30) NOT NULL DEFAULT 'menunggu',
        "masukan_orang_tua" text,
        "dukungan_keluarga" text,
        "jadwal_konsultasi" varchar(100),
        "catatan_hasil_gw" text,
        "konfirmasi_ip" varchar(64),
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_portofolio_item" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
        "attachment_id" uuid REFERENCES "kbk_private_attachments"("id") ON DELETE SET NULL,
        "created_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
        "kategori" varchar(50) NOT NULL DEFAULT 'karya_proyek',
        "judul" varchar(255) NOT NULL,
        "penyelenggara" varchar(150),
        "tingkat" varchar(60),
        "tahun" varchar(10),
        "deskripsi" text,
        "status_verifikasi_gw" varchar(30) NOT NULL DEFAULT 'tercatat',
        "tampilkan_portofolio_cetak" boolean NOT NULL DEFAULT true,
        "created_at" timestamp DEFAULT now(),
        "updated_at" timestamp DEFAULT now()
      );
    `);

    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS "gw_student_self_tokens" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
        "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
        "issued_by_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
        "token_hash" varchar(128) NOT NULL,
        "scope" varchar(60) NOT NULL DEFAULT 'profil_dan_rencana',
        "expires_at" timestamp NOT NULL,
        "used_count" integer NOT NULL DEFAULT 0,
        "revoked" boolean NOT NULL DEFAULT false,
        "created_at" timestamp DEFAULT now()
      );
    `);
    await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gw_self_token_hash" ON "gw_student_self_tokens" ("token_hash", "revoked");`);

    await db.execute(sql`
      INSERT INTO "gw_master_jalur_seleksi" ("kode", "nama_jalur", "kategori", "persyaratan_umum", "tautan_resmi", "status_verifikasi", "is_active")
      SELECT * FROM (
        VALUES
          ('SNBP', 'SNBP (Seleksi Nasional Berdasarkan Prestasi)', 'SNPMB', 'Periksa kriteria pemeringkatan nilai rapor & portofolio terbaru sesuai Permendiktisaintek 3/2026 di portal resmi.', 'https://snpmb.bppp.kemdikbud.go.id', 'perlu_pemeriksaan', true),
          ('SNBT', 'SNBT / UTBK', 'SNPMB', 'Seleksi berbasis tes UTBK; periksa syarat akun SNPMB dan jadwal resmi terbaru.', 'https://snpmb.bppp.kemdikbud.go.id', 'perlu_pemeriksaan', true),
          ('SPAN-PTKIN', 'SPAN-PTKIN (Seleksi Prestasi Akademik Nasional PTKIN)', 'PTKIN', 'Jalur seleksi nasional berbasis rapor/prestasi ke UIN/IAIN/STAIN di bawah Kementerian Agama.', 'https://span.ptkin.ac.id', 'perlu_pemeriksaan', true),
          ('UM-PTKIN', 'UM-PTKIN (Ujian Masuk PTKIN)', 'PTKIN', 'Jalur ujian masuk berbasis SSE ke Perguruan Tinggi Keagamaan Islam Negeri.', 'https://um.ptkin.ac.id', 'perlu_pemeriksaan', true),
          ('MANDIRI', 'Seleksi Mandiri PTN / PTS / PTKIS', 'Mandiri', 'Persyaratan mengikuti ketentuan masing-masing perguruan tinggi tujuan.', NULL, 'perlu_pemeriksaan', true),
          ('KEDINASAN', 'Sekolah Kedinasan / Politeknik Terapan', 'Kedinasan', 'Memerlukan pemeriksaan batas usia, kesehatan, serta jadwal resmi instansi terkait.', NULL, 'perlu_pemeriksaan', true),
          ('KERJA-WIRAUSAHA', 'Pelatihan Keterampilan / Kerja / Wirausaha', 'Kerja_Wirausaha', 'Menyiapkan CV, portofolio karya, sertifikat pelatihan, atau rencana usaha rintisan.', NULL, 'perlu_pemeriksaan', true)
      ) AS v("kode", "nama_jalur", "kategori", "persyaratan_umum", "tautan_resmi", "status_verifikasi", "is_active")
      WHERE NOT EXISTS (SELECT 1 FROM "gw_master_jalur_seleksi");
    `);

    logger.info("Modul Guru Wali tables & initial seeds ready.");
  } catch (err) {
    logger.error({ err }, "ensureGuruWaliTables failed");
  }
}
