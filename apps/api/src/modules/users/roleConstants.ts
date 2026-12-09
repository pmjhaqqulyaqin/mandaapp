export interface SystemRoleSeed {
  slug: string;
  name: string;
  description: string;
  color: string;
  isSystem: boolean;
  isStaffRole: boolean;
  isAssignableAsTugasTambahan: boolean;
  isExclusive: boolean;
  isAutoFromClass: boolean;
  sortOrder: number;
}

export const SYSTEM_ROLE_SEEDS: SystemRoleSeed[] = [
  {
    slug: "admin",
    name: "Super Admin",
    description: "Administrator penuh sistem (khusus Manajemen Users)",
    color: "red",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: false,
    isExclusive: true,
    isAutoFromClass: false,
    sortOrder: 1,
  },
  {
    slug: "kepala_madrasah",
    name: "Kepala Madrasah",
    description: "Pimpinan tertinggi madrasah/sekolah (tidak bisa dirangkap)",
    color: "purple",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: true,
    isAutoFromClass: false,
    sortOrder: 2,
  },
  {
    slug: "wakil_kepala",
    name: "Wakil Kepala",
    description: "Wakil Kepala Madrasah/Sekolah (hanya dapat dirangkap dengan Guru Wali)",
    color: "indigo",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: true,
    isAutoFromClass: false,
    sortOrder: 3,
  },
  {
    slug: "kepala_unit",
    name: "Kepala Unit",
    description: "Kepala unit/divisi layanan (hanya dapat dirangkap dengan Guru Wali)",
    color: "blue",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: true,
    isAutoFromClass: false,
    sortOrder: 4,
  },
  {
    slug: "wali_kelas",
    name: "Wali Kelas",
    description: "Otomatis sinkron dari menu Kelas & Rombel",
    color: "cyan",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: true,
    sortOrder: 5,
  },
  {
    slug: "pembina_ekstra",
    name: "Pembina Ekstra",
    description: "Pembina kegiatan ekstrakurikuler siswa",
    color: "teal",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 6,
  },
  {
    slug: "guru",
    name: "Guru",
    description: "Tenaga pendidik mata pelajaran",
    color: "emerald",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 7,
  },
  {
    slug: "guru_bk",
    name: "Guru BK",
    description: "Guru Bimbingan dan Konseling (konseling privat, asesmen & pendampingan)",
    color: "teal",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 8,
  },
  {
    slug: "guru_wali",
    name: "Guru Wali",
    description: "Pendamping perkembangan potensi, target diri, jurnal pendampingan, dan studi lanjut murid (X-XII)",
    color: "indigo",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 9,
  },
  {
    slug: "kepala_tu",
    name: "Kepala TU",
    description: "Kepala Tata Usaha dan administrasi sekolah",
    color: "amber",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 10,
  },
  {
    slug: "pegawai_tu",
    name: "Pegawai TU",
    description: "Staf Tata Usaha / Tenaga Kependidikan",
    color: "orange",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 11,
  },
  {
    slug: "operator",
    name: "Operator",
    description: "Operator sistem, EMIS/Simpatika, dan layanan data",
    color: "sky",
    isSystem: true,
    isStaffRole: true,
    isAssignableAsTugasTambahan: true,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 12,
  },
  {
    slug: "orang_tua",
    name: "Orang Tua / Wali",
    description: "Akses Portal Orang Tua untuk memantau siswa",
    color: "pink",
    isSystem: true,
    isStaffRole: false,
    isAssignableAsTugasTambahan: false,
    isExclusive: false,
    isAutoFromClass: false,
    sortOrder: 99,
  },
];

export type RoleExclusivityMode = "strict" | "guru_wali_only" | "none";

export const MAX_TUGAS_TAMBAHAN = 3;

export const STRICT_EXCLUSIVE_SYSTEM_ROLES = new Set([
  "admin",
  "kepala_madrasah",
]);

export const GURU_WALI_ONLY_COASSIGN_ROLES = new Set([
  "wakil_kepala",
  "kepala_unit",
]);

export const EXCLUSIVE_SYSTEM_ROLES = new Set([
  ...STRICT_EXCLUSIVE_SYSTEM_ROLES,
  ...GURU_WALI_ONLY_COASSIGN_ROLES,
]);

export function resolveExclusivityMode(slug: string, isExclusiveFlag?: boolean): RoleExclusivityMode {
  if (STRICT_EXCLUSIVE_SYSTEM_ROLES.has(slug)) return "strict";
  if (GURU_WALI_ONLY_COASSIGN_ROLES.has(slug)) return "guru_wali_only";
  if (isExclusiveFlag) return "strict";
  return "none";
}

export function isGuruWaliEligibleEmployeeType(empType?: string | null): boolean {
  const normalized = (empType || "").trim();
  return normalized === "Guru" || normalized === "Guru BK" || normalized === "BK";
}

export function mapEmployeeTypeToBaseRole(empType?: string | null): string {
  switch ((empType || "").trim()) {
    case "Kepala Madrasah":
      return "kepala_madrasah";
    case "Tenaga Kependidikan":
      return "pegawai_tu";
    case "Guru BK":
    case "BK":
      return "guru_bk";
    case "Guru":
    default:
      return "guru";
  }
}

export function slugifyRoleName(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/[\s-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 56);
}
