import crypto from "crypto";
import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { academicYears } from "../../db/schema";

export const PRIVATE_GW_UPLOAD_DIR = path.resolve(process.cwd(), "private_uploads", "gw");

export function ensurePrivateGwUploadDir() {
  if (!fs.existsSync(PRIVATE_GW_UPLOAD_DIR)) {
    fs.mkdirSync(PRIVATE_GW_UPLOAD_DIR, { recursive: true });
  }
}

export function sha256Token(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function generateReadableToken(): string {
  return crypto.randomBytes(6).toString("hex").toUpperCase();
}

export const JALUR_PASCA_LULUS_LIST = [
  "PTN",
  "PTS",
  "PTKIN",
  "PTKIS",
  "Politeknik / Pendidikan Vokasi",
  "Akademi / Sekolah Kedinasan",
  "Pendidikan / Pelatihan Keterampilan",
  "Bekerja",
  "Berwirausaha",
  "Belum Menentukan Pilihan",
  "Pilihan Lainnya",
] as const;

export const BIDANG_JURUSAN_LIST = [
  "Kedokteran dan Kesehatan",
  "Teknik dan Rekayasa",
  "Teknologi Informasi dan Komputer",
  "Pendidikan dan Keguruan",
  "Ekonomi dan Bisnis",
  "Akuntansi dan Keuangan",
  "Hukum",
  "Ilmu Sosial dan Politik",
  "Psikologi",
  "Pertanian dan Peternakan",
  "Sains dan Matematika",
  "Komunikasi dan Media",
  "Bahasa dan Sastra",
  "Studi Islam dan Keagamaan",
  "Seni dan Desain",
  "Pariwisata",
  "Bidang Lainnya",
] as const;

export const PDP_KATEGORI_LIST = [
  { key: "akademik", label: "Peningkatan Prestasi Akademik" },
  { key: "kedisiplinan", label: "Peningkatan Kedisiplinan" },
  { key: "komunikasi", label: "Kemampuan Komunikasi" },
  { key: "kepemimpinan", label: "Pengembangan Kepemimpinan" },
  { key: "bahasa", label: "Kemampuan Bahasa (Arab/Inggris/Indo)" },
  { key: "teknologi", label: "Keterampilan Teknologi / IT" },
  { key: "olahraga", label: "Bakat Olahraga" },
  { key: "seni_kreativitas", label: "Seni dan Kreativitas" },
  { key: "karakter_tanggung_jawab", label: "Penguatan Karakter & Tanggung Jawab" },
  { key: "sosial", label: "Kemampuan Sosial & Empati" },
  { key: "keagamaan", label: "Kegiatan Keagamaan & Akhlak (KBC)" },
  { key: "lainnya", label: "Target Pengembangan Lainnya" },
] as const;

export const MONITORING_11_ASPEK = [
  { key: "akademik", label: "Perkembangan Akademik" },
  { key: "kehadiran", label: "Keteraturan Kehadiran" },
  { key: "kedisiplinan", label: "Kedisiplinan & Komitmen" },
  { key: "tanggung_jawab", label: "Tanggung Jawab Belajar" },
  { key: "kemandirian", label: "Kemandirian" },
  { key: "interaksi_sosial", label: "Interaksi Sosial" },
  { key: "kepemimpinan", label: "Kepemimpinan" },
  { key: "minat_bakat", label: "Eksplorasi Minat & Bakat" },
  { key: "prestasi", label: "Capaian & Prestasi" },
  { key: "organisasi", label: "Keterlibatan Organisasi / Ekstra" },
  { key: "kesiapan_studi", label: "Kesiapan Studi Lanjut & Masa Depan" },
] as const;

export const MONITORING_RATING_NETRAL = [
  "Berkembang Sangat Baik",
  "Berkembang Sesuai Harapan",
  "Sedang Bertumbuh",
  "Memerlukan Pendampingan Lebih Lanjut",
] as const;

export const DEFAULT_CHECKLIST_KESIAPAN_XII = [
  { kode: "01_jalur", nama: "Menentukan jalur pasca-lulus utama & alternatif" },
  { kode: "02_prodi", nama: "Menentukan program studi / bidang keahlian tujuan" },
  { kode: "03_kampus", nama: "Mengenali profil perguruan tinggi / lembaga tujuan" },
  { kode: "04_seleksi", nama: "Mengetahui jalur seleksi aktif tahun berjalan" },
  { kode: "05_syarat", nama: "Memahami persyaratan nilai, dokumen, atau portofolio" },
  { kode: "06_berkas", nama: "Menyiapkan berkas inti (NISN tervalidasi, rapor, pas foto, karya)" },
  { kode: "07_jadwal", nama: "Mencatat jadwal resmi pendaftaran & verifikasi akun seleksi" },
  { kode: "08_beasiswa", nama: "Menelusuri informasi & syarat beasiswa yang relevan" },
  { kode: "09_konsultasi", nama: "Melakukan konsultasi final bersama Guru Wali & Orang Tua" },
  { kode: "10_pembekalan", nama: "Mengikuti tryout / pembekalan / simulasi seleksi" },
] as const;

export function todayWitaStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export async function getActiveAcademicYear() {
  const [ay] = await db
    .select({ id: academicYears.id, tahunAjaran: academicYears.tahunAjaran })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1);
  if (!ay) return null;
  const month = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar", month: "2-digit" }).format(new Date()));
  const semester = month >= 7 ? "Ganjil" : "Genap";
  return { ...ay, year: ay.tahunAjaran, semester };
}

export function isClassTwelveName(className?: string | null): boolean {
  const upper = (className || "").trim().toUpperCase();
  return /^XII(\b|\s|-|_|\.)/.test(upper) || upper === "12" || /^12(\b|\s|-)/.test(upper);
}
