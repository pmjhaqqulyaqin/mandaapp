-- 0036: Alur berjenjang Surat Peringatan (SP) & Pemanggilan Orang Tua
-- Wali Kelas mengusulkan (diusulkan_bk) -> Guru BK menyetujui/menerbitkan + tarik nomor E-Office (menunggu_ttd) -> Kepala Madrasah menandatangani (terbit).

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "sumber_pengajuan" varchar(30) NOT NULL DEFAULT 'guru_bk';

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "pengusul_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "penerbit_bk_user_id" text REFERENCES "user"("id") ON DELETE SET NULL;

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "disetujui_bk_at" timestamp;

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "catatan_bk" text;

ALTER TABLE "kbk_surat_peringatan"
  ADD COLUMN IF NOT EXISTS "ditandatangani_at" timestamp;

CREATE INDEX IF NOT EXISTS "idx_kbk_sp_status" ON "kbk_surat_peringatan" ("status");
