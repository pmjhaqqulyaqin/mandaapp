import { sql, eq } from 'drizzle-orm';
import { v4 as uuidv4 } from 'uuid';
import { db } from './index';
import {
  eofficeKodeJabatans,
  eofficeSettings,
  jenisSurats,
  masterKkas,
  siteSettings,
} from './schema';
import logger from '../lib/logger';

export const PMA_DEFAULT_TEMPLATES = [
  {
    namaJenis: 'Surat Dinas (Eksternal)',
    kodeJenis: 'SD',
    kategoriPma: 'korespondensi_eksternal',
    kodeNaskah: 'SD',
    formatPenomoran: '{{derajat}}/{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: true,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'HM.01',
    keterangan: 'Korespondensi eksternal resmi (PMA 12/2026 hal. 54–55, memakai pemisah / dan derajat SR/R/T/B).',
  },
  {
    namaJenis: 'Surat Keputusan (SK)',
    kodeJenis: 'SK',
    kategoriPma: 'arahan_penetapan',
    kodeNaskah: 'SK',
    formatPenomoran: 'Nomor {{nomor_urut}} Tahun {{tahun}}',
    butuhKka: false,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'pma_natural',
    kodeKkaDefault: null,
    keterangan: 'Naskah dinas penetapan Kepala Madrasah (seri nomor urut terpisah per tahun takwim).',
  },
  {
    namaJenis: 'Surat Tugas / Perintah',
    kodeJenis: 'ST',
    kategoriPma: 'arahan_penugasan',
    kodeNaskah: 'ST',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KP.01',
    keterangan: 'Naskah dinas penugasan pegawai/guru (tanpa prefix derajat keamanan, PMA 12/2026 hal. 54).',
  },
  {
    namaJenis: 'Nota Dinas (Internal)',
    kodeJenis: 'ND',
    kategoriPma: 'korespondensi_internal',
    kodeNaskah: 'ND',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'OT.01',
    keterangan: 'Korespondensi internal antarpejabat di lingkungan madrasah (PMA 12/2026 hal. 54).',
  },
  {
    namaJenis: 'Surat Undangan Internal',
    kodeJenis: 'UND',
    kategoriPma: 'korespondensi_internal',
    kodeNaskah: 'UND',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'UM.00',
    keterangan: 'Undangan rapat/kegiatan kedinasan internal madrasah (PMA 12/2026 hal. 20, 54).',
  },
  {
    namaJenis: 'Surat Edaran (SE)',
    kodeJenis: 'SE',
    kategoriPma: 'arahan_pengaturan',
    kodeNaskah: 'SE',
    formatPenomoran: 'Nomor {{nomor_urut}} Tahun {{tahun}}',
    butuhKka: false,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'OT.01',
    keterangan: 'Pemberitahuan resmi ketentuan/kebijakan Kepala Madrasah (tetap mengikuti seri utama non-SK).',
  },
  {
    namaJenis: 'Surat Keterangan (SKet)',
    kodeJenis: 'SKet',
    kategoriPma: 'khusus',
    kodeNaskah: 'SKet',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KS.00',
    keterangan: 'Naskah khusus keterangan siswa/pegawai (PMA 12/2026 hal. 52, 56).',
  },
  {
    namaJenis: 'Berita Acara (BA)',
    kodeJenis: 'BA',
    kategoriPma: 'khusus',
    kodeNaskah: 'BA',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KP.01',
    keterangan: 'Naskah khusus catatan kegiatan/serah terima/rapat resmi (PMA 12/2026 hal. 52, 55).',
  },
  {
    namaJenis: 'Surat Kuasa (SKu)',
    kodeJenis: 'SKu',
    kategoriPma: 'khusus',
    kodeNaskah: 'SKu',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KP.01',
    keterangan: 'Naskah khusus pelimpahan wewenang tertentu (PMA 12/2026 hal. 52, 56).',
  },
  {
    namaJenis: 'Surat Pengantar (SPen)',
    kodeJenis: 'SPen',
    kategoriPma: 'khusus',
    kodeNaskah: 'SPen',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'OT.01',
    keterangan: 'Naskah khusus pengantar pengiriman berkas/dokumen (PMA 12/2026 hal. 52, 56).',
  },
  {
    namaJenis: 'Pengumuman (Peng)',
    kodeJenis: 'Peng',
    kategoriPma: 'khusus',
    kodeNaskah: 'Peng',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'HM.00',
    keterangan: 'Pemberitahuan resmi terbuka kepada warga madrasah/masyarakat (PMA 12/2026 hal. 52, 57).',
  },
  {
    namaJenis: 'Rekomendasi (Rek)',
    kodeJenis: 'Rek',
    kategoriPma: 'lainnya',
    kodeNaskah: 'Rek',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KS.03',
    keterangan: 'Naskah lainnya rekomendasi peserta didik/pegawai (PMA 12/2026 hal. 53).',
  },
  {
    namaJenis: 'Sertifikat (Sert)',
    kodeJenis: 'Sert',
    kategoriPma: 'lainnya',
    kodeNaskah: 'Sert',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'PP.00',
    keterangan: 'Naskah lainnya sertifikat kegiatan/pelatihan (PMA 12/2026 hal. 53, 58).',
  },
  {
    namaJenis: 'Piagam Penghargaan (PiP)',
    kodeJenis: 'PiP',
    kategoriPma: 'lainnya',
    kodeNaskah: 'PiP',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KS.03',
    keterangan: 'Naskah lainnya penghargaan prestasi/pengabdian (PMA 12/2026 hal. 53).',
  },
  {
    namaJenis: 'SPTJM',
    kodeJenis: 'SPTJM',
    kategoriPma: 'lainnya',
    kodeNaskah: 'SPTJM',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: false,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KU.00',
    keterangan: 'Surat Pernyataan Tanggung Jawab Mutlak (PMA 12/2026 hal. 53).',
  },
  {
    namaJenis: 'Surat Pernyataan (SPer)',
    kodeJenis: 'SPer',
    kategoriPma: 'lainnya',
    kodeNaskah: 'SPer',
    formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{kode_naskah}}/{{bulan}}/{{tahun}}',
    butuhKka: true,
    butuhDerajat: false,
    butuhMandat: true,
    digitUrutMode: 'global_setting',
    kodeKkaDefault: 'KP.01',
    keterangan: 'Surat Pernyataan resmi pejabat/pegawai (PMA 12/2026 hal. 53).',
  },
];

export const PMA_DEFAULT_KKAS = [
  { kode: 'KS.05', keterangan: 'Kesiswaan — Pembinaan, Kedisiplinan, Pelanggaran & Pemanggilan Wali', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'KS.00', keterangan: 'Kesiswaan — Data Induk, Mutasi & Surat Keterangan Siswa', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'KS.01', keterangan: 'Kesiswaan — Penerimaan Peserta Didik Baru (PMB/PPDB)', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'KS.02', keterangan: 'Kesiswaan — Kehadiran, Perizinan & Ketertiban Siswa', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'KS.03', keterangan: 'Kesiswaan — Prestasi, Organisasi Siswa & Ekstrakurikuler', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'KS.04', keterangan: 'Kesiswaan — Beasiswa & Bantuan Sosial Peserta Didik', bidang: 'Kesiswaan', isKesiswaan: true },
  { kode: 'PP.00', keterangan: 'Pendidikan & Pengajaran — Kurikulum, KBM & Pembinaan Akademik', bidang: 'Pendidikan & Pengajaran', isKesiswaan: true },
  { kode: 'PP.01', keterangan: 'Pendidikan & Pengajaran — Evaluasi, Ujian, Rapor & Ijazah', bidang: 'Pendidikan & Pengajaran', isKesiswaan: false },
  { kode: 'OT.00', keterangan: 'Organisasi — Kelembagaan, Struktur & Tata Kerja', bidang: 'Organisasi & Tata Laksana', isKesiswaan: false },
  { kode: 'OT.01', keterangan: 'Tata Laksana — Program Kerja, SOP, Koordinasi & Laporan', bidang: 'Organisasi & Tata Laksana', isKesiswaan: false },
  { kode: 'KP.01', keterangan: 'Kepegawaian — Administrasi, Penugasan, Izin & Cuti Pegawai', bidang: 'Kepegawaian', isKesiswaan: false },
  { kode: 'KP.07.1', keterangan: 'Kepegawaian — Pembinaan & Penegakan Disiplin Pegawai', bidang: 'Kepegawaian', isKesiswaan: false },
  { kode: 'KU.00', keterangan: 'Keuangan — Rencana Anggaran, Belanja & Pertanggungjawaban', bidang: 'Keuangan', isKesiswaan: false },
  { kode: 'HM.00', keterangan: 'Kehumasan — Penerangan, Publikasi & Pengumuman Resmi', bidang: 'Kehumasan', isKesiswaan: false },
  { kode: 'HM.01', keterangan: 'Kehumasan — Hubungan Kelembagaan, Mitra & Masyarakat', bidang: 'Kehumasan', isKesiswaan: false },
  { kode: 'UM.00', keterangan: 'Umum — Ketatausahaan, Perlengkapan, Sarpras & Undangan', bidang: 'Umum & Sarpras', isKesiswaan: false },
];

export const PMA_DEFAULT_KODE_JABATANS = [
  {
    kode: 'MA.18.07',
    namaJabatan: 'Kepala MAN 2 Lombok Timur (Kode Satker / Utama)',
    jabatanTampil: 'Kepala Madrasah Aliyah Negeri 2 Lombok Timur',
    isMandatDefault: false,
    isDefault: true,
    urutan: 1,
  },
  {
    kode: 'TU',
    namaJabatan: 'Kepala Urusan Tata Usaha',
    jabatanTampil: 'Kepala Urusan Tata Usaha',
    isMandatDefault: true,
    isDefault: false,
    urutan: 2,
  },
  {
    kode: 'WKM-KUR',
    namaJabatan: 'Wakil Kepala Madrasah Bidang Kurikulum',
    jabatanTampil: 'Wakil Kepala Bidang Kurikulum',
    isMandatDefault: false,
    isDefault: false,
    urutan: 3,
  },
  {
    kode: 'WKM-KES',
    namaJabatan: 'Wakil Kepala Madrasah Bidang Kesiswaan',
    jabatanTampil: 'Wakil Kepala Bidang Kesiswaan',
    isMandatDefault: false,
    isDefault: false,
    urutan: 4,
  },
  {
    kode: 'WKM-HUM',
    namaJabatan: 'Wakil Kepala Madrasah Bidang Humas',
    jabatanTampil: 'Wakil Kepala Bidang Humas',
    isMandatDefault: false,
    isDefault: false,
    urutan: 5,
  },
  {
    kode: 'WKM-SAR',
    namaJabatan: 'Wakil Kepala Madrasah Bidang Sarpras',
    jabatanTampil: 'Wakil Kepala Bidang Sarana dan Prasarana',
    isMandatDefault: false,
    isDefault: false,
    urutan: 6,
  },
];

export function stripAcademicTitles(rawName?: string | null): string {
  if (!rawName) return '';
  let name = rawName.trim();
  const frontPrefixes = /^(Prof\.|Dr\.|Drs\.|Dra\.|Ir\.|H\.|Hj\.|KH\.|K\.H\.|TGH\.|Ust\.|Ustadz)\s+/i;
  for (let i = 0; i < 4; i++) {
    name = name.replace(frontPrefixes, '').trim();
  }
  name = name.replace(/,\s*(S\.[A-Za-z.]+|M\.[A-Za-z.]+|Ph\.D|D\.Th|Pd\.I|Ag\.?|Si\.?|Kom\.?|Sos\.?|H\.?|E\.?|M\.Pd\.?|M\.Si\.?|M\.Ag\.?).*$/i, '').trim();
  return name.replace(/\s{2,}/g, ' ').replace(/,+$/, '').trim();
}

export async function ensureEofficePma12Tables() {
  logger.info('Checking E-Office PMA 12/2026 tables...');

  await db.execute(sql`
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
  `);

  await db.execute(sql`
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
  `);

  await db.execute(sql`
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
  `);

  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kategori_pma" varchar(60) DEFAULT 'korespondensi_eksternal';`);
  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kode_naskah" varchar(30);`);
  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "butuh_mandat" boolean DEFAULT true;`);
  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "digit_urut_mode" varchar(30) DEFAULT 'global_setting';`);
  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "kode_kka_default" varchar(50);`);
  await db.execute(sql`ALTER TABLE "jenis_surats" ADD COLUMN IF NOT EXISTS "keterangan" text;`);

  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "mandat_jenis" varchar(20) DEFAULT 'langsung';`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "kode_jabatan_mandat" varchar(60);`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "sifat" varchar(30) DEFAULT 'Biasa';`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "jumlah_lampiran" integer DEFAULT 0;`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "satuan_lampiran" varchar(30) DEFAULT 'lembar';`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "nomor_salinan" varchar(50);`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "keterangan_akses" text;`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "paraf_logs_json" jsonb DEFAULT '[]'::jsonb;`);
  await db.execute(sql`ALTER TABLE "surat_keluars" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now();`);

  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "status_dokumen" varchar(20) DEFAULT 'Asli';`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "lampiran_text" varchar(120);`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "kka_kode" varchar(50);`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "unit_tujuan" varchar(150);`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "sumber_media" varchar(30) DEFAULT 'fisik';`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "status_disposisi" varchar(30) DEFAULT 'menunggu';`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "catatan_pimpinan" text;`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "tanggal_penyelesaian" date;`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "tanggal_diajukan_kembali" date;`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "penerima_ekspedisi" varchar(150);`);
  await db.execute(sql`ALTER TABLE "surat_masuk" ADD COLUMN IF NOT EXISTS "updated_at" timestamp DEFAULT now();`);

  await db.execute(sql`ALTER TABLE "master_kka" ADD COLUMN IF NOT EXISTS "bidang" varchar(80) DEFAULT 'Umum';`);
  await db.execute(sql`ALTER TABLE "master_kka" ADD COLUMN IF NOT EXISTS "is_kesiswaan" boolean DEFAULT false;`);

  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_kka_kode" varchar(50) DEFAULT 'KS.05';`);
  await db.execute(sql`ALTER TABLE "kbk_pengaturan" ADD COLUMN IF NOT EXISTS "eoffice_derajat_kode" varchar(20) DEFAULT 'B';`);

  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_surat_keluars_tahun_urut" ON "surat_keluars" ("tahun", "nomor_urut");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_surat_masuk_tahun_urut" ON "surat_masuk" ("tahun", "nomor_urut");`);
  await db.execute(sql`CREATE INDEX IF NOT EXISTS "idx_disposisi_logs_masuk" ON "eoffice_disposisi_logs" ("surat_masuk_id", "created_at");`);

  // Seed eoffice_settings default if empty (pulling safe fallback from site_settings)
  const existingSettings = await db.select().from(eofficeSettings).limit(1);
  if (existingSettings.length === 0) {
    const siteRows = await db.select().from(siteSettings);
    const map: Record<string, string> = {};
    for (const r of siteRows) {
      if (r.value) map[r.key] = r.value;
    }
    const cleanedKamad = stripAcademicTitles(map['principal_name'] || '');
    await db.insert(eofficeSettings).values({
      kodeJabatanDefault: 'MA.18.07',
      barisKankemenag: 'KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR',
      namaMadrasahResmi: (map['school_name'] || 'MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR').toUpperCase(),
      alamatKop: map['address'] || 'Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur 83611',
      teleponKop: map['phone'] || '(0376) 21xxx',
      websiteKop: 'www.mandualotim.sch.id',
      namaKamadTanpaGelar: cleanedKamad || null,
      nipKamad: map['principal_nip'] || null,
      useLeadingZero: false,
      leadingZeroLength: 3,
      kkaKesiswaanDefault: 'KS.05',
    });
  }

  // Seed Kode Jabatan defaults
  for (const kj of PMA_DEFAULT_KODE_JABATANS) {
    await db
      .insert(eofficeKodeJabatans)
      .values({ id: uuidv4(), ...kj })
      .onConflictDoNothing({ target: eofficeKodeJabatans.kode });
  }

  // Seed Master KKA defaults (including KKA Kesiswaan)
  for (const kka of PMA_DEFAULT_KKAS) {
    const existingKka = await db.select().from(masterKkas).where(eq(masterKkas.kode, kka.kode)).limit(1);
    if (existingKka.length === 0) {
      await db.insert(masterKkas).values({ id: uuidv4(), ...kka, aktif: true });
    } else if (existingKka[0].isKesiswaan !== kka.isKesiswaan || !existingKka[0].bidang || existingKka[0].bidang === 'Umum') {
      await db
        .update(masterKkas)
        .set({ bidang: kka.bidang, isKesiswaan: kka.isKesiswaan })
        .where(eq(masterKkas.id, existingKka[0].id));
    }
  }

  // Non-destructive upgrade of legacy SD template format (- to /) & seed missing PMA 12/2026 templates
  await db
    .update(jenisSurats)
    .set({
      formatPenomoran: '{{derajat}}/{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}',
      kategoriPma: 'korespondensi_eksternal',
      kodeNaskah: 'SD',
      butuhMandat: true,
      digitUrutMode: 'global_setting',
      updatedAt: new Date(),
    })
    .where(eq(jenisSurats.formatPenomoran, '{{derajat}}-{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}'));

  const allExistingJenis = await db.select().from(jenisSurats);
  const existingCodes = new Set(allExistingJenis.map((j) => (j.kodeJenis || '').toUpperCase()));

  for (const tpl of PMA_DEFAULT_TEMPLATES) {
    if (!existingCodes.has(tpl.kodeJenis.toUpperCase())) {
      await db.insert(jenisSurats).values({
        id: uuidv4(),
        namaJenis: tpl.namaJenis,
        kodeJenis: tpl.kodeJenis,
        kategoriPma: tpl.kategoriPma,
        kodeNaskah: tpl.kodeNaskah,
        formatPenomoran: tpl.formatPenomoran,
        butuhKka: tpl.butuhKka,
        butuhDerajat: tpl.butuhDerajat,
        butuhMandat: tpl.butuhMandat,
        digitUrutMode: tpl.digitUrutMode,
        kodeKkaDefault: tpl.kodeKkaDefault,
        keterangan: tpl.keterangan,
        aktif: true,
      });
    } else {
      const matched = allExistingJenis.find((j) => (j.kodeJenis || '').toUpperCase() === tpl.kodeJenis.toUpperCase());
      if (matched && (!matched.kodeNaskah || !matched.kategoriPma)) {
        await db
          .update(jenisSurats)
          .set({
            kategoriPma: matched.kategoriPma || tpl.kategoriPma,
            kodeNaskah: matched.kodeNaskah || tpl.kodeNaskah,
            butuhMandat: matched.butuhMandat ?? tpl.butuhMandat,
            digitUrutMode: matched.digitUrutMode || tpl.digitUrutMode,
            kodeKkaDefault: matched.kodeKkaDefault ?? tpl.kodeKkaDefault,
            keterangan: matched.keterangan || tpl.keterangan,
          })
          .where(eq(jenisSurats.id, matched.id));
      }
    }
  }

  logger.info('E-Office PMA 12/2026 tables verified.');
}
