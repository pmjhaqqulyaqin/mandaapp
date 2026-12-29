export interface Student {
  id: string;
  fullName: string;
  nisn: string;
  nis: string;
  classId: string;
  className: string;
  gender: string;
  birthPlace: string;
  birthDate: string;
  address: string;
  status: string;
  source?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClassItem {
  id: string;
  name: string;
  homeroomTeacherId?: string | null;
  homeroomTeacherName?: string | null;
  tingkatId?: string | null;
  tingkatAngka?: number | null;
  tingkatKode?: string | null;
  tingkatNama?: string | null;
  fase?: string | null;
  jurusanId?: string | null;
  jurusanKode?: string | null;
  jurusanNama?: string | null;
  kapasitas?: number;
  kurikulum?: string;
  jenisRombel?: string;
  isActive?: boolean;
  isActiveInPeriod?: boolean;
  activeStudentCount?: number;
  studentCount?: number;
  maleCount?: number;
  femaleCount?: number;
  remainingQuota?: number;
  // Pembatasan (scheduling constraints)
  lunchBreakStart?: number;
  lunchBreakEnd?: number;
  minLessonsPerDay?: number;
  maxLessonsPerDay?: number;
  numTeachingDays?: number;
}

export interface MasterTingkatItem {
  id: string;
  angka: number;
  kode: string;
  namaTingkat: string;
  fase: string;
  urutan: number;
  isActive: boolean;
}

export interface MasterJurusanItem {
  id: string;
  kodeJurusan: string;
  namaJurusan: string;
  kurikulum: string;
  deskripsi?: string | null;
  urutan: number;
  isActive: boolean;
}

export interface ClassMastersResponse {
  tingkat: MasterTingkatItem[];
  jurusan: MasterJurusanItem[];
  defaultCapacity: number;
  kurikulumOptions: string[];
}

export interface ClassMemberItem {
  enrollmentId: string;
  studentId: string;
  fullName: string | null;
  nis: string | null;
  nisn: string;
  gender: string | null;
  status: string | null;
  createdSource?: string | null;
  enrollmentStatus: string;
  isActive: boolean;
  tanggalMasuk?: string | null;
  tanggalKeluar?: string | null;
  transferReason?: string | null;
  notes?: string | null;
}

export interface UnassignedCandidateItem {
  candidateKey: string;
  kind: 'student' | 'ppdb';
  studentId: string | null;
  ppdbPendaftarId: string | null;
  fullName: string;
  nis: string;
  nisn: string;
  gender: string;
  sourceLabel: string;
  asalSekolah?: string | null;
  daftarUlangStatus?: string | null;
  jalurNama?: string | null;
}

export interface NISStudent {
  id: string;
  fullName: string;
  nis: string;
  nisn: string;
  asalSekolah?: string;
  createdAt: string;
}

export interface ExcelValidationResult {
  totalRows: number;
  validRows: number;
  errors: { row: number; message: string }[];
  data: any[];
}
