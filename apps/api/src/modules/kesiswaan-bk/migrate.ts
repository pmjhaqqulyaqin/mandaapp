import { sql } from "drizzle-orm";
import { db } from "../../db";

export async function ensureKbkTables() {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_pengaturan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "ambang_poin_sp1" integer NOT NULL DEFAULT 25,
      "ambang_poin_sp2" integer NOT NULL DEFAULT 50,
      "ambang_poin_sp3" integer NOT NULL DEFAULT 80,
      "jendela_risiko_hari" integer NOT NULL DEFAULT 30,
      "koreksi_batas_hari" integer NOT NULL DEFAULT 3,
      "buku_tamu_retensi_hari" integer NOT NULL DEFAULT 90,
      "eoffice_jenis_surat_id" uuid REFERENCES "jenis_surats"("id") ON DELETE SET NULL,
      "izinkan_wali_lihat_minat_psikotes" boolean NOT NULL DEFAULT true,
      "izinkan_ortu_lihat_minat_psikotes" boolean NOT NULL DEFAULT false,
      "ortu_tampil_kehadiran" boolean NOT NULL DEFAULT true,
      "ortu_tampil_perizinan" boolean NOT NULL DEFAULT true,
      "ortu_tampil_kedisiplinan" boolean NOT NULL DEFAULT true,
      "ortu_tampil_sp" boolean NOT NULL DEFAULT true,
      "ortu_tampil_pt" boolean NOT NULL DEFAULT true,
      "integrasi_eoffice_sp" boolean NOT NULL DEFAULT true,
      "kirim_wa_perizinan" boolean NOT NULL DEFAULT false,
      "kirim_wa_sp" boolean NOT NULL DEFAULT true,
      "updated_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "koreksi_batas_hari" integer NOT NULL DEFAULT 3;`);
  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "buku_tamu_retensi_hari" integer NOT NULL DEFAULT 90;`);
  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_jenis_surat_id" uuid REFERENCES "jenis_surats"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_kka_kode" varchar(50) DEFAULT 'KS.05';`);
  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_derajat_kode" varchar(20) DEFAULT 'B';`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_petugas_akses" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "user_id" text NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
      "employee_id" uuid REFERENCES "employees"("id") ON DELETE CASCADE,
      "peran_kesiswaan" varchar(40) NOT NULL,
      "caps_json" jsonb DEFAULT '{}'::jsonb,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_absensi_koreksi" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "attendance_record_id" uuid REFERENCES "attendance_records"("id") ON DELETE SET NULL,
      "tanggal" date NOT NULL,
      "status_asli_snapshot" varchar(30) NOT NULL,
      "status_sesudah" varchar(30) NOT NULL,
      "alasan_koreksi" text NOT NULL,
      "lampiran_url" text,
      "dikoreksi_oleh_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "status_persetujuan" varchar(30) NOT NULL DEFAULT 'disetujui',
      "approved_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "approved_at" timestamp,
      "approval_note" text,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_absensi_koreksi" ADD COLUMN IF NOT EXISTS "approved_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_absensi_koreksi" ADD COLUMN IF NOT EXISTS "approved_at" timestamp;`);
  await db.execute(sql`ALTER TABLE "kbk_absensi_koreksi" ADD COLUMN IF NOT EXISTS "approval_note" text;`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_absensi_final_harian" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "tanggal" date NOT NULL,
      "status_asli" varchar(30) NOT NULL,
      "status_final" varchar(30) NOT NULL,
      "sumber_final" varchar(30) NOT NULL DEFAULT 'koreksi_wali',
      "koreksi_terakhir_id" uuid REFERENCES "kbk_absensi_koreksi"("id") ON DELETE SET NULL,
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_piket_jadwal" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "hari_ke" integer NOT NULL,
      "shift_nama" varchar(60) NOT NULL,
      "jam_mulai" varchar(10),
      "jam_selesai" varchar(10),
      "lokasi_pos" varchar(150) NOT NULL,
      "is_active" boolean NOT NULL DEFAULT true,
      "teacher_duty_id" uuid REFERENCES "teacher_duties"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_piket_log" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "piket_jadwal_id" uuid REFERENCES "kbk_piket_jadwal"("id") ON DELETE SET NULL,
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "tanggal" date NOT NULL,
      "jam_checkin" varchar(10),
      "jam_checkout" varchar(10),
      "ringkasan_kejadian" text NOT NULL,
      "keamanan_catatan" text,
      "kebersihan_catatan" text,
      "insiden_catatan" text,
      "jumlah_terlambat_ditangani" integer NOT NULL DEFAULT 0,
      "jumlah_izin_diproses" integer NOT NULL DEFAULT 0,
      "jumlah_kelas_kosong_ditangani" integer NOT NULL DEFAULT 0,
      "synced_to_lkh" boolean NOT NULL DEFAULT false,
      "lkh_entry_id" uuid,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_piket_log" ADD COLUMN IF NOT EXISTS "keamanan_catatan" text;`);
  await db.execute(sql`ALTER TABLE "kbk_piket_log" ADD COLUMN IF NOT EXISTS "kebersihan_catatan" text;`);
  await db.execute(sql`ALTER TABLE "kbk_piket_log" ADD COLUMN IF NOT EXISTS "insiden_catatan" text;`);
  await db.execute(sql`ALTER TABLE "kbk_piket_log" ADD COLUMN IF NOT EXISTS "jumlah_kelas_kosong_ditangani" integer NOT NULL DEFAULT 0;`);
  await db.execute(sql`ALTER TABLE "kbk_piket_log" ADD COLUMN IF NOT EXISTS "lkh_entry_id" uuid;`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_perizinan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "tanggal" date NOT NULL,
      "jenis_izin" varchar(40) NOT NULL,
      "alasan" text NOT NULL,
      "jam_ke_mulai" integer,
      "jam_ke_selesai" integer,
      "jam_keluar_aktual" varchar(10),
      "estimasi_kembali" varchar(10),
      "jam_kembali_aktual" varchar(10),
      "status" varchar(30) NOT NULL DEFAULT 'disetujui',
      "penyetuju_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "pencatat_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "lampiran_url" text,
      "qr_token" varchar(64),
      "attachment_id" uuid,
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_perizinan" ADD COLUMN IF NOT EXISTS "qr_token" varchar(64);`);
  await db.execute(sql`ALTER TABLE "kbk_perizinan" ADD COLUMN IF NOT EXISTS "attachment_id" uuid;`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_pelanggaran_kategori" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kode" varchar(20) NOT NULL UNIQUE,
      "tipe" varchar(20) NOT NULL DEFAULT 'pelanggaran',
      "kategori" varchar(80) NOT NULL,
      "nama_pelanggaran" text NOT NULL,
      "tingkat" varchar(20) NOT NULL DEFAULT 'ringan',
      "poin_default" integer NOT NULL DEFAULT 5,
      "pedoman_pembinaan" text,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_pelanggaran_kategori" ADD COLUMN IF NOT EXISTS "tipe" varchar(20) NOT NULL DEFAULT 'pelanggaran';`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_pelanggaran_siswa" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "kategori_id" uuid REFERENCES "kbk_pelanggaran_kategori"("id") ON DELETE SET NULL,
      "tipe" varchar(20) NOT NULL DEFAULT 'pelanggaran',
      "tanggal" date NOT NULL,
      "lokasi" varchar(150),
      "deskripsi_kejadian" text,
      "poin_snapshot" integer NOT NULL DEFAULT 5,
      "sanksi_pembinaan" text,
      "pelapor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "status_penanganan" varchar(30) NOT NULL DEFAULT 'dicatat',
      "attachment_id" uuid,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_pelanggaran_siswa" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_pelanggaran_siswa" ADD COLUMN IF NOT EXISTS "tipe" varchar(20) NOT NULL DEFAULT 'pelanggaran';`);
  await db.execute(sql`ALTER TABLE "kbk_pelanggaran_siswa" ADD COLUMN IF NOT EXISTS "attachment_id" uuid;`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_surat_peringatan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "jenis_sp" varchar(30) NOT NULL,
      "nomor_surat" varchar(120) NOT NULL,
      "eoffice_surat_keluar_id" uuid REFERENCES "surat_keluars"("id") ON DELETE SET NULL,
      "verify_token" varchar(64),
      "tanggal_terbit" date NOT NULL,
      "tanggal_pemanggilan" varchar(80),
      "lokasi_pertemuan" varchar(150),
      "ringkasan_alasan" text NOT NULL,
      "poin_saat_terbit" integer NOT NULL DEFAULT 0,
      "status" varchar(30) NOT NULL DEFAULT 'menunggu_ttd',
      "penandatangan_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "konfirmasi_ortu_status" varchar(30) NOT NULL DEFAULT 'belum_respon',
      "konfirmasi_ortu_catatan" text,
      "konfirmasi_ortu_at" timestamp,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "verify_token" varchar(64);`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "sumber_pengajuan" varchar(30) NOT NULL DEFAULT 'guru_bk';`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "pengusul_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "penerbit_bk_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "disetujui_bk_at" timestamp;`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "catatan_bk" text;`);
  await db.execute(sql`ALTER TABLE "kbk_surat_peringatan" ADD COLUMN IF NOT EXISTS "ditandatangani_at" timestamp;`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_kbk_sp_status" ON "kbk_surat_peringatan" ("status");`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_binaan_kelas" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "employee_id" uuid NOT NULL REFERENCES "employees"("id") ON DELETE CASCADE,
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_topik" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "bidang" varchar(60) NOT NULL,
      "judul_topik" varchar(200) NOT NULL,
      "tingkat_sasaran" varchar(80),
      "materi_ringkas" text,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_masalah_kasus" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "konselor_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "topik_id" uuid REFERENCES "kbk_bk_topik"("id") ON DELETE SET NULL,
      "sumber_rujukan" varchar(80) NOT NULL,
      "judul_kasus_umum" varchar(255) NOT NULL,
      "tingkat_kerahasiaan" varchar(30) NOT NULL DEFAULT 'rahasia',
      "prioritas" varchar(20) NOT NULL DEFAULT 'sedang',
      "status" varchar(30) NOT NULL DEFAULT 'terbuka',
      "status_koordinasi_publik" text,
      "pengirim_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "mode_samaran" boolean NOT NULL DEFAULT false,
      "alias_nama" varchar(80),
      "jadwal_temu" varchar(100),
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_bk_masalah_kasus" ADD COLUMN IF NOT EXISTS "pengirim_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;`);
  await db.execute(sql`ALTER TABLE "kbk_bk_masalah_kasus" ADD COLUMN IF NOT EXISTS "mode_samaran" boolean NOT NULL DEFAULT false;`);
  await db.execute(sql`ALTER TABLE "kbk_bk_masalah_kasus" ADD COLUMN IF NOT EXISTS "alias_nama" varchar(80);`);
  await db.execute(sql`ALTER TABLE "kbk_bk_masalah_kasus" ADD COLUMN IF NOT EXISTS "jadwal_temu" varchar(100);`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_sesi_konseling" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kasus_id" uuid NOT NULL REFERENCES "kbk_bk_masalah_kasus"("id") ON DELETE CASCADE,
      "tanggal_sesi" varchar(60) NOT NULL,
      "metode" varchar(60) NOT NULL DEFAULT 'Tatap Muka Individual',
      "catatan_privat" text NOT NULL,
      "rencana_tindak_lanjut_umum" text,
      "konselor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_home_visit" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kasus_id" uuid REFERENCES "kbk_bk_masalah_kasus"("id") ON DELETE SET NULL,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "tanggal_kunjungan" date NOT NULL,
      "tim_kunjungan" varchar(255) NOT NULL,
      "pihak_ditemui" varchar(150) NOT NULL,
      "alamat_kunjungan" text,
      "laporan_privat" text NOT NULL,
      "rekomendasi_umum" text,
      "konfirmasi_ortu_status" varchar(30) NOT NULL DEFAULT 'belum_konfirmasi',
      "konfirmasi_ortu_catatan" text,
      "konfirmasi_ortu_at" timestamp,
      "konfirmasi_ortu_ip" varchar(64),
      "attachment_id" uuid,
      "created_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_bk_home_visit" ADD COLUMN IF NOT EXISTS "konfirmasi_ortu_status" varchar(30) NOT NULL DEFAULT 'belum_konfirmasi';`);
  await db.execute(sql`ALTER TABLE "kbk_bk_home_visit" ADD COLUMN IF NOT EXISTS "konfirmasi_ortu_catatan" text;`);
  await db.execute(sql`ALTER TABLE "kbk_bk_home_visit" ADD COLUMN IF NOT EXISTS "konfirmasi_ortu_at" timestamp;`);
  await db.execute(sql`ALTER TABLE "kbk_bk_home_visit" ADD COLUMN IF NOT EXISTS "konfirmasi_ortu_ip" varchar(64);`);
  await db.execute(sql`ALTER TABLE "kbk_bk_home_visit" ADD COLUMN IF NOT EXISTS "attachment_id" uuid;`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_bk_konferensi_kasus" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kasus_id" uuid REFERENCES "kbk_bk_masalah_kasus"("id") ON DELETE SET NULL,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "tanggal_konferensi" date NOT NULL,
      "peserta_ringkas" varchar(255) NOT NULL,
      "kesepakatan_umum" text NOT NULL,
      "laporan_privat" text NOT NULL,
      "konfirmasi_ortu_status" varchar(30) NOT NULL DEFAULT 'belum_konfirmasi',
      "konfirmasi_ortu_catatan" text,
      "konfirmasi_ortu_at" timestamp,
      "konfirmasi_ortu_ip" varchar(64),
      "created_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_import_batch" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "jenis_import" varchar(30) NOT NULL,
      "nama_file" varchar(255) NOT NULL,
      "total_baris" integer NOT NULL DEFAULT 0,
      "baris_valid" integer NOT NULL DEFAULT 0,
      "baris_error" integer NOT NULL DEFAULT 0,
      "diimpor_oleh_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_psikotes_hasil" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "tanggal_tes" date NOT NULL,
      "lembaga_penyelenggara" varchar(150),
      "iq_skor" integer,
      "iq_kategori" varchar(80),
      "gaya_belajar" varchar(80),
      "bakat_utama" text,
      "riasec_kode" varchar(40),
      "mbti_tipe" varchar(20),
      "rekomendasi_jurusan" text,
      "catatan_konselor" text,
      "batch_id" uuid REFERENCES "kbk_import_batch"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_penerimaan_pt" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "jalur_masuk" varchar(40) NOT NULL,
      "nama_kampus" varchar(200) NOT NULL,
      "jenis_kampus" varchar(30) NOT NULL DEFAULT 'PTN',
      "program_studi" varchar(200) NOT NULL,
      "status_penerimaan" varchar(40) NOT NULL DEFAULT 'diterima',
      "is_pilihan_final" boolean NOT NULL DEFAULT false,
      "beasiswa_info" varchar(150),
      "batch_id" uuid REFERENCES "kbk_import_batch"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_audit_akses_sensitif" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "role_saat_akses" varchar(50) NOT NULL,
      "modul" varchar(60) NOT NULL,
      "aksi" varchar(40) NOT NULL,
      "target_id" text,
      "student_id" uuid REFERENCES "student_profiles"("id") ON DELETE SET NULL,
      "ip_address" varchar(64),
      "keterangan" text,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`ALTER TABLE "kbk_audit_akses_sensitif" ADD COLUMN IF NOT EXISTS "ip_address" varchar(64);`);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "wk_pengurus_kelas" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "jabatan" varchar(80) NOT NULL,
      "periode" varchar(60),
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "wk_piket_kebersihan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "hari_ke" integer NOT NULL,
      "area_tugas" varchar(120) NOT NULL DEFAULT 'Ruang Kelas',
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "wk_jurnal_pembinaan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "wali_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "academic_year_id" uuid REFERENCES "academic_years"("id") ON DELETE SET NULL,
      "tanggal" date NOT NULL,
      "kategori" varchar(60) NOT NULL,
      "judul" varchar(200) NOT NULL,
      "catatan" text NOT NULL,
      "tindak_lanjut" text,
      "rujuk_bk" boolean NOT NULL DEFAULT false,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "gp_kelas_kosong_log" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "tanggal" date NOT NULL,
      "jam_ke" varchar(20) NOT NULL,
      "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE CASCADE,
      "teaching_subject_id" uuid REFERENCES "teaching_subjects"("id") ON DELETE SET NULL,
      "guru_asal_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "status_guru" varchar(40) NOT NULL DEFAULT 'Belum Hadir',
      "tindakan" varchar(40) NOT NULL DEFAULT 'Tugas Mandiri',
      "pengganti_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "catatan_tugas" text,
      "pencatat_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "gp_buku_tamu" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "nama_tamu" varchar(150) NOT NULL,
      "instansi" varchar(150),
      "no_hp" varchar(40),
      "kategori_tamu" varchar(40) NOT NULL DEFAULT 'Umum',
      "keperluan" text NOT NULL,
      "pihak_dituju_employee_id" uuid REFERENCES "employees"("id") ON DELETE SET NULL,
      "pihak_dituju_nama" varchar(150),
      "waktu_masuk" timestamp NOT NULL DEFAULT now(),
      "waktu_keluar" timestamp,
      "status" varchar(30) NOT NULL DEFAULT 'sedang_berkunjung',
      "pencatat_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "retensi_hapus_pada" timestamp NOT NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_private_attachments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "modul" varchar(50) NOT NULL,
      "owner_record_id" uuid,
      "student_id" uuid REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "file_name" varchar(255) NOT NULL,
      "stored_path" text NOT NULL,
      "mime_type" varchar(100) NOT NULL,
      "file_size" integer NOT NULL DEFAULT 0,
      "uploaded_by_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_kbk_perizinan_tgl" ON "kbk_perizinan" ("tanggal");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_kbk_pelanggaran_stu_ay" ON "kbk_pelanggaran_siswa" ("student_id", "academic_year_id");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_wk_jurnal_class" ON "wk_jurnal_pembinaan" ("class_id", "tanggal");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_gp_tamu_retensi" ON "gp_buku_tamu" ("retensi_hapus_pada");`);
}
