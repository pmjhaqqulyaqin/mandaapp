import { API_BASE_URL } from '../../lib/api';

export const SERVER_BASE_URL = API_BASE_URL.replace(/\/api$/, '');

export function resolveEofficeFileUrl(fileUrl?: string | null): string {
  if (!fileUrl) return '';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  return fileUrl.startsWith('/') ? `${SERVER_BASE_URL}${fileUrl}` : `${SERVER_BASE_URL}/${fileUrl}`;
}

export const PMA_KATEGORI_LABELS: Record<string, string> = {
  arahan_pengaturan: 'Arahan — Pengaturan (SE/Peraturan)',
  arahan_penetapan: 'Arahan — Penetapan (SK)',
  arahan_penugasan: 'Arahan — Penugasan (ST/Perintah)',
  korespondensi_internal: 'Korespondensi Internal (ND/Undangan)',
  korespondensi_eksternal: 'Korespondensi Eksternal (Surat Dinas)',
  khusus: 'Naskah Khusus (SKet, BA, SKu, SPen, Peng)',
  lainnya: 'Naskah Lainnya (Sert, Rek, SPTJM, SPer)',
};

export const DERAJAT_OPTIONS = [
  { code: 'B', label: 'Biasa (B)', ink: 'Tinta Hitam', desc: 'Surat terbuka untuk pegawai / pihak berkepentingan', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/50' },
  { code: 'T', label: 'Terbatas (T)', ink: 'Tinta Hitam', desc: 'Hanya untuk pimpinan & pejabat berwenang terkait', badgeClass: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700' },
  { code: 'R', label: 'Rahasia (R)', ink: 'Tinta Merah', desc: 'Dilindungi & hanya diakses pimpinan berwenang (+ nomor salinan)', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/50' },
  { code: 'SR', label: 'Sangat Rahasia (SR)', ink: 'Tinta Merah', desc: 'Sangat rahasia, amplop rangkap 2 & akses sangat terbatas', badgeClass: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-950/70 dark:text-red-200 dark:border-red-800' },
];

export const MANDAT_OPTIONS = [
  { value: 'langsung', label: 'Langsung (Penandatangan Utama)', hint: 'Menggunakan 1 kode jabatan utama' },
  { value: 'an', label: 'Atas Nama (a.n.)', hint: 'Menggunakan 2 kode jabatan: [Pemberi Mandat]/[Pelaksana]' },
  { value: 'ub', label: 'Untuk Beliau (u.b.)', hint: 'Pelimpahan lanjutan: 2 kode jabatan [Mandat]/[Pelaksana]' },
  { value: 'plt', label: 'Pelaksana Tugas (Plt.)', hint: 'Pejabat pelaksana tugas sementara' },
  { value: 'plh', label: 'Pelaksana Harian (Plh.)', hint: 'Pejabat pelaksana harian sementara' },
];

export const SIFAT_OPTIONS = ['Biasa', 'Segera', 'Sangat Segera'];

export const SATUAN_LAMPIRAN_OPTIONS = ['lembar', 'dokumen', 'berkas', 'bundel'];

export const DISPOSISI_UNITS_DEFAULT = [
  'Kepala Urusan Tata Usaha',
  'Wakamad Kurikulum',
  'Wakamad Kesiswaan',
  'Wakamad Humas',
  'Wakamad Sarana & Prasarana',
  'Koordinator Bimbingan & Konseling',
  'Bendahara / Keuangan',
  'Operator / Tim Data',
];

export const DISPOSISI_PETUNJUK_DEFAULT = [
  'Setuju',
  'Tolak',
  'Teliti & Pendapat',
  'Untuk Diketahui',
  'Selesaikan',
  'Sesuai Catatan',
  'Untuk Perhatian',
  'Edarkan',
  'Agendakan',
  'Jawab',
  'Perbaiki',
  'Bicarakan dengan Saya',
  'Bicarakan Bersama',
  'Ingatkan',
  'Simpan / Arsip',
  'Disiapkan',
  'Hadiri / Wakili',
];

export function getDerajatMeta(code?: string | null) {
  const normalized = (code || 'B').trim().toUpperCase();
  return DERAJAT_OPTIONS.find((d) => d.code === normalized) || DERAJAT_OPTIONS[0];
}

export function angkaTerbilangSatuDigit(n?: number | null, satuan = 'berkas'): string {
  const qty = Number(n) || 0;
  if (qty <= 0) return '-';
  const words = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan'];
  if (qty >= 1 && qty <= 9) {
    return `${words[qty]} ${satuan}`;
  }
  return `${qty} ${satuan}`;
}

export function stripAcademicTitlesClient(rawName?: string | null): string {
  if (!rawName) return '';
  let name = rawName.trim();
  const frontPrefixes = /^(Prof\.|Dr\.|Drs\.|Dra\.|Ir\.|H\.|Hj\.|KH\.|K\.H\.|TGH\.|Ust\.|Ustadz)\s+/i;
  for (let i = 0; i < 4; i++) {
    name = name.replace(frontPrefixes, '').trim();
  }
  name = name.replace(/,\s*(S\.[A-Za-z.]+|M\.[A-Za-z.]+|Ph\.D|D\.Th|Pd\.I|Ag\.?|Si\.?|Kom\.?|Sos\.?|H\.?|E\.?|M\.Pd\.?|M\.Si\.?|M\.Ag\.?).*$/i, '').trim();
  return name.replace(/\s{2,}/g, ' ').replace(/,+$/, '').trim();
}
