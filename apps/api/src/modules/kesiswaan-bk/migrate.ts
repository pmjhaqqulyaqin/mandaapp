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
      "izinkan_wali_lihat_minat_psikotes" boolean NOT NULL DEFAULT true,
      "izinkan_ortu_lihat_minat_psikotes" boolean NOT NULL DEFAULT true,
      "ortu_tampil_kehadiran" boolean NOT NULL DEFAULT true,
      "ortu_tampil_perizinan" boolean NOT NULL DEFAULT true,
      "ortu_tampil_kedisiplinan" boolean NOT NULL DEFAULT true,
      "ortu_tampil_sp" boolean NOT NULL DEFAULT true,
      "ortu_tampil_pt" boolean NOT NULL DEFAULT true,
      "integrasi_eoffice_sp" boolean NOT NULL DEFAULT true,
      "kirim_wa_perizinan" boolean NOT NULL DEFAULT true,
      "kirim_wa_sp" boolean NOT NULL DEFAULT true,
      "updated_by" text REFERENCES "user"("id") ON DELETE SET NULL,
      "updated_at" timestamp DEFAULT now()
    );
  `);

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
      "created_at" timestamp DEFAULT now()
    );
  `);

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
      "jumlah_terlambat_ditangani" integer NOT NULL DEFAULT 0,
      "jumlah_izin_diproses" integer NOT NULL DEFAULT 0,
      "synced_to_lkh" boolean NOT NULL DEFAULT false,
      "created_at" timestamp DEFAULT now()
    );
  `);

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
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_pelanggaran_kategori" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "kode" varchar(20) NOT NULL UNIQUE,
      "kategori" varchar(80) NOT NULL,
      "nama_pelanggaran" text NOT NULL,
      "tingkat" varchar(20) NOT NULL DEFAULT 'ringan',
      "poin_default" integer NOT NULL DEFAULT 5,
      "pedoman_pembinaan" text,
      "is_active" boolean NOT NULL DEFAULT true,
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_pelanggaran_siswa" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "kategori_id" uuid REFERENCES "kbk_pelanggaran_kategori"("id") ON DELETE SET NULL,
      "tanggal" date NOT NULL,
      "lokasi" varchar(150),
      "deskripsi_kejadian" text,
      "poin_snapshot" integer NOT NULL DEFAULT 5,
      "sanksi_pembinaan" text,
      "pelapor_user_id" text REFERENCES "user"("id") ON DELETE SET NULL,
      "status_penanganan" varchar(30) NOT NULL DEFAULT 'dicatat',
      "created_at" timestamp DEFAULT now()
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "kbk_surat_peringatan" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "student_id" uuid NOT NULL REFERENCES "student_profiles"("id") ON DELETE CASCADE,
      "class_id" uuid REFERENCES "classes"("id") ON DELETE SET NULL,
      "jenis_sp" varchar(30) NOT NULL,
      "nomor_surat" varchar(120) NOT NULL,
      "eoffice_surat_keluar_id" uuid REFERENCES "surat_keluars"("id") ON DELETE SET NULL,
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
      "created_at" timestamp DEFAULT now(),
      "updated_at" timestamp DEFAULT now()
    );
  `);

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
      "keterangan" text,
      "created_at" timestamp DEFAULT now()
    );
  `);
}
