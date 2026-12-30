import { pgTable, text, timestamp, boolean, uuid, varchar, date, integer, time, jsonb, uniqueIndex, index, doublePrecision, AnyPgColumn } from "drizzle-orm/pg-core";

// Users (Integrated with better-auth)
export const user = pgTable("user", {
					id: text("id").primaryKey(),
					name: text("name").notNull(),
					email: text("email").notNull().unique(),
					emailVerified: boolean("email_verified").notNull(),
					image: text("image"),
					createdAt: timestamp("created_at").notNull(),
					updatedAt: timestamp("updated_at").notNull(),
     role: varchar("role", { length: 64 }).default(""),
     approvalStatus: varchar("approval_status", { length: 30 }).default("pending"),
     banned: boolean("banned").default(false),
     banReason: text("ban_reason"),
     banExpires: timestamp("ban_expires"),
				});

export const session = pgTable("session", {
					id: text("id").primaryKey(),
					expiresAt: timestamp("expires_at").notNull(),
					token: text("token").notNull().unique(),
					createdAt: timestamp("created_at").notNull(),
					updatedAt: timestamp("updated_at").notNull(),
					ipAddress: text("ip_address"),
					userAgent: text("user_agent"),
					userId: text("user_id").notNull().references(() => user.id),
					impersonatedBy: text("impersonated_by"),
				});

export const account = pgTable("account", {
					id: text("id").primaryKey(),
					accountId: text("account_id").notNull(),
					providerId: text("provider_id").notNull(),
					userId: text("user_id").notNull().references(() => user.id),
					accessToken: text("access_token"),
					refreshToken: text("refresh_token"),
					idToken: text("id_token"),
					accessTokenExpiresAt: timestamp("access_token_expires_at"),
					refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
					scope: text("scope"),
					password: text("password"),
					createdAt: timestamp("created_at").notNull(),
					updatedAt: timestamp("updated_at").notNull()
				});

export const verification = pgTable("verification", {
					id: text("id").primaryKey(),
					identifier: text("identifier").notNull(),
					value: text("value").notNull(),
					expiresAt: timestamp("expires_at").notNull(),
					createdAt: timestamp("created_at"),
					updatedAt: timestamp("updated_at")
				});

// Core Entities

export const employees = pgTable("employees", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id), // Nullable for bulk imports or non-login employees
  type: varchar("type", { length: 50 }).notNull(), // 'Guru' or 'Tenaga Kependidikan'
  name: varchar("name", { length: 150 }).notNull(),
  nip: varchar("nip", { length: 50 }).unique().notNull(), // NIP/NUPTK/No. Identitas
  rank: varchar("rank", { length: 50 }), // Pangkat
  grade: varchar("grade", { length: 50 }), // Golongan
  position: varchar("position", { length: 100 }), // Nama Jabatan
  gender: varchar("gender", { length: 20 }), // Laki-laki, Perempuan
  birthPlace: varchar("birth_place", { length: 100 }),
  birthDate: date("birth_date"),
  photoUrl: varchar("photo_url", { length: 255 }), // Ditambahkan untuk menyimpan URL foto
  signatureUrl: text("signature_url"), // Tanda tangan digital pegawai (untuk LKH / dokumen)
  phone: varchar("phone", { length: 50 }), // Nomor telepon pegawai
  task: varchar("task", { length: 100 }), // Tugas / Guru Mapel apa
  tugasTambahan: jsonb("tugas_tambahan").$type<string[]>().default([]), // Daftar slug tugas tambahan (maks 3, atau 1 jika eksklusif)
  kodeGuru: varchar("kode_guru", { length: 10 }), // Kode singkat untuk jadwal Excel (1, 2, 3...)
  // Pembatasan (scheduling constraints)
  maxGapsPerWeek: integer("max_gaps_per_week"),         // Batas jumlah jam jeda per minggu
  maxTeachingDays: integer("max_teaching_days"),        // Batas hari mengajar
  minLessonsPerDay: integer("min_lessons_per_day"),     // Min pelajaran per hari
  maxLessonsPerDay: integer("max_lessons_per_day"),     // Max pelajaran per hari
  maxConsecutiveLessons: integer("max_consecutive_lessons"), // Max pelajaran berurutan
  employmentStatus: varchar("employment_status", { length: 40 }).default("GTT/Honorer"), // PNS | PPPK | GTY | GTT | Honorer
  tmtMasuk: date("tmt_masuk"),
  skPengangkatan: varchar("sk_pengangkatan", { length: 150 }),
  status: varchar("status", { length: 20 }).default("active"),
  deletedAt: timestamp("deleted_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const masterRoles = pgTable("master_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: varchar("slug", { length: 64 }).unique().notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  description: varchar("description", { length: 255 }),
  color: varchar("color", { length: 30 }).default("emerald").notNull(),
  isSystem: boolean("is_system").default(false).notNull(),
  isStaffRole: boolean("is_staff_role").default(true).notNull(),
  isAssignableAsTugasTambahan: boolean("is_assignable_tugas_tambahan").default(true).notNull(),
  isExclusive: boolean("is_exclusive").default(false).notNull(),
  isAutoFromClass: boolean("is_auto_from_class").default(false).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const employeeRegistrations = pgTable("employee_registrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 150 }).notNull(),
  email: text("email").notNull(),
  nipOptional: varchar("nip_optional", { length: 50 }),
  phoneWa: varchar("phone_wa", { length: 50 }),
  notes: text("notes"),
  status: varchar("status", { length: 30 }).default("pending").notNull(), // pending | approved | rejected
  pendingPasswordEnc: text("pending_password_enc"), // AES-256-GCM encrypted temporary password (wiped on approve/reject)
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at"),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══ Master Tingkat Pendidikan & Peminatan (Opsi A+ Kelas & Rombel) ════════════

export const masterTingkat = pgTable("master_tingkat", {
  id: uuid("id").primaryKey().defaultRandom(),
  angka: integer("angka").unique().notNull(), // 10, 11, 12
  kode: varchar("kode", { length: 10 }).unique().notNull(), // "X", "XI", "XII"
  namaTingkat: varchar("nama_tingkat", { length: 60 }).notNull(), // "Kelas Sepuluh", ...
  fase: varchar("fase", { length: 10 }).notNull().default("E"), // "E" | "F" (KMA 450/2024)
  urutan: integer("urutan").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const masterJurusan = pgTable("master_jurusan", {
  id: uuid("id").primaryKey().defaultRandom(),
  kodeJurusan: varchar("kode_jurusan", { length: 20 }).unique().notNull(), // "UMUM", "IPA", "IPS", "AGAMA", "BAHASA"
  namaJurusan: varchar("nama_jurusan", { length: 100 }).notNull(),
  kurikulum: varchar("kurikulum", { length: 60 }).notNull().default("Kurikulum Merdeka"),
  deskripsi: text("deskripsi"),
  urutan: integer("urutan").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const classes = pgTable("classes", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 50 }).notNull(),
  homeroomTeacherId: uuid("homeroom_teacher_id").references(() => employees.id),
  tingkatId: uuid("tingkat_id").references(() => masterTingkat.id, { onDelete: "set null" }),
  jurusanId: uuid("jurusan_id").references(() => masterJurusan.id, { onDelete: "set null" }),
  kapasitas: integer("kapasitas").notNull().default(36), // Permendikbudristek 47/2023 default 36 siswa
  kurikulum: varchar("kurikulum", { length: 60 }).notNull().default("Kurikulum Merdeka"),
  jenisRombel: varchar("jenis_rombel", { length: 30 }).notNull().default("reguler"), // 'reguler' (Sistem Paket)
  isActive: boolean("is_active").notNull().default(true),
  // Pembatasan (scheduling constraints)
  lunchBreakStart: integer("lunch_break_start"),    // jam ke- mulai istirahat siang
  lunchBreakEnd: integer("lunch_break_end"),        // jam ke- selesai istirahat siang
  minLessonsPerDay: integer("min_lessons_per_day"), // min jumlah pelajaran per hari
  maxLessonsPerDay: integer("max_lessons_per_day"), // max jumlah pelajaran per hari
  numTeachingDays: integer("num_teaching_days"),    // jumlah hari mengajar per minggu
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const classPeriodConfigs = pgTable(
  "class_period_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .references(() => classes.id, { onDelete: "cascade" })
      .notNull(),
    academicYearId: uuid("academic_year_id")
      .references((): AnyPgColumn => academicYears.id, { onDelete: "cascade" })
      .notNull(),
    semester: varchar("semester", { length: 10 }).notNull(), // 'ganjil' | 'genap'
    kapasitas: integer("kapasitas"),
    kurikulum: varchar("kurikulum", { length: 60 }),
    isActive: boolean("is_active").notNull().default(true),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    classPeriodCfgUnique: uniqueIndex("idx_class_period_cfg_unique").on(
      table.classId,
      table.academicYearId,
      table.semester
    ),
  })
);

// ═══ Class Slot Availability (Waktu Kosong Kelas per Hari × Jam) ══════════════

export const classSlotAvailability = pgTable("class_slot_availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  jamKe: integer("jam_ke").notNull(), // 1, 2, 3, ...
  status: varchar("status", { length: 20 }).notNull().default("available"), // 'available' | 'conditional' | 'unavailable'
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const studentProfiles = pgTable("student_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id), // Made nullable for bulk import
  fullName: varchar("full_name", { length: 255 }), // Added for standalone student data
  nis: varchar("nis", { length: 50 }),
  nisn: varchar("nisn", { length: 50 }).unique().notNull(),
  nik: varchar("nik", { length: 50 }),
  noKk: varchar("no_kk", { length: 50 }),
  classId: uuid("class_id").references(() => classes.id),
  className: varchar("class_name", { length: 50 }), // Kept for legacy compatibility
  birthPlace: varchar("birth_place", { length: 100 }),
  birthDate: date("birth_date"),
  gender: varchar("gender", { length: 20 }), // Laki-laki, Perempuan
  agama: varchar("agama", { length: 50 }),
  kewarganegaraan: varchar("kewarganegaraan", { length: 50 }),
  anakKe: integer("anak_ke"),
  jumlahSaudara: integer("jumlah_saudara"),
  bahasaSehariHari: varchar("bahasa_sehari_hari", { length: 100 }),
  golonganDarah: varchar("golongan_darah", { length: 10 }),
  tempatTinggal: varchar("tempat_tinggal", { length: 100 }),
  jarakSekolahKm: varchar("jarak_sekolah_km", { length: 50 }),
  address: text("address"),
  photoUrl: varchar("photo_url", { length: 255 }),
  status: varchar("status", { length: 20 }).default("active"),
  graduationYear: varchar("graduation_year", { length: 10 }), // Tahun kelulusan (Fase 3 SIAKAD)
  entryAcademicYearId: uuid("entry_academic_year_id").references((): AnyPgColumn => academicYears.id, { onDelete: "set null" }),
  ppdbPendaftarId: uuid("ppdb_pendaftar_id").references((): AnyPgColumn => ppdbPendaftar.id, { onDelete: "set null" }),
  isNotable: boolean("is_notable").default(false), // Ditambahkan untuk Alumni Berprestasi
  selfUpdateCompleted: boolean("self_update_completed").default(false), // Penanda siswa sudah mengisi data mandiri
  selfUpdateAt: timestamp("self_update_at"), // Waktu terakhir mengisi data mandiri
  createdSource: varchar("created_source", { length: 50 }).default("student_module"), // student_module or nis_module
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const parentProfiles = pgTable("parent_profiles", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  type: varchar("type", { length: 20 }).notNull(), // ayah, ibu, wali
  name: varchar("name", { length: 255 }).notNull(),
  relationship: varchar("relationship", { length: 100 }), // for wali
  birthPlace: varchar("birth_place", { length: 100 }),
  birthDate: date("birth_date"),
  pendidikan: varchar("pendidikan", { length: 100 }),
  pekerjaan: varchar("pekerjaan", { length: 150 }),
  educationLevel: varchar("education_level", { length: 100 }),
  occupation: varchar("occupation", { length: 150 }),
  phone: varchar("phone", { length: 50 }),
  address: text("address"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const educationHistory = pgTable("education_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  previousSchoolName: varchar("previous_school_name", { length: 255 }),
  sttbDate: date("sttb_date"),
  sttbNumber: varchar("sttb_number", { length: 100 }),
  transferFromSchool: varchar("transfer_from_school", { length: 255 }),
  transferFromClass: varchar("transfer_from_class", { length: 50 }),
  transferAcceptDate: date("transfer_accept_date"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const physicalData = pgTable("physical_data", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  semester: integer("semester").notNull(),
  academicYear: varchar("academic_year", { length: 50 }),
  heightCm: integer("height_cm"),
  weightKg: integer("weight_kg"),
  hearingCondition: varchar("hearing_condition", { length: 100 }),
  visionCondition: varchar("vision_condition", { length: 100 }),
  dentalCondition: varchar("dental_condition", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Nilai Rapor (Matrix per Semester per Tahun Ajaran)
// ═══════════════════════════════════════════════════════════════

export const bukuIndukGrades = pgTable("buku_induk_grades", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  subjectName: varchar("subject_name", { length: 150 }).notNull(),
  semester: integer("semester").notNull(), // 1-12 (semester 1 kelas X s/d semester 2 kelas XII)
  academicYear: varchar("academic_year", { length: 20 }), // "2025/2026"
  classLevel: varchar("class_level", { length: 50 }), // "X", "XI", "XII"
  score: varchar("score", { length: 10 }), // nilai angka atau huruf
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Ketidakhadiran per Semester (Sakit, Izin, Alpa)
// ═══════════════════════════════════════════════════════════════

export const bukuIndukAttendance = pgTable("buku_induk_attendance", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  semester: integer("semester").notNull(),
  academicYear: varchar("academic_year", { length: 20 }),
  classLevel: varchar("class_level", { length: 50 }),
  sick: integer("sick").default(0),
  excused: integer("excused").default(0),
  unexcused: integer("unexcused").default(0),
  promotionStatus: varchar("promotion_status", { length: 50 }), // "Naik ke Kls ..." / "Tidak Naik"
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Kegiatan Ekstrakurikuler per Semester
// ═══════════════════════════════════════════════════════════════

export const bukuIndukExtracurriculars = pgTable("buku_induk_extracurriculars", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  activityName: varchar("activity_name", { length: 200 }).notNull(),
  semester: integer("semester").notNull(),
  academicYear: varchar("academic_year", { length: 20 }),
  classLevel: varchar("class_level", { length: 50 }),
  predicate: varchar("predicate", { length: 50 }), // A/B/C/D or Sangat Baik/Baik/Cukup
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Projek Penguatan Profil Pelajar Pancasila (P5)
// Hanya capaian akhir Fase, bukan per semester
// ═══════════════════════════════════════════════════════════════

export const bukuIndukP5 = pgTable("buku_induk_p5", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  fase: varchar("fase", { length: 10 }).notNull(), // "E", "F"
  projectName: varchar("project_name", { length: 255 }).notNull(),
  dimension: varchar("dimension", { length: 200 }), // Dimensi Pancasila
  predicate: varchar("predicate", { length: 50 }), // SB/B/C/K
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Status Akhir (Kelulusan / Mutasi Keluar)
// ═══════════════════════════════════════════════════════════════

export const bukuIndukFinalStatus = pgTable("buku_induk_final_status", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  statusType: varchar("status_type", { length: 50 }).notNull(), // 'Lulus', 'Pindah', 'Keluar'
  
  // Fields untuk Lulus
  graduationYear: varchar("graduation_year", { length: 20 }),
  ijazahNumber: varchar("ijazah_number", { length: 150 }).unique(),
  continueTo: varchar("continue_to", { length: 255 }), // Sekolah/Universitas/Bekerja
  
  // Fields untuk Pindah
  leaveClass: varchar("leave_class", { length: 50 }),
  destinationSchool: varchar("destination_school", { length: 255 }),
  destinationClass: varchar("destination_class", { length: 50 }),
  
  // Fields untuk Keluar
  leaveReason: text("leave_reason"),
  leaveDate: date("leave_date"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Rekam Mutasi (Masuk, Keluar, Internal)
// ═══════════════════════════════════════════════════════════════

export const mutationRecords = pgTable("mutation_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  type: varchar("type", { length: 20 }).notNull(),        // 'masuk' | 'keluar' | 'internal'
  reasonCode: varchar("reason_code", { length: 50 }),      // Standar Dapodik/EMIS: MUTASI, MENGUNDURKAN_DIRI, DIKELUARKAN_DO, PUTUS_SEKOLAH, WAFAT, HILANG, MASUK_PINDAHAN, PINDAH_ROMBEL
  reason: text("reason"),                                  // Alasan mutasi
  fromSchool: varchar("from_school", { length: 255 }),     // Sekolah asal (untuk masuk)
  toSchool: varchar("to_school", { length: 255 }),         // Sekolah tujuan (untuk keluar)
  destinationAddress: text("destination_address"),         // Alamat sekolah tujuan
  destinationNpsn: varchar("destination_npsn", { length: 30 }), // NPSN / NSM sekolah asal/tujuan
  emisMutationCode: varchar("emis_mutation_code", { length: 100 }), // Kode dokumen EMIS 4.0 / SP Datadik
  fromClass: varchar("from_class", { length: 100 }),       // Kelas asal (untuk internal)
  toClass: varchar("to_class", { length: 100 }),           // Kelas tujuan (untuk internal)
  suratNumber: varchar("surat_number", { length: 100 }),   // Nomor surat pindah
  eofficeSuratKeluarId: uuid("eoffice_surat_keluar_id").references((): AnyPgColumn => suratKeluars.id, { onDelete: "set null" }),
  effectiveDate: date("effective_date"),                   // Tanggal efektif mutasi
  status: varchar("status", { length: 20 }).default("aktif"), // aktif | draft | batal
  documentUrl: varchar("document_url", { length: 500 }),   // File scan surat
  academicYearId: uuid("academic_year_id").references((): AnyPgColumn => academicYears.id, { onDelete: "set null" }),
  semester: varchar("semester", { length: 10 }), // 'ganjil' | 'genap'
  deletedAt: timestamp("deleted_at"),
  createdBy: text("created_by").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Rekam Mutasi Pegawai / GTK (Masuk, Keluar, Pensiun, Mutasi Jabatan)
// ═══════════════════════════════════════════════════════════════

export const employeeMutationRecords = pgTable("employee_mutation_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  type: varchar("type", { length: 30 }).notNull(), // 'masuk' | 'keluar' | 'pensiun' | 'mutasi_jabatan' | 'wafat'
  reasonCode: varchar("reason_code", { length: 50 }),
  effectiveDate: date("effective_date"), // TMT mutasi
  skNumber: varchar("sk_number", { length: 120 }),
  originInstitution: varchar("origin_institution", { length: 255 }),
  destinationInstitution: varchar("destination_institution", { length: 255 }),
  reason: text("reason"),
  handoverNotes: text("handover_notes"),
  academicYearId: uuid("academic_year_id").references((): AnyPgColumn => academicYears.id, { onDelete: "set null" }),
  semester: varchar("semester", { length: 10 }), // 'ganjil' | 'genap'
  status: varchar("status", { length: 20 }).default("aktif"), // aktif | draft | batal
  documentUrl: varchar("document_url", { length: 500 }),
  deletedAt: timestamp("deleted_at"),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Buku Induk: Mapel per Kelas
// ═══════════════════════════════════════════════════════════════

export const bukuIndukClassMapels = pgTable("buku_induk_class_mapels", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull().unique(),
  mapels: jsonb("mapels").default([]), // Array of strings e.g. ["Pend. Agama", "Matematika", ...]
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const identityRevisions = pgTable("identity_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentProfileId: uuid("student_profile_id").references(() => studentProfiles.id).notNull(),
  field: varchar("field", { length: 50 }).notNull(),
  oldValue: varchar("old_value", { length: 255 }),
  newValue: varchar("new_value", { length: 255 }).notNull(),
  status: varchar("status", { length: 20 }).default("pending"), // pending, approved, rejected
  requestDate: timestamp("request_date").defaultNow()
});

export const cardSettings = pgTable("card_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  schoolName: varchar("school_name", { length: 100 }).notNull(),
  schoolSubtitle: varchar("school_subtitle", { length: 150 }).notNull(),
  schoolLogoUrl: varchar("school_logo_url", { length: 255 }),
  academicYear: varchar("academic_year", { length: 50 }).notNull(),
  useGlobalAcademicYear: boolean("use_global_academic_year").default(true),
  selectedTemplate: varchar("selected_template", { length: 50 }).default("classic-blue"),
  orientation: varchar("orientation", { length: 20 }).default("vertical"),
  showQrCode: boolean("show_qr_code").default(true),
  qrCodeContent: varchar("qr_code_content", { length: 50 }).default("nisn"),
  termsText: text("terms_text"),
  headmasterSignatureUrl: text("headmaster_signature_url"),
  kemenagLogoUrl: text("kemenag_logo_url"),
  schoolStampUrl: text("school_stamp_url"),
  customTemplateHorizontalFrontUrl: text("custom_template_horizontal_front_url"),
  customTemplateHorizontalBackUrl: text("custom_template_horizontal_back_url"),
  customTemplateVerticalFrontUrl: text("custom_template_vertical_front_url"),
  customTemplateVerticalBackUrl: text("custom_template_vertical_back_url"),
});

export const cardPrintHistory = pgTable("card_print_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  printType: varchar("print_type", { length: 20 }).notNull().default("single"), // single, batch
  studentCount: integer("student_count").notNull().default(1),
  classFilter: varchar("class_filter", { length: 100 }),
  orientation: varchar("orientation", { length: 20 }).default("vertical"),
  templateUsed: varchar("template_used", { length: 50 }).default("classic-blue"),
  studentNames: text("student_names"), // comma-separated for quick display
  printedBy: text("printed_by").references(() => user.id),
  printedAt: timestamp("printed_at").defaultNow(),
});

export const newsAnnouncements = pgTable("news_announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  category: varchar("category", { length: 50 }).notNull(), // Academic, Event, Alert, General
  authorId: text("author_id"),
  publishDate: timestamp("publish_date").defaultNow(),
  status: varchar("status", { length: 20 }).default("Draft") // Published, Draft
});

export const classSchedules = pgTable("class_schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  dayOfWeek: integer("day_of_week").notNull(), // 0 = Sunday, 1 = Monday, etc.
  time: time("time").notNull(),
  ampm: varchar("ampm", { length: 2 }).notNull(), // AM, PM
  subject: varchar("subject", { length: 100 }).notNull(),
  location: varchar("location", { length: 100 }),
  teacherId: text("teacher_id").references(() => user.id).notNull(),
  className: varchar("class_name", { length: 50 }).notNull(),
  isActive: boolean("is_active").default(true)
});

export const galleryImages = pgTable("gallery_images", {
  id: uuid("id").primaryKey().defaultRandom(),
  url: text("url").notNull(),
  title: varchar("title", { length: 150 }).notNull(),
  description: text("description"),
  uploadedBy: text("uploaded_by"),
  uploadedAt: timestamp("uploaded_at").defaultNow()
});

export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull(),
  email: varchar("email", { length: 100 }).notNull(),
  subject: varchar("subject", { length: 150 }).notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});

export const siteSettings = pgTable("site_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: varchar("key", { length: 100 }).unique().notNull(),
  value: text("value"),
  group: varchar("group", { length: 50 }),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id),
  action: varchar("action", { length: 50 }).notNull(), // login, create_user, ban_user, set_role, reset_password, etc.
  targetType: varchar("target_type", { length: 50 }), // user, session, settings
  targetId: text("target_id"),
  details: text("details"), // JSON string with extra info
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow()
});

// Dynamic Pages
export const pages = pgTable("pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 255 }).unique().notNull(),
  content: text("content").notNull(),
  layout: text("layout"), // Added for section-based layouts (JSON string)
  coverImage: text("cover_image"),
  metaDescription: text("meta_description"),
  authorId: text("author_id").references(() => user.id),
  status: varchar("status", { length: 20 }).default("Draft"), // Published, Draft
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Dynamic Navigation Menus
export const menus = pgTable("menus", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentId: uuid("parent_id"), // Self-referencing column for submenus. Added manually below in relations if needed.
  label: varchar("label", { length: 150 }).notNull(),
  url: varchar("url", { length: 255 }).notNull(),
  icon: varchar("icon", { length: 255 }), // Increased to 255 to support absolute image URLs
  order: integer("order").default(0).notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// E-Office (Surat Menyurat — PMA Nomor 12 Tahun 2026)
export const jenisSurats = pgTable("jenis_surats", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaJenis: varchar("nama_jenis", { length: 150 }).notNull(), // e.g., Surat Dinas, SK, Surat Tugas, SKet, BA
  kodeJenis: varchar("kode_jenis", { length: 50 }).notNull(), // e.g., SD, SK, ST, ND, SKet, BA
  kategoriPma: varchar("kategori_pma", { length: 60 }).default("korespondensi_eksternal"), // arahan_pengaturan | arahan_penetapan | arahan_penugasan | korespondensi_internal | korespondensi_eksternal | khusus | lainnya
  kodeNaskah: varchar("kode_naskah", { length: 30 }), // Kode resmi Tabel Hal 52-53 PMA 12/2026 (SKu, BA, SKet, SPen, Peng, STTPP, Sert, PiP, Rek, SPTJM, SPer)
  formatPenomoran: text("format_penomoran").notNull(), // e.g. "{{derajat}}/{{nomor_urut}}/{{kode_satker}}/{{kka_kode}}/{{bulan}}/{{tahun}}"
  butuhKka: boolean("butuh_kka").default(true),
  butuhDerajat: boolean("butuh_derajat").default(true),
  butuhMandat: boolean("butuh_mandat").default(true),
  digitUrutMode: varchar("digit_urut_mode", { length: 30 }).default("global_setting"), // global_setting | pma_natural | pad_2 | pad_3
  kodeKkaDefault: varchar("kode_kka_default", { length: 50 }),
  keterangan: text("keterangan"),
  aktif: boolean("aktif").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const suratKeluars = pgTable("surat_keluars", {
  id: uuid("id").primaryKey().defaultRandom(),
  jenisSuratId: uuid("jenis_surat_id").references(() => jenisSurats.id).notNull(),
  nomorUrut: integer("nomor_urut").notNull(),
  nomorLengkap: varchar("nomor_lengkap", { length: 255 }).unique().notNull(),
  derajatKode: varchar("derajat_kode", { length: 20 }), // SR, R, T, B
  kodeSatker: varchar("kode_satker", { length: 50 }),
  mandatJenis: varchar("mandat_jenis", { length: 20 }).default("langsung"), // langsung | an | ub | plt | plh
  kodeJabatanMandat: varchar("kode_jabatan_mandat", { length: 60 }),
  kkaKode: varchar("kka_kode", { length: 50 }),
  bulan: varchar("bulan", { length: 2 }),
  tahun: varchar("tahun", { length: 4 }).notNull(),
  perihal: text("perihal").notNull(),
  tujuan: varchar("tujuan", { length: 255 }),
  sifat: varchar("sifat", { length: 30 }).default("Biasa"), // Sangat Segera | Segera | Biasa
  jumlahLampiran: integer("jumlah_lampiran").default(0),
  satuanLampiran: varchar("satuan_lampiran", { length: 30 }).default("lembar"), // lembar | dokumen | berkas | bundel
  nomorSalinan: varchar("nomor_salinan", { length: 50 }), // SALINAN / SALINAN 1 untuk R/SR
  keteranganAkses: text("keterangan_akses"),
  parafLogsJson: jsonb("paraf_logs_json").$type<Array<{ jabatan: string; nama: string; status: string; timestamp?: string }>>().default([]),
  fileUrl: varchar("file_url"),
  tanggalGenerate: timestamp("tanggal_generate").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  userIdPengambil: text("user_id_pengambil").references(() => user.id)
});

export const suratMasuks = pgTable("surat_masuk", {
  id: uuid("id").primaryKey().defaultRandom(),
  nomorUrut: integer("nomor_urut"),
  nomorAgenda: varchar("nomor_agenda", { length: 50 }).unique().notNull(),
  nomorSuratAsli: varchar("nomor_surat_asli", { length: 150 }).notNull(),
  tanggalSurat: date("tanggal_surat").notNull(),
  tanggalDiterima: timestamp("tanggal_diterima").defaultNow(),
  tahun: varchar("tahun", { length: 4 }), // Annual reset support
  pengirim: varchar("pengirim", { length: 255 }).notNull(),
  perihal: text("perihal").notNull(),
  statusDokumen: varchar("status_dokumen", { length: 20 }).default("Asli"), // Asli | Tembusan
  lampiranText: varchar("lampiran_text", { length: 120 }),
  kkaKode: varchar("kka_kode", { length: 50 }),
  unitTujuan: varchar("unit_tujuan", { length: 150 }),
  sumberMedia: varchar("sumber_media", { length: 30 }).default("fisik"), // fisik | elektronik_wa | elektronik_email
  sifat: varchar("sifat", { length: 50 }), // Sangat Segera, Segera, Biasa
  derajat: varchar("derajat", { length: 20 }), // SR, R, T, B
  statusDisposisi: varchar("status_disposisi", { length: 30 }).default("menunggu"), // menunggu | didisposisikan | diproses | selesai
  catatanPimpinan: text("catatan_pimpinan"),
  tanggalPenyelesaian: date("tanggal_penyelesaian"),
  tanggalDiajukanKembali: date("tanggal_diajukan_kembali"),
  penerimaEkspedisi: varchar("penerima_ekspedisi", { length: 150 }),
  fileUrl: varchar("file_url"),
  updatedAt: timestamp("updated_at").defaultNow(),
  userIdPenerima: text("user_id_penerima").references(() => user.id)
});

export const masterKkas = pgTable("master_kka", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 50 }).unique().notNull(),
  keterangan: varchar("keterangan", { length: 255 }).notNull(),
  bidang: varchar("bidang", { length: 80 }).default("Umum"),
  isKesiswaan: boolean("is_kesiswaan").default(false),
  aktif: boolean("aktif").default(true),
  createdAt: timestamp("created_at").defaultNow()
});

export const eofficeSettings = pgTable("eoffice_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  kodeJabatanDefault: varchar("kode_jabatan_default", { length: 60 }).notNull().default("MA.18.07"),
  barisKankemenag: varchar("baris_kankemenag", { length: 255 }).notNull().default("KANTOR KEMENTERIAN AGAMA KABUPATEN LOMBOK TIMUR"),
  namaMadrasahResmi: varchar("nama_madrasah_resmi", { length: 255 }).notNull().default("MADRASAH ALIYAH NEGERI 2 LOMBOK TIMUR"),
  alamatKop: text("alamat_kop").notNull().default("Jalan TGKH. Zainuddin Abdul Majid No. 192 Pancor, Selong, Lombok Timur 83611"),
  teleponKop: varchar("telepon_kop", { length: 100 }).default("(0376) 21xxx"),
  websiteKop: varchar("website_kop", { length: 150 }).default("www.mandualotim.sch.id"),
  namaKamadTanpaGelar: varchar("nama_kamad_tanpa_gelar", { length: 150 }),
  nipKamad: varchar("nip_kamad", { length: 60 }),
  namaKaurTuTanpaGelar: varchar("nama_kaur_tu_tanpa_gelar", { length: 150 }),
  nipKaurTu: varchar("nip_kaur_tu", { length: 60 }),
  useLeadingZero: boolean("use_leading_zero").notNull().default(false),
  leadingZeroLength: integer("leading_zero_length").notNull().default(3),
  kkaKesiswaanDefault: varchar("kka_kesiswaan_default", { length: 50 }).notNull().default("KS.05"),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const eofficeKodeJabatans = pgTable("eoffice_kode_jabatans", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 60 }).unique().notNull(),
  namaJabatan: varchar("nama_jabatan", { length: 180 }).notNull(),
  jabatanTampil: varchar("jabatan_tampil", { length: 180 }).notNull(),
  isMandatDefault: boolean("is_mandat_default").notNull().default(false),
  isDefault: boolean("is_default").notNull().default(false),
  aktif: boolean("aktif").notNull().default(true),
  urutan: integer("urutan").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow()
});

export const eofficeDisposisiLogs = pgTable("eoffice_disposisi_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  suratMasukId: uuid("surat_masuk_id").references(() => suratMasuks.id, { onDelete: "cascade" }).notNull(),
  dariUserId: text("dari_user_id").references(() => user.id, { onDelete: "set null" }),
  dariJabatan: varchar("dari_jabatan", { length: 120 }).notNull(),
  kepadaUnitList: jsonb("kepada_unit_list").$type<string[]>().notNull().default([]),
  kepadaUserIds: jsonb("kepada_user_ids").$type<string[]>().notNull().default([]),
  petunjukList: jsonb("petunjuk_list").$type<string[]>().notNull().default([]),
  catatan: text("catatan"),
  statusTindakLanjut: varchar("status_tindak_lanjut", { length: 30 }).notNull().default("terkirim"), // terkirim | dibaca | diproses | selesai
  batasWaktu: date("batas_waktu"),
  catatanPenyelesaian: text("catatan_penyelesaian"),
  diselesaikanOlehUserId: text("diselesaikan_oleh_user_id").references(() => user.id, { onDelete: "set null" }),
  diselesaikanAt: timestamp("diselesaikan_at"),
  createdAt: timestamp("created_at").defaultNow()
});

// E-PTSP (Layanan Publik Terpadu)
export const serviceRequests = pgTable("service_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: varchar("ticket_id", { length: 50 }).unique().notNull(),
  type: varchar("type", { length: 100 }).notNull(), // e.g. "Surat Keterangan", "Legalisir Online"
  applicantName: varchar("applicant_name", { length: 255 }).notNull(),
  nisn: varchar("nisn", { length: 50 }),
  birthPlace: varchar("birth_place", { length: 100 }),
  birthDate: date("birth_date"),
  address: text("address"),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  purpose: text("purpose"),
  attachmentUrl: varchar("attachment_url", { length: 500 }),
  formData: text("form_data"), // JSON string for service-specific dynamic fields
  status: varchar("status", { length: 20 }).default("pending"), // pending, processing, completed, rejected
  adminReply: text("admin_reply"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// School Events Calendar (Kalender Pendidikan)
export const schoolEvents = pgTable("school_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  eventDate: date("event_date").notNull(),
  endDate: date("end_date"),  // optional, for multi-day events
  category: varchar("category", { length: 50 }).default("general").notNull(),
  // Categories: holiday, semester_ganjil, semester_genap, first_day, orientation,
  // exam_sumatif, exam_madrasah, exam_other, report_filling, report_distribution, general
  color: varchar("color", { length: 20 }),  // optional override per event
  academicYear: varchar("academic_year", { length: 20 }).notNull(), // e.g. "2025/2026"
  createdBy: text("created_by").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// NIS Management (Nomor Induk Siswa)
export const academicYears = pgTable("academic_years", {
  id: uuid("id").primaryKey().defaultRandom(),
  tahunAjaran: varchar("tahun_ajaran", { length: 20 }).unique().notNull(), // "2025/2026"
  kodeTahun: varchar("kode_tahun", { length: 4 }).notNull(),              // "25"
  tanggalMulai: date("tanggal_mulai").notNull(),
  tanggalSelesai: date("tanggal_selesai").notNull(),
  isActive: boolean("is_active").default(false),
  lastNisSequence: integer("last_nis_sequence").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Semesters (One-to-Many with academic_years — Single Source of Truth)
export const semesters = pgTable(
  "semesters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    academicYearId: uuid("academic_year_id")
      .references(() => academicYears.id, { onDelete: "cascade" })
      .notNull(),
    semester: varchar("semester", { length: 10 }).notNull(), // 'ganjil' | 'genap'
    label: varchar("label", { length: 20 }).notNull(), // 'Ganjil' | 'Genap'
    tanggalMulai: date("tanggal_mulai"),
    tanggalSelesai: date("tanggal_selesai"),
    isActive: boolean("is_active").notNull().default(false),
    isLocked: boolean("is_locked").notNull().default(false),
    lockedAt: timestamp("locked_at"),
    lockedBy: text("locked_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    aySemesterUnique: uniqueIndex("idx_semesters_ay_sem").on(table.academicYearId, table.semester),
  })
);

// Student Enrollments / Anggota Rombel Per Periode (Fase 3 Opsi A -> Opsi A+)
export const studentEnrollments = pgTable(
  "student_enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    studentId: uuid("student_id")
      .references(() => studentProfiles.id, { onDelete: "cascade" })
      .notNull(),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    academicYearId: uuid("academic_year_id")
      .references(() => academicYears.id, { onDelete: "cascade" })
      .notNull(),
    semester: varchar("semester", { length: 10 }).notNull(), // 'ganjil' | 'genap'
    enrollmentStatus: varchar("enrollment_status", { length: 20 }).notNull().default("aktif"), // 'aktif' | 'naik' | 'tinggal' | 'lulus' | 'pindah' | 'keluar'
    isActive: boolean("is_active").notNull().default(true),
    tanggalMasuk: date("tanggal_masuk"),
    tanggalKeluar: date("tanggal_keluar"),
    transferReason: text("transfer_reason"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    studentPeriodLookupIdx: index("idx_enrollments_student_period_lookup").on(
      table.studentId,
      table.academicYearId,
      table.semester
    ),
    classPeriodActiveIdx: index("idx_enrollments_class_period_active").on(
      table.classId,
      table.academicYearId,
      table.semester,
      table.isActive
    ),
  })
);

// Class Homeroom Assignments / Wali Kelas Per Periode (Fase 3 Opsi A)
export const classHomeroomAssignments = pgTable(
  "class_homeroom_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    classId: uuid("class_id")
      .references(() => classes.id, { onDelete: "cascade" })
      .notNull(),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    academicYearId: uuid("academic_year_id")
      .references(() => academicYears.id, { onDelete: "cascade" })
      .notNull(),
    semester: varchar("semester", { length: 10 }).notNull(), // 'ganjil' | 'genap'
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    classPeriodUnique: uniqueIndex("idx_homeroom_class_period").on(
      table.classId,
      table.academicYearId,
      table.semester
    ),
  })
);

export const nisBatches = pgTable("nis_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  jumlahSiswa: integer("jumlah_siswa").notNull(),
  startSequence: integer("start_sequence").notNull(),
  endSequence: integer("end_sequence").notNull(),
  operator: text("operator").references(() => user.id),
  status: varchar("status", { length: 20 }).default("completed"),
  createdAt: timestamp("created_at").defaultNow()
});

export const nisActivityLogs = pgTable("nis_activity_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  action: varchar("action", { length: 50 }).notNull(), // batch_generate, single_assign, edit, rollback
  details: text("details"),
  studentId: uuid("student_id").references(() => studentProfiles.id),
  nisValue: varchar("nis_value", { length: 50 }),
  userId: text("user_id").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow()
});

// Exam Management (Manajemen Ujian)
export const ujian = pgTable("ujian", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaUjian: varchar("nama_ujian", { length: 255 }).notNull(),
  jenis: varchar("jenis", { length: 50 }).notNull(), // PTS, PAS, US, UMBK, or custom
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  semesterId: uuid("semester_id").references(() => semesters.id, { onDelete: "set null" }),
  tahunAjaran: varchar("tahun_ajaran", { length: 20 }).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(), // Ganjil, Genap
  tanggalMulai: date("tanggal_mulai").notNull(),
  tanggalSelesai: date("tanggal_selesai").notNull(),
  ketuaPanitiaId: uuid("ketua_panitia_id").references(() => employees.id),
  status: varchar("status", { length: 20 }).default("aktif"), // aktif, selesai, draft
  pengaturan: jsonb("pengaturan").default({}),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const panitiaUjian = pgTable("panitia_ujian", {
  id: uuid("id").primaryKey().defaultRandom(),
  ujianId: uuid("ujian_id").references(() => ujian.id, { onDelete: "cascade" }).notNull(),
  pegawaiId: uuid("pegawai_id").references(() => employees.id).notNull(),
  jabatan: varchar("jabatan", { length: 100 }).notNull(), // Ketua, Sekretaris, Anggota, etc.
  urutan: integer("urutan").default(0),
  createdAt: timestamp("created_at").defaultNow()
});

export const jadwalUjian = pgTable("jadwal_ujian", {
  id: uuid("id").primaryKey().defaultRandom(),
  ujianId: uuid("ujian_id").references(() => ujian.id, { onDelete: "cascade" }).notNull(),
  tanggal: date("tanggal").notNull(),
  waktuMulai: time("waktu_mulai").notNull(),
  waktuSelesai: time("waktu_selesai").notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id),
  kelas: text("kelas"), // comma-separated class names or JSON array
  createdAt: timestamp("created_at").defaultNow()
});

export const ruangUjian = pgTable("ruang_ujian", {
  id: uuid("id").primaryKey().defaultRandom(),
  ujianId: uuid("ujian_id").references(() => ujian.id, { onDelete: "cascade" }).notNull(),
  namaRuang: varchar("nama_ruang", { length: 100 }).notNull(),
  kapasitas: integer("kapasitas").notNull().default(30),
  createdAt: timestamp("created_at").defaultNow()
});

export const penugasanPengawas = pgTable("penugasan_pengawas", {
  id: uuid("id").primaryKey().defaultRandom(),
  jadwalId: uuid("jadwal_id").references(() => jadwalUjian.id, { onDelete: "cascade" }).notNull(),
  ruangId: uuid("ruang_id").references(() => ruangUjian.id, { onDelete: "cascade" }).notNull(),
  pengawasId: uuid("pengawas_id").references(() => employees.id).notNull(),
  kodeLabel: varchar("kode_label", { length: 10 }),
  createdAt: timestamp("created_at").defaultNow()
});

export const distribusiPeserta = pgTable("distribusi_peserta", {
  id: uuid("id").primaryKey().defaultRandom(),
  ujianId: uuid("ujian_id").references(() => ujian.id, { onDelete: "cascade" }).notNull(),
  ruangId: uuid("ruang_id").references(() => ruangUjian.id, { onDelete: "cascade" }).notNull(),
  siswaId: uuid("siswa_id").references(() => studentProfiles.id).notNull(),
  nomorMeja: integer("nomor_meja"),
  createdAt: timestamp("created_at").defaultNow()
});

// PMB / SIMPMB (Penerimaan Murid Baru)
export const ppdbConfig = pgTable("ppdb_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  tahunAjaran: varchar("tahun_ajaran", { length: 20 }).notNull(), // "2026/2027"
  namaSistem: varchar("nama_sistem", { length: 100 }).default("SIMPMB 2026"),
  isActive: boolean("is_active").default(true),
  tanggalPengumuman: timestamp("tanggal_pengumuman"),
  batasDaftarUlang: timestamp("batas_daftar_ulang"),
  nomorSk: varchar("nomor_sk", { length: 100 }),
  namaSk: text("nama_sk"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ppdbJalur = pgTable("ppdb_jalur", {
  id: uuid("id").primaryKey().defaultRandom(),
  configId: uuid("config_id").references(() => ppdbConfig.id, { onDelete: "cascade" }).notNull(),
  namaJalur: varchar("nama_jalur", { length: 50 }).notNull(), // "PRESTASI" | "REGULER"
  kuota: integer("kuota").notNull().default(0),
  nilaiMinimum: integer("nilai_minimum").notNull().default(70),
  requiresPrestasi: boolean("requires_prestasi").default(false),
  jadwalBuka: timestamp("jadwal_buka"),
  jadwalTutup: timestamp("jadwal_tutup"),
  persyaratan: text("persyaratan"), // JSON string or plain text
  deskripsi: text("deskripsi"),
  bobotNilai: integer("bobot_nilai").default(100), // percentage
  bobotPrestasi: integer("bobot_prestasi").default(0), // percentage
  isActive: boolean("is_active").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ppdbPendaftar = pgTable("ppdb_pendaftar", {
  id: uuid("id").primaryKey().defaultRandom(),
  jalurId: uuid("jalur_id").references(() => ppdbJalur.id).notNull(),
  noPendaftaran: varchar("no_pendaftaran", { length: 50 }).unique().notNull(), // PPDB2026/00001
  nisn: varchar("nisn", { length: 20 }).notNull(),
  email: varchar("email", { length: 255 }),
  status: varchar("status", { length: 30 }).default("menunggu"), // menunggu, terverifikasi, diterima, ditolak, cadangan
  catatanAdmin: text("catatan_admin"),
  nilaiAkhir: varchar("nilai_akhir", { length: 10 }), // calculated final score
  ranking: integer("ranking"),
  validationCode: varchar("validation_code", { length: 100 }),
  tglDaftar: timestamp("tgl_daftar").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ppdbDataDiri = pgTable("ppdb_data_diri", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  nik: varchar("nik", { length: 20 }).notNull(),
  namaLengkap: varchar("nama_lengkap", { length: 255 }).notNull(),
  tempatLahir: varchar("tempat_lahir", { length: 100 }).notNull(),
  tanggalLahir: date("tanggal_lahir").notNull(),
  jenisKelamin: varchar("jenis_kelamin", { length: 20 }).notNull(), // Laki-laki, Perempuan
  alamat: text("alamat").notNull(),
  namaAyah: varchar("nama_ayah", { length: 255 }),
  pekerjaanAyah: varchar("pekerjaan_ayah", { length: 100 }),
  namaIbu: varchar("nama_ibu", { length: 255 }),
  pekerjaanIbu: varchar("pekerjaan_ibu", { length: 100 }),
  noHpOrtu: varchar("no_hp_ortu", { length: 20 }).notNull(),
  createdAt: timestamp("created_at").defaultNow()
});

export const ppdbDataSekolah = pgTable("ppdb_data_sekolah", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  npsn: varchar("npsn", { length: 20 }),
  namaSekolah: varchar("nama_sekolah", { length: 255 }).notNull(),
  statusSekolah: varchar("status_sekolah", { length: 20 }).notNull(), // Negeri, Swasta
  alamatSekolah: text("alamat_sekolah"),
  tahunLulus: integer("tahun_lulus").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});

export const ppdbNilaiRaport = pgTable("ppdb_nilai_raport", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  semester: integer("semester").notNull(), // 1-5
  bIndonesia: varchar("b_indonesia", { length: 5 }),
  bInggris: varchar("b_inggris", { length: 5 }),
  matematika: varchar("matematika", { length: 5 }),
  ipa: varchar("ipa", { length: 5 }),
  ips: varchar("ips", { length: 5 }),
  rataRata: varchar("rata_rata", { length: 10 }),
  createdAt: timestamp("created_at").defaultNow()
});

export const ppdbPrestasi = pgTable("ppdb_prestasi", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  jenis: varchar("jenis", { length: 50 }).notNull(), // Akademik, Non-Akademik
  tingkat: varchar("tingkat", { length: 50 }).notNull(), // Kabupaten, Provinsi, Nasional
  namaKegiatan: varchar("nama_kegiatan", { length: 255 }).notNull(),
  peringkat: varchar("peringkat", { length: 50 }), // Juara 1, 2, 3, Harapan
  tahun: integer("tahun"),
  fileSertifikat: varchar("file_sertifikat", { length: 500 }),
  bobotNilai: varchar("bobot_nilai", { length: 10 }), // calculated
  createdAt: timestamp("created_at").defaultNow()
});

// Custom Tests / Ujian Internal (Ditambahkan sesuai revisi)
export const ppdbTesConfig = pgTable("ppdb_tes_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  jalurId: uuid("jalur_id").references(() => ppdbJalur.id, { onDelete: "cascade" }).notNull(),
  namaTes: varchar("nama_tes", { length: 150 }).notNull(),
  bobot: integer("bobot").notNull().default(10),
  isActive: boolean("is_active").default(true),
  pengujiId: text("penguji_id").references(() => user.id, { onDelete: "set null" }), // Tying test to specific examiner
  pengujiEmployeeId: uuid("penguji_employee_id").references(() => employees.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ppdbNilaiTes = pgTable("ppdb_nilai_tes", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  tesConfigId: uuid("tes_config_id").references(() => ppdbTesConfig.id, { onDelete: "cascade" }).notNull(),
  nilai: integer("nilai").notNull().default(0), // e.g. 0-100
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ppdbDokumen = pgTable("ppdb_dokumen", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).notNull(),
  jenisDokumen: varchar("jenis_dokumen", { length: 50 }).notNull(), // SKL, KK, AKTA, FOTO
  filePath: varchar("file_path", { length: 500 }).notNull(),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow()
});

export const ppdbDaftarUlang = pgTable("ppdb_daftar_ulang", {
  id: uuid("id").primaryKey().defaultRandom(),
  pendaftarId: uuid("pendaftar_id").references(() => ppdbPendaftar.id, { onDelete: "cascade" }).unique().notNull(),
  buktiPembayaranUrl: varchar("bukti_pembayaran_url", { length: 500 }),
  ijazahUrl: varchar("ijazah_url", { length: 500 }),
  kkUrl: varchar("kk_url", { length: 500 }),
  kipUrl: varchar("kip_url", { length: 500 }),
  photoUrl: varchar("photo_url", { length: 500 }),
  ukuranBaju: varchar("ukuran_baju", { length: 10 }), // S, M, L, XL, XXL
  ukuranCelana: varchar("ukuran_celana", { length: 50 }),
  status: varchar("status", { length: 30 }).default("menunggu_validasi"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Pengolahan Nilai Ijazah Kelas XII
export const ijazahSettings = pgTable("ijazah_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  reportWeight: integer("report_weight").default(60), // Persentase
  examWeight: integer("exam_weight").default(40), // Persentase
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ijazahSubjects = pgTable("ijazah_subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 150 }).notNull(),
  shortName: varchar("short_name", { length: 20 }), // Singkatan mapel untuk header Excel (e.g. "QH" for "Al-Qur'an Hadits")
  group: varchar("group", { length: 50 }).notNull(), // Kelompok A, Kelompok B, Muatan Lokal, Mapel Pilihan
  semester: varchar("semester", { length: 20 }).default("global"), // Deprecated, kept for backward compat temporarily
  orderNum: integer("order_num").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ijazahSubjectMappings = pgTable("ijazah_subject_mappings", {
  id: uuid("id").primaryKey().defaultRandom(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id, { onDelete: "cascade" }).notNull(),
  classIds: jsonb("class_ids").default([]), // array of strings (class UUIDs). Empty means applies to all classes.
  sem1: boolean("sem1").default(false),
  sem2: boolean("sem2").default(false),
  sem3: boolean("sem3").default(false),
  sem4: boolean("sem4").default(false),
  sem5: boolean("sem5").default(false),
  um: boolean("um").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const ijazahGrades = pgTable("ijazah_grades", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id, { onDelete: "cascade" }).notNull(),
  semester1: integer("semester_1"), 
  semester2: integer("semester_2"),
  semester3: integer("semester_3"),
  semester4: integer("semester_4"),
  semester5: integer("semester_5"),
  examScore: integer("exam_score"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Per-class subject selection persistence for Ekspor Leger & Ijazah
export const ijazahExportSelections = pgTable("ijazah_export_selections", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull().unique(),
  selections: jsonb("selections").default([]), // Array of { name: string, order: number }
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Attendance / Presensi Siswa
export const attendanceRecords = pgTable("attendance_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id),
  date: date("date").notNull(),
  checkIn: time("check_in"),          // jam masuk
  checkOut: time("check_out"),        // jam pulang
  status: varchar("status", { length: 20 }).notNull(), // Hadir, Terlambat, Alpa, Sakit, Izin, Bolos
  method: varchar("method", { length: 20 }).default("manual"), // qr_scan, manual, usb_scanner, system
  note: text("note"),
  recordedBy: text("recorded_by").references(() => user.id), // nullable for public scanner
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const attendanceSettings = pgTable("attendance_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id),
  checkInTime: time("check_in_time").notNull(),   // e.g. 06:30
  lateTime: time("late_time").notNull(),           // e.g. 07:30
  checkOutTime: time("check_out_time").notNull(),  // e.g. 13:00
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// Jurnal Mengajar (Teaching Journal / KBM)
// ═══════════════════════════════════════════════════════════════

// Master jadwal mengajar guru (dikelola admin)
export const teachingSubjects = pgTable("teaching_subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin, 2=Selasa, ... 6=Sabtu
  jamKe: varchar("jam_ke", { length: 20 }), // "1-2", "3-4", etc.
  waktuMulai: time("waktu_mulai"),
  waktuSelesai: time("waktu_selesai"),
  semester: varchar("semester", { length: 10 }).default("ganjil"), // ganjil, genap
  tahunAjaran: varchar("tahun_ajaran", { length: 20 }), // "2025/2026"
  isActive: boolean("is_active").default(true),
  kbmGenerated: boolean("kbm_generated").default(false), // true if auto-generated from KBM scheduler
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Jurnal entry utama
export const jurnalEntries = pgTable("jurnal_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  teachingSubjectId: uuid("teaching_subject_id").references(() => teachingSubjects.id),
  teacherId: uuid("teacher_id").references(() => employees.id).notNull(),
  classId: uuid("class_id").references(() => classes.id).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id),
  date: date("date").notNull(),
  jamKe: varchar("jam_ke", { length: 20 }),
  waktuMulai: time("waktu_mulai"),
  waktuSelesai: time("waktu_selesai"),
  linkRpp: text("link_rpp"), // URL ke dokumen RPP

  // Content
  materiPembelajaran: text("materi_pembelajaran"),
  metode: varchar("metode", { length: 255 }), // Metode pembelajaran
  capaianPembelajaran: text("capaian_pembelajaran"),
  kendalaDanSolusi: text("kendala_dan_solusi"),

  // Catatan & Evaluasi
  catatan: text("catatan"),
  evaluasi: text("evaluasi"),

  // Attendance summary (auto-calculated dari jurnalStudentAttendance)
  jumlahHadir: integer("jumlah_hadir").default(0),
  jumlahIzin: integer("jumlah_izin").default(0),
  jumlahSakit: integer("jumlah_sakit").default(0),
  jumlahAlpa: integer("jumlah_alpa").default(0),
  totalSiswa: integer("total_siswa").default(0),

  // Status workflow
  status: varchar("status", { length: 20 }).default("draft"), // draft, submitted, approved, rejected
  approvedBy: text("approved_by").references(() => user.id),
  approvedAt: timestamp("approved_at"),
  rejectionNote: text("rejection_note"),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Absensi per mata pelajaran (checklist kehadiran belajar per siswa)
export const jurnalStudentAttendance = pgTable("jurnal_student_attendance", {
  id: uuid("id").primaryKey().defaultRandom(),
  jurnalEntryId: uuid("jurnal_entry_id").references(() => jurnalEntries.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id).notNull(),
  status: varchar("status", { length: 20 }).notNull(), // Hadir, Izin, Sakit, Alpa
  note: text("note"),
  createdAt: timestamp("created_at").defaultNow()
});

// Lampiran/dokumentasi jurnal
export const jurnalAttachments = pgTable("jurnal_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  jurnalEntryId: uuid("jurnal_entry_id").references(() => jurnalEntries.id, { onDelete: "cascade" }).notNull(),
  fileType: varchar("file_type", { length: 20 }).notNull(), // photo, video
  fileUrl: varchar("file_url", { length: 500 }).notNull(),
  fileName: varchar("file_name", { length: 255 }),
  fileSize: integer("file_size"), // bytes
  caption: text("caption"),
  createdAt: timestamp("created_at").defaultNow()
});

// Template materi reusable
export const jurnalTemplates = pgTable("jurnal_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  teacherId: uuid("teacher_id").references(() => employees.id).notNull(),
  subjectName: varchar("subject_name", { length: 150 }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  usageCount: integer("usage_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Kode mata pelajaran untuk template Excel jadwal
export const jurnalMapelCodes = pgTable("jurnal_mapel_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 10 }).notNull().unique(),
  subjectName: varchar("subject_name", { length: 150 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Kelola waktu pelajaran per hari (jam ke berapa mulai & selesai)
export const jurnalTimeSlots = pgTable("jurnal_time_slots", {
  id: uuid("id").primaryKey().defaultRandom(),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin, 2=Selasa, ... 6=Sabtu
  jamKe: integer("jam_ke").notNull(),           // 1, 2, 3, ... 12
  waktuMulai: time("waktu_mulai").notNull(),    // e.g. 07:00
  waktuSelesai: time("waktu_selesai").notNull(), // e.g. 07:45
  label: varchar("label", { length: 50 }),       // optional: "Istirahat", etc.
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Metode pembelajaran shared — semua guru bisa tambah, semua bisa pakai
export const teachingMethods = pgTable("teaching_methods", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  createdBy: text("created_by").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Portal Orang Tua (Parent Portal)
// ═══════════════════════════════════════════════════════════════

export const parentLinks = pgTable("parent_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  relation: varchar("relation", { length: 20 }).default("wali"), // ayah, ibu, wali
  phone: varchar("phone", { length: 50 }),
  notificationEmail: boolean("notification_email").default(true),
  notificationWa: boolean("notification_wa").default(false),
  initialPassword: varchar("initial_password", { length: 50 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// WhatsApp Notification Log
// ═══════════════════════════════════════════════════════════════

export const waNotificationLog = pgTable("wa_notification_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "set null" }),
  phone: varchar("phone", { length: 50 }).notNull(),
  parentName: varchar("parent_name", { length: 255 }),
  messageType: varchar("message_type", { length: 50 }).notNull().default("attendance"),
  statusSent: varchar("status_sent", { length: 20 }).notNull(),
  deliveryStatus: varchar("delivery_status", { length: 20 }).notNull().default("pending"),
  errorMessage: text("error_message"),
  gatewayMessageId: varchar("gateway_message_id", { length: 255 }),
  retryCount: integer("retry_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Manajemen Pembagian Tugas KBM Guru
// ═══════════════════════════════════════════════════════════════

// Master mata pelajaran untuk KBM
export const kbmSubjects = pgTable("kbm_subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 10 }).notNull().unique(),
  nama: varchar("nama", { length: 150 }).notNull(),
  isActive: boolean("is_active").default(true),
  // Scheduler constraint fields
  maxJamKe: integer("max_jam_ke"),                    // null = no restriction, e.g. 6 = only jam 1-6
  minJamKe: integer("min_jam_ke"),                    // null = no restriction, e.g. 5 = only jam 5+
  allowSingleSplit: boolean("allow_single_split").default(false), // can be split to 1 JP (e.g. 3→2+1)
  isHeavy: boolean("is_heavy").default(false),         // heavy subject (no same-day in same class with other heavy)
  customSplitRule: jsonb("custom_split_rule"),          // override split: e.g. {"5": [3,2], "4": [2,2]}
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Distribusi jam mengajar (guru × kelas × mapel per semester)
export const distribusiJam = pgTable("distribusi_jam", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(), // 'ganjil' | 'genap'
  guruId: uuid("guru_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  kelasId: uuid("kelas_id").references(() => classes.id).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id).notNull(),
  jumlahJam: integer("jumlah_jam").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Template jenis tugas tambahan
export const tugasTambahanMaster = pgTable("tugas_tambahan_master", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaTugas: varchar("nama_tugas", { length: 150 }).notNull(),
  kategori: varchar("kategori", { length: 50 }).notNull(), // 'struktural' | 'kurikulum' | 'kesiswaan'
  defaultSetaraJam: integer("default_setara_jam").default(0),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Assignment tugas tambahan per guru per semester
export const tugasTambahan = pgTable("tugas_tambahan", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  guruId: uuid("guru_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  masterId: uuid("master_id").references(() => tugasTambahanMaster.id).notNull(),
  keterangan: text("keterangan"),
  setaraJam: integer("setara_jam").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Master ruangan (persiapan Fase 2 scheduler)
export const ruangan = pgTable("ruangan", {
  id: uuid("id").primaryKey().defaultRandom(),
  nama: varchar("nama", { length: 100 }).notNull(),
  tipe: varchar("tipe", { length: 50 }).default("reguler"), // reguler, lab_ipa, lab_agama, lab_komputer, perpustakaan
  kapasitas: integer("kapasitas").default(40),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ KBM Jadwal Version (Snapshot System) ════════════════════════════════════

export const jadwalVersion = pgTable("jadwal_version", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  nama: varchar("nama", { length: 100 }).notNull(), // "Auto v1", "Manual Edit 19 Mei"
  isAktif: boolean("is_aktif").default(false),
  totalSlots: integer("total_slots").default(0),
  totalFailed: integer("total_failed").default(0),
  qualityScore: integer("quality_score"),
  metadata: jsonb("metadata"), // generateReport, passResults, etc.
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Scheduling Rules (Aturan Jadwal — Relasi Antar Mapel) ═══════════════════

export const schedulingRules = pgTable("scheduling_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  ruleType: varchar("rule_type", { length: 50 }).notNull(),
  // Rule types:
  //   'not_same_day'        — Dua mapel tidak boleh di hari yang sama
  //   'must_consecutive'    — Dua mapel harus berurutan
  //   'must_first_or_last'  — Mapel harus di jam pertama atau terakhir
  //   'same_period_daily'   — Mapel harus di jam yang sama setiap hari
  subjectIds: jsonb("subject_ids").notNull(),     // UUID[] — mapel yang terlibat
  classScope: varchar("class_scope", { length: 20 }).default("all"), // 'all' | 'selected'
  classIds: jsonb("class_ids"),                   // UUID[] | null — kelas yang berlaku (null = semua)
  params: jsonb("params"),                        // extra params per rule type (e.g. { position: 'last' })
  priority: varchar("priority", { length: 20 }).default("normal"), // 'low' | 'normal' | 'high'
  isActive: boolean("is_active").default(true),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ KBM Jadwal (Phase 2 — Auto Scheduler) ══════════════════════════════════

export const kbmJadwal = pgTable("kbm_jadwal", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  versionId: uuid("version_id").references(() => jadwalVersion.id, { onDelete: "cascade" }),
  guruId: uuid("guru_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  kelasId: uuid("kelas_id").references(() => classes.id).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id).notNull(),
  ruanganId: uuid("ruangan_id").references(() => ruangan.id, { onDelete: "set null" }),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  jamKe: integer("jam_ke").notNull(), // 1, 2, 3, ...
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Guru Unavailability (Hari Kosong Guru) ══════════════════════════════════

export const guruUnavailability = pgTable("guru_unavailability", {
  id: uuid("id").primaryKey().defaultRandom(),
  guruId: uuid("guru_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Guru Slot Availability (Per Hari × Jam) ═════════════════════════════════

export const guruSlotAvailability = pgTable("guru_slot_availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  guruId: uuid("guru_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  jamKe: integer("jam_ke").notNull(), // 1, 2, 3, ...
  status: varchar("status", { length: 20 }).notNull().default("available"), // 'available' | 'conditional' | 'unavailable'
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Schedule Config (Konfigurasi Global Scheduler) ══════════════════════════

export const scheduleConfig = pgTable("schedule_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  maxDailyJpThreshold: integer("max_daily_jp_threshold").default(20), // guru with JP > this gets daily limit
  maxDailyJpLimit: integer("max_daily_jp_limit").default(6),          // max JP per day for those gurus
  afternoonStartJam: integer("afternoon_start_jam").default(7),       // jam ke berapa mulai "siang"
  afternoonExcludeFriday: boolean("afternoon_exclude_friday").default(true), // skip friday for afternoon rule
  defaultSplitRules: jsonb("default_split_rules").default('{"2":[2],"3":[3],"4":[2,2],"5":[3,2],"6":[3,3]}'),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Tracer Study (Pelacakan Alumni) ═════════════════════════════════════════

export const tracerStudies = pgTable("tracer_studies", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  targetYear: varchar("target_year", { length: 4 }), // e.g. "2024"
  status: varchar("status", { length: 20 }).default("Aktif"), // Aktif, Selesai
  targetResponses: integer("target_responses").default(0),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const tracerResponses = pgTable("tracer_responses", {
  id: uuid("id").primaryKey().defaultRandom(),
  studyId: uuid("study_id").references(() => tracerStudies.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  status: varchar("status", { length: 50 }).notNull(), // Bekerja, Kuliah, Wirausaha, Mencari Kerja
  companyOrCampus: varchar("company_or_campus", { length: 255 }),
  description: text("description"),
  payload: jsonb("payload"),
  buktiUrl: varchar("bukti_url", { length: 500 }),
  isVerified: boolean("is_verified").default(false),
  createdAt: timestamp("created_at").defaultNow()
});

// Jadwal Tugas Guru
export const masterDutyTypes = pgTable("master_duty_types", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 150 }).notNull(), // e.g., "Pembina Upacara", "Piket Pagi"
  color: varchar("color", { length: 20 }).default("#14b8a6"), // hex color
  icon: varchar("icon", { length: 20 }).default("📋"), // emoji or icon name
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

export const teacherDuties = pgTable("teacher_duties", {
  id: uuid("id").primaryKey().defaultRandom(),
  dutyDate: date("duty_date").notNull(),
  teacherId: uuid("teacher_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  dutyTypeId: uuid("duty_type_id").references(() => masterDutyTypes.id, { onDelete: "cascade" }).notNull(),
  notes: text("notes"),
  academicYear: varchar("academic_year", { length: 20 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow()
});

// Master mata pelajaran sentral
export const masterSubjects = pgTable("master_subjects", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 20 }).unique().notNull(),
  nama: varchar("nama", { length: 255 }).notNull(),
  shortName: varchar("short_name", { length: 50 }),
  kelompok: varchar("kelompok", { length: 50 }).default("Umum"),
  orderNum: integer("order_num").default(0),
  maxJamKe: integer("max_jam_ke"),
  minJamKe: integer("min_jam_ke"),
  allowSingleSplit: boolean("allow_single_split").default(false),
  isHeavy: boolean("is_heavy").default(false),
  customSplitRule: jsonb("custom_split_rule"),
  // Pembatasan (scheduling constraints)
  doubleLessonsOverBreaks: boolean("double_lessons_over_breaks").default(false),
  canBeOverLunch: boolean("can_be_over_lunch").default(false),
  oncePerDay: boolean("once_per_day").default(false),
  isTemporary: boolean("is_temporary").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══ Subject Slot Availability (Waktu Kosong Mapel per Hari × Jam) ════════════

export const subjectSlotAvailability = pgTable("subject_slot_availability", {
  id: uuid("id").primaryKey().defaultRandom(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id, { onDelete: "cascade" }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  jamKe: integer("jam_ke").notNull(), // 1, 2, 3, ...
  status: varchar("status", { length: 20 }).notNull().default("available"), // 'available' | 'conditional' | 'unavailable'
  reason: text("reason"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Popup Announcements — dynamic popup system for landing page
export const popupAnnouncements = pgTable("popup_announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),                       // Opsional: teks pengumuman
  type: varchar("type", { length: 30 }).notNull().default("image"), // 'image' | 'announcement'
  imageUrl: text("image_url"),                            // URL gambar/poster
  linkUrl: text("link_url"),                              // Opsional: link tujuan
  linkLabel: varchar("link_label", { length: 100 }),      // Label tombol link
  isActive: boolean("is_active").default(true),           // Toggle aktif/nonaktif manual
  startDate: timestamp("start_date"),                     // Kapan mulai tampil
  endDate: timestamp("end_date"),                         // Kapan berhenti tampil
  priority: integer("priority").default(0),               // Semakin tinggi = tampil duluan
  createdBy: text("created_by"),                          // ID admin yang membuat
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Downloads — public file download management
export const downloads = pgTable("downloads", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 255 }).notNull(),       // Nama file yang ditampilkan
  description: text("description"),                          // Deskripsi/departemen (e.g. "Accounting")
  fileName: varchar("file_name", { length: 255 }).notNull(), // Nama file asli
  filePath: text("file_path").notNull(),                     // Path relatif: /uploads/downloads/...
  fileSize: integer("file_size").notNull().default(0),       // Ukuran dalam bytes
  fileType: varchar("file_type", { length: 20 }).notNull().default("pdf"), // pdf, docx, xlsx, zip, pptx, img, apk
  category: varchar("category", { length: 50 }).notNull().default("pdf_documents"), // pdf_documents, project_assets, archive
  downloadCount: integer("download_count").notNull().default(0),
  isPublished: boolean("is_published").notNull().default(true), // true = Public, false = Private
  uploadedBy: text("uploaded_by").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Integration API (Single Source of Truth)
// ═══════════════════════════════════════════════════════════════

export const integrationApps = pgTable("integration_apps", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 150 }).notNull(),
  apiKey: varchar("api_key", { length: 100 }).unique().notNull(),
  isActive: boolean("is_active").default(true),
  createdBy: text("created_by").references(() => user.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// e-Rapor: Konfigurasi Bobot Penilaian per Kelas/Mapel/Semester
// KMA 450/2024 — Formula NA = (Rerata TP × bobot%) + (SAS × bobot%)
// ═══════════════════════════════════════════════════════════════

export const raporConfig = pgTable("rapor_config", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),         // 'ganjil' | 'genap'
  classId: uuid("class_id").references(() => classes.id),          // nullable = global default
  subjectId: uuid("subject_id").references(() => masterSubjects.id),  // nullable = global default
  bobotTp: integer("bobot_tp").notNull().default(60),              // Bobot rerata TP (%)
  bobotSas: integer("bobot_sas").notNull().default(40),            // Bobot SAS (%)
  kktp: integer("kktp").notNull().default(75),                     // Kriteria Ketercapaian TP
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// e-Rapor: Tujuan Pembelajaran (TP) Master — Jumlah TP dinamis
// ═══════════════════════════════════════════════════════════════

export const raporTp = pgTable("rapor_tp", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id).notNull(),
  tingkat: varchar("tingkat", { length: 10 }).default("ALL"),
  nomorTp: integer("nomor_tp").notNull(),                         // 1, 2, 3, ... (dinamis)
  judul: varchar("judul", { length: 255 }).notNull(),             // "Fikih Muamalah Kontemporer"
  deskripsi: text("deskripsi"),
  isArchived: boolean("is_archived").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// e-Rapor: Nilai Siswa per TP + SAS
// nilaiTp disimpan sebagai JSONB agar jumlah TP bisa dinamis
// ═══════════════════════════════════════════════════════════════

export const raporNilai = pgTable("rapor_nilai", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id).notNull(),
  semester: varchar("semester", { length: 10 }).notNull(),
  classId: uuid("class_id").references(() => classes.id).notNull(),
  subjectId: uuid("subject_id").references(() => masterSubjects.id).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  guruId: uuid("guru_id").references(() => employees.id),
  // Nilai per TP (JSONB untuk fleksibilitas jumlah TP dinamis)
  nilaiTp: jsonb("nilai_tp"),              // { "1": 88, "2": 92, "3": 85, "4": 90 }
  nilaiSas: integer("nilai_sas"),          // Nilai Sumatif Akhir Semester
  rerataTp: varchar("rerata_tp", { length: 10 }),
  nilaiAkhir: varchar("nilai_akhir", { length: 10 }),
  predikat: varchar("predikat", { length: 30 }),       // Sangat Baik / Baik / Cukup / Perlu Bimbingan
  catatanFormatif: text("catatan_formatif"),            // Catatan asesmen formatif (non-rapor)
  deskripsiCapaian: text("deskripsi_capaian"),          // Narasi deskripsi rapor
  isLocked: boolean("is_locked").default(false),        // Setelah di-finalize
  lockedAt: timestamp("locked_at"),
  lockedBy: text("locked_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Kartu Login Peserta Ujian (CBT credentials)
export const examLoginCards = pgTable("exam_login_cards", {
  id: uuid("id").primaryKey().defaultRandom(),
  ujianId: uuid("ujian_id").references(() => ujian.id, { onDelete: "cascade" }).notNull(),
  siswaId: uuid("siswa_id").references(() => studentProfiles.id).notNull(),
  ruangId: uuid("ruang_id").references(() => ruangUjian.id, { onDelete: "set null" }),
  username: varchar("username", { length: 30 }).notNull(),
  password: varchar("password", { length: 20 }).notNull(),
  nomorUrut: integer("nomor_urut").notNull(),
  createdAt: timestamp("created_at").defaultNow()
});

// ═══════════════════════════════════════════════════════════════
// LKH Generator (Laporan Kinerja Harian Digital Terintegrasi)
// ═══════════════════════════════════════════════════════════════

export const lkhWorkSchedules = pgTable("lkh_work_schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  dayOfWeek: integer("day_of_week").notNull(), // 1=Senin..6=Sabtu
  scheduleType: varchar("schedule_type", { length: 20 }).notNull().default("rutin"), // rutin | piket | shift
  shiftName: varchar("shift_name", { length: 100 }),
  unitKerja: varchar("unit_kerja", { length: 100 }),
  location: varchar("location", { length: 150 }),
  startTime: varchar("start_time", { length: 10 }).notNull(),
  endTime: varchar("end_time", { length: 10 }).notNull(),
  activityTitle: varchar("activity_title", { length: 255 }).notNull(),
  description: text("description"),
  color: varchar("color", { length: 20 }).default("#059669"),
  isActive: boolean("is_active").notNull().default(true),
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhAdditionalTasks = pgTable("lkh_additional_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  kbmTugasId: uuid("kbm_tugas_id").references(() => tugasTambahan.id, { onDelete: "set null" }),
  namaTugas: varchar("nama_tugas", { length: 255 }).notNull(),
  jabatanTerkait: varchar("jabatan_terkait", { length: 150 }),
  kategori: varchar("kategori", { length: 100 }).notNull().default("Tugas Tambahan"),
  periode: varchar("periode", { length: 100 }),
  startDate: date("start_date"),
  endDate: date("end_date"),
  responsibilityDesc: text("responsibility_desc"),
  defaultOutput: varchar("default_output", { length: 255 }),
  status: varchar("status", { length: 30 }).notNull().default("berjalan"), // berjalan | selesai | tertunda
  dayPatterns: jsonb("day_patterns").default([]), // [{ hari: string, uraian: string[], output?: string }]
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhTemplates = pgTable("lkh_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  isGlobal: boolean("is_global").notNull().default(false),
  scopeRole: varchar("scope_role", { length: 50 }),
  title: varchar("title", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull().default("KBM"),
  uraianFormat: text("uraian_format").notNull(),
  exampleOutput: varchar("example_output", { length: 255 }),
  isActive: boolean("is_active").notNull().default(true),
  usageCount: integer("usage_count").notNull().default(0),
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhAgendas = pgTable("lkh_agendas", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  eventDate: date("event_date").notNull(),
  endDate: date("end_date"),
  startTime: varchar("start_time", { length: 10 }),
  endTime: varchar("end_time", { length: 10 }),
  location: varchar("location", { length: 150 }),
  category: varchar("category", { length: 80 }).notNull().default("Kegiatan"),
  status: varchar("status", { length: 80 }).notNull().default("Terjadwal"),
  isHoliday: boolean("is_holiday").notNull().default(false),
  reminderMinutes: integer("reminder_minutes"),
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhNotes = pgTable("lkh_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  noteDate: date("note_date").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  content: text("content").notNull(),
  category: varchar("category", { length: 100 }).notNull().default("Tugas Lainnya"),
  outputHint: varchar("output_hint", { length: 255 }),
  isConverted: boolean("is_converted").notNull().default(false),
  convertedLkhId: uuid("converted_lkh_id"),
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhEntries = pgTable("lkh_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  entryDate: date("entry_date").notNull(),
  groupLabel: varchar("group_label", { length: 100 }),
  kegiatan: varchar("kegiatan", { length: 255 }).notNull(),
  uraian: text("uraian").notNull(),
  outputText: varchar("output_text", { length: 500 }),
  notes: text("notes"),
  sortOrder: integer("sort_order").notNull().default(0),
  status: varchar("status", { length: 20 }).notNull().default("saved"), // draft | saved
  verificationStatus: varchar("verification_status", { length: 20 }).notNull().default("none"), // none | submitted | approved | revision
  verifiedBy: text("verified_by").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at"),
  verificationNote: text("verification_note"),
  sourceType: varchar("source_type", { length: 30 }).notNull().default("manual"), // agenda | jadwal | jurnal | tugas | template | catatan | manual
  sourceRefKey: varchar("source_ref_key", { length: 255 }),
  clientUid: varchar("client_uid", { length: 100 }).notNull(),
  serverVersion: integer("server_version").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const lkhUserPreferences = pgTable("lkh_user_preferences", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }).unique(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  workingDaysMode: varchar("working_days_mode", { length: 20 }).notNull().default("mon_sat"), // mon_sat | mon_fri
  defaultReportPlace: varchar("default_report_place", { length: 150 }),
  supervisorName: varchar("supervisor_name", { length: 150 }),
  supervisorNip: varchar("supervisor_nip", { length: 50 }),
  unitKerja: varchar("unit_kerja", { length: 150 }),
  signatureUrl: text("signature_url"), // Fallback if user isn't linked to employees table yet
  customCategories: jsonb("custom_categories").default([]),
  agendaStatuses: jsonb("agenda_statuses").default([]),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// =========================================================================
// MODUL KOMITE / KEUANGAN KOMITE (7 Menu Terpusat — Tanpa SPB & RAPBM)
// =========================================================================

export const komitePengaturan = pgTable("komite_pengaturan", {
  id: uuid("id").primaryKey().defaultRandom(),
  modulAktif: boolean("modul_aktif").notNull().default(true),
  prefixKuitansi: varchar("prefix_kuitansi", { length: 40 }).notNull().default("KMT"),
  waKonfirmasi: varchar("wa_konfirmasi", { length: 50 }),
  waNotifOtomatis: boolean("wa_notif_otomatis").notNull().default(true),
  kontanPortalAktif: boolean("kontan_portal_aktif").notNull().default(true),
  kontanBatasHari: integer("kontan_batas_hari").notNull().default(3),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komitePetugasAkses = pgTable("komite_petugas_akses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").unique().references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  jabatanKomite: varchar("jabatan_komite", { length: 40 }).notNull().default("kasir_komite"), // bendahara_komite | kasir_komite | pengawas_komite
  canViewDashboard: boolean("can_view_dashboard").notNull().default(true),
  canManageTagihan: boolean("can_manage_tagihan").notNull().default(false),
  canKasir: boolean("can_kasir").notNull().default(false),
  canDiscount: boolean("can_discount").notNull().default(false), // Hanya Bendahara Komite / Kepala Madrasah
  canVerifyOnline: boolean("can_verify_online").notNull().default(false),
  canConfirmSetoran: boolean("can_confirm_setoran").notNull().default(false),
  canArusKas: boolean("can_arus_kas").notNull().default(false),
  canKoreksi: boolean("can_koreksi").notNull().default(false),
  canLaporan: boolean("can_laporan").notNull().default(true),
  canPengaturan: boolean("can_pengaturan").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  assignedBy: text("assigned_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteRekening = pgTable("komite_rekening", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaBank: varchar("nama_bank", { length: 100 }).notNull(),
  nomorRekening: varchar("nomor_rekening", { length: 80 }).notNull(),
  atasNama: varchar("atas_nama", { length: 150 }).notNull(),
  cabang: varchar("cabang", { length: 100 }),
  isActive: boolean("is_active").notNull().default(true),
  tampilPortalOrtu: boolean("tampil_portal_ortu").notNull().default(true),
  urutan: integer("urutan").notNull().default(1),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteQris = pgTable("komite_qris", {
  id: uuid("id").primaryKey().defaultRandom(),
  labelQris: varchar("label_qris", { length: 150 }).notNull(),
  merchantName: varchar("merchant_name", { length: 150 }).notNull(),
  nmid: varchar("nmid", { length: 80 }),
  imageUrl: text("image_url"),
  isActive: boolean("is_active").notNull().default(true),
  tampilPortalOrtu: boolean("tampil_portal_ortu").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteTarifMaster = pgTable("komite_tarif_master", {
  id: uuid("id").primaryKey().defaultRandom(),
  kategori: varchar("kategori", { length: 30 }).notNull(), // DSPT | SPP | DAFTAR_ULANG
  namaTarif: varchar("nama_tarif", { length: 180 }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "restrict" }).notNull(),
  angkatanKode: varchar("angkatan_kode", { length: 30 }), // DSPT tetap per angkatan masuk (mis. "2024", "2025")
  tingkat: varchar("tingkat", { length: 20 }), // X | XI | XII | SEMUA
  nominalDefault: integer("nominal_default").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteTagihanSiswa = pgTable("komite_tagihan_siswa", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "restrict" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "restrict" }).notNull(),
  tarifId: uuid("tarif_id").references(() => komiteTarifMaster.id, { onDelete: "set null" }),
  classIdSnapshot: uuid("class_id_snapshot").references(() => classes.id, { onDelete: "set null" }),
  kategori: varchar("kategori", { length: 30 }).notNull(), // DSPT | SPP | DAFTAR_ULANG
  jenisSub: varchar("jenis_sub", { length: 30 }).notNull(), // DSPT | SPP_BERJALAN | TUNGGAKAN_LALU | DAFTAR_ULANG
  periodeKode: varchar("periode_kode", { length: 40 }).notNull(), // misal '2026-07', 'ANGKATAN-2025', 'DU-26/27'
  periodeUrut: integer("periode_urut").notNull().default(0), // YYYYMM untuk wajib urutan FIFO SPP
  labelTagihan: varchar("label_tagihan", { length: 200 }).notNull(),
  nominalAwal: integer("nominal_awal").notNull(),
  nominalDiskon: integer("nominal_diskon").notNull().default(0),
  nominalNetto: integer("nominal_netto").notNull(),
  nominalTerbayar: integer("nominal_terbayar").notNull().default(0),
  sisaTagihan: integer("sisa_tagihan").notNull(),
  status: varchar("status", { length: 30 }).notNull().default("belum_lunas"), // belum_lunas | sebagian | lunas | nonaktif_mutasi
  nonaktifAlasan: text("nonaktif_alasan"),
  nonaktifAt: timestamp("nonaktif_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteTransaksi = pgTable("komite_transaksi", {
  id: uuid("id").primaryKey().defaultRandom(),
  nomorTransaksi: varchar("nomor_transaksi", { length: 50 }).notNull().unique(),
  idempotencyKey: varchar("idempotency_key", { length: 120 }).notNull().unique(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "restrict" }),
  classIdSnapshot: uuid("class_id_snapshot").references(() => classes.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "restrict" }).notNull(),
  tanggalTransaksi: timestamp("tanggal_transaksi").notNull().defaultNow(),
  sumberPenerimaan: varchar("sumber_penerimaan", { length: 30 }).notNull(), // wali_kelas | kasir | portal_ortu | pemasukan_manual
  metodePembayaran: varchar("metode_pembayaran", { length: 30 }).notNull(), // tunai | qris | transfer | kontan
  rekeningId: uuid("rekening_id").references(() => komiteRekening.id, { onDelete: "set null" }),
  qrisId: uuid("qris_id").references(() => komiteQris.id, { onDelete: "set null" }),
  petugasUserId: text("petugas_user_id").references(() => user.id, { onDelete: "set null" }),
  waliKelasId: uuid("wali_kelas_id").references(() => employees.id, { onDelete: "set null" }),
  parentLinkId: uuid("parent_link_id").references(() => parentLinks.id, { onDelete: "set null" }),
  totalBruto: integer("total_bruto").notNull(),
  totalDiskon: integer("total_diskon").notNull().default(0),
  totalBayar: integer("total_bayar").notNull(),
  alasanDiskon: text("alasan_diskon"),
  statusPembayaran: varchar("status_pembayaran", { length: 30 }).notNull().default("sah"), // sah | menunggu_verifikasi | janji_bayar_kontan | ditolak | dikoreksi | dibatalkan
  custodyStatus: varchar("custody_status", { length: 30 }).notNull().default("tidak_relevan"), // tidak_relevan | di_wali_kelas | menunggu_setoran | disetor_bendahara
  correctionOfId: uuid("correction_of_id"),
  alasanKoreksi: text("alasan_koreksi"),
  catatan: text("catatan"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteTransaksiDetail = pgTable("komite_transaksi_detail", {
  id: uuid("id").primaryKey().defaultRandom(),
  transaksiId: uuid("transaksi_id").references(() => komiteTransaksi.id, { onDelete: "cascade" }).notNull(),
  tagihanId: uuid("tagihan_id").references(() => komiteTagihanSiswa.id, { onDelete: "restrict" }).notNull(),
  kategori: varchar("kategori", { length: 30 }).notNull(),
  labelSnapshot: varchar("label_snapshot", { length: 200 }).notNull(),
  nominalDibayar: integer("nominal_dibayar").notNull(),
  nominalDiskon: integer("nominal_diskon").notNull().default(0),
});

export const komitePembayaranOnline = pgTable("komite_pembayaran_online", {
  id: uuid("id").primaryKey().defaultRandom(),
  transaksiId: uuid("transaksi_id").notNull().unique().references(() => komiteTransaksi.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").notNull().references(() => studentProfiles.id, { onDelete: "restrict" }),
  parentUserId: text("parent_user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  pilihanMetode: varchar("pilihan_metode", { length: 20 }).notNull(), // qris | transfer | kontan
  rekeningId: uuid("rekening_id").references(() => komiteRekening.id, { onDelete: "set null" }),
  qrisId: uuid("qris_id").references(() => komiteQris.id, { onDelete: "set null" }),
  nominalDiajukan: integer("nominal_diajukan").notNull(),
  namaPengirim: varchar("nama_pengirim", { length: 150 }),
  tanggalBayarOrtu: timestamp("tanggal_bayar_ortu").defaultNow(),
  kontanDeadlineAt: timestamp("kontan_deadline_at"),
  kontanKodeBooking: varchar("kontan_kode_booking", { length: 40 }),
  buktiUrl: text("bukti_url"),
  statusVerifikasi: varchar("status_verifikasi", { length: 30 }).notNull().default("menunggu_verifikasi"), // menunggu_verifikasi | janji_bayar_kontan | terverifikasi | ditolak | kadaluwarsa
  verifiedByUserId: text("verified_by_user_id").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at"),
  alasanPenolakan: text("alasan_penolakan"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteSetoranWali = pgTable("komite_setoran_wali", {
  id: uuid("id").primaryKey().defaultRandom(),
  kodeSetoran: varchar("kode_setoran", { length: 40 }).notNull().unique(),
  waliKelasId: uuid("wali_kelas_id").notNull().references(() => employees.id, { onDelete: "restrict" }),
  classIdSnapshot: uuid("class_id_snapshot").references(() => classes.id, { onDelete: "set null" }),
  penerimaBendaharaId: text("penerima_bendahara_id").references(() => user.id, { onDelete: "set null" }),
  tanggalSetor: timestamp("tanggal_setor").notNull().defaultNow(),
  totalNominal: integer("total_nominal").notNull(),
  metodeSetor: varchar("metode_setor", { length: 30 }).notNull().default("tunai"), // tunai | transfer
  buktiSetorUrl: text("bukti_setor_url"),
  status: varchar("status", { length: 30 }).notNull().default("menunggu_konfirmasi"), // menunggu_konfirmasi | diterima | ditolak
  catatanWali: text("catatan_wali"),
  catatanBendahara: text("catatan_bendahara"),
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const komiteSetoranWaliItem = pgTable("komite_setoran_wali_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  setoranId: uuid("setoran_id").notNull().references(() => komiteSetoranWali.id, { onDelete: "cascade" }),
  transaksiId: uuid("transaksi_id").notNull().references(() => komiteTransaksi.id, { onDelete: "restrict" }),
  nominal: integer("nominal").notNull(),
  isActiveClaim: boolean("is_active_claim").notNull().default(true),
});

export const komiteKuitansi = pgTable("komite_kuitansi", {
  id: uuid("id").primaryKey().defaultRandom(),
  transaksiId: uuid("transaksi_id").notNull().unique().references(() => komiteTransaksi.id, { onDelete: "cascade" }),
  nomorKuitansi: varchar("nomor_kuitansi", { length: 60 }).notNull().unique(),
  verifikasiHash: varchar("verifikasi_hash", { length: 80 }).notNull().unique(),
  petugasNamaSnapshot: varchar("petugas_nama_snapshot", { length: 150 }),
  petugasSignatureUrl: text("petugas_signature_url"),
  snapshotJson: jsonb("snapshot_json").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  printCount: integer("print_count").notNull().default(0),
  issuedAt: timestamp("issued_at").notNull().defaultNow(),
});

export const komiteArusKas = pgTable("komite_arus_kas", {
  id: uuid("id").primaryKey().defaultRandom(),
  nomorJurnal: varchar("nomor_jurnal", { length: 40 }).notNull().unique(),
  tanggalMutasi: timestamp("tanggal_mutasi").notNull().defaultNow(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "restrict" }),
  jenisMutasi: varchar("jenis_mutasi", { length: 30 }).notNull(), // pemasukan | pengeluaran | perpindahan_kas | koreksi
  akunKas: varchar("akun_kas", { length: 30 }).notNull(), // kas_wali_kelas | kas_bendahara_tunai | bank_komite
  kategoriArus: varchar("kategori_arus", { length: 40 }).notNull(), // DSPT | SPP | DAFTAR_ULANG | PEMASUKAN_MANUAL | PENGELUARAN_SNP | PENYETORAN_WALI | KOREKSI
  snpKode: varchar("snp_kode", { length: 20 }), // SNP-1 s.d. SNP-8
  arah: varchar("arah", { length: 10 }).notNull(), // masuk | keluar
  nominal: integer("nominal").notNull(),
  isPendapatanRiil: boolean("is_pendapatan_riil").notNull().default(true), // FALSE untuk perpindahan_kas agar tidak double counting!
  referensiType: varchar("referensi_type", { length: 30 }),
  referensiId: uuid("referensi_id"),
  lampiranUrl: text("lampiran_url"),
  keterangan: text("keterangan").notNull(),
  dibuatOleh: text("dibuat_oleh").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Modul Kesiswaan & Bimbingan Konseling (BK) — Prefix kbk_*
// ═══════════════════════════════════════════════════════════════

export const kbkPengaturan = pgTable("kbk_pengaturan", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  ambangPoinSp1: integer("ambang_poin_sp1").notNull().default(25),
  ambangPoinSp2: integer("ambang_poin_sp2").notNull().default(50),
  ambangPoinSp3: integer("ambang_poin_sp3").notNull().default(80),
  jendelaRisikoHari: integer("jendela_risiko_hari").notNull().default(30),
  koreksiBatasHari: integer("koreksi_batas_hari").notNull().default(3),
  bukuTamuRetensiHari: integer("buku_tamu_retensi_hari").notNull().default(90),
  eofficeJenisSuratId: uuid("eoffice_jenis_surat_id").references(() => jenisSurats.id, { onDelete: "set null" }),
  eofficeKkaKode: varchar("eoffice_kka_kode", { length: 50 }).default("KS.05"),
  eofficeDerajatKode: varchar("eoffice_derajat_kode", { length: 20 }).default("B"),
  izinkanWaliLihatMinatPsikotes: boolean("izinkan_wali_lihat_minat_psikotes").notNull().default(true),
  izinkanOrtuLihatMinatPsikotes: boolean("izinkan_ortu_lihat_minat_psikotes").notNull().default(false),
  ortuTampilKehadiran: boolean("ortu_tampil_kehadiran").notNull().default(true),
  ortuTampilPerizinan: boolean("ortu_tampil_perizinan").notNull().default(true),
  ortuTampilKedisiplinan: boolean("ortu_tampil_kedisiplinan").notNull().default(true),
  ortuTampilSp: boolean("ortu_tampil_sp").notNull().default(true),
  ortuTampilPt: boolean("ortu_tampil_pt").notNull().default(true),
  integrasiEofficeSp: boolean("integrasi_eoffice_sp").notNull().default(true),
  kirimWaPerizinan: boolean("kirim_wa_perizinan").notNull().default(false),
  kirimWaSp: boolean("kirim_wa_sp").notNull().default(true),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const kbkPetugasAkses = pgTable("kbk_petugas_akses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }),
  peranKesiswaan: varchar("peran_kesiswaan", { length: 40 }).notNull(), // wakamad_kesiswaan | guru_bk | guru_piket | petugas_kesiswaan | petugas_psikotes | petugas_pt
  capsJson: jsonb("caps_json").default({}),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const kbkAbsensiKoreksi = pgTable("kbk_absensi_koreksi", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  attendanceRecordId: uuid("attendance_record_id").references(() => attendanceRecords.id, { onDelete: "set null" }),
  tanggal: date("tanggal").notNull(),
  statusAsliSnapshot: varchar("status_asli_snapshot", { length: 30 }).notNull(),
  statusSesudah: varchar("status_sesudah", { length: 30 }).notNull(),
  alasanKoreksi: text("alasan_koreksi").notNull(),
  lampiranUrl: text("lampiran_url"),
  dikoreksiOlehUserId: text("dikoreksi_oleh_user_id").references(() => user.id, { onDelete: "set null" }),
  statusPersetujuan: varchar("status_persetujuan", { length: 30 }).notNull().default("disetujui"), // disetujui | menunggu_wakamad | ditolak
  approvedByUserId: text("approved_by_user_id").references(() => user.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  approvalNote: text("approval_note"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkAbsensiFinalHarian = pgTable("kbk_absensi_final_harian", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  tanggal: date("tanggal").notNull(),
  statusAsli: varchar("status_asli", { length: 30 }).notNull(),
  statusFinal: varchar("status_final", { length: 30 }).notNull(),
  sumberFinal: varchar("sumber_final", { length: 30 }).notNull().default("koreksi_wali"), // scan_gerbang | jurnal_mapel | koreksi_wali | perizinan_resmi
  koreksiTerakhirId: uuid("koreksi_terakhir_id").references(() => kbkAbsensiKoreksi.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const kbkPiketJadwal = pgTable("kbk_piket_jadwal", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  hariKe: integer("hari_ke").notNull(), // 1=Senin..6=Sabtu
  shiftNama: varchar("shift_nama", { length: 60 }).notNull(),
  jamMulai: varchar("jam_mulai", { length: 10 }),
  jamSelesai: varchar("jam_selesai", { length: 10 }),
  lokasiPos: varchar("lokasi_pos", { length: 150 }).notNull(),
  isActive: boolean("is_active").notNull().default(true),
  teacherDutyId: uuid("teacher_duty_id").references(() => teacherDuties.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPiketLog = pgTable("kbk_piket_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  piketJadwalId: uuid("piket_jadwal_id").references(() => kbkPiketJadwal.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  tanggal: date("tanggal").notNull(),
  jamCheckin: varchar("jam_checkin", { length: 10 }),
  jamCheckout: varchar("jam_checkout", { length: 10 }),
  ringkasanKejadian: text("ringkasan_kejadian").notNull(),
  keamananCatatan: text("keamanan_catatan"),
  kebersihanCatatan: text("kebersihan_catatan"),
  insidenCatatan: text("insiden_catatan"),
  jumlahTerlambatDitangani: integer("jumlah_terlambat_ditangani").notNull().default(0),
  jumlahIzinDiproses: integer("jumlah_izin_diproses").notNull().default(0),
  jumlahKelasKosongDitangani: integer("jumlah_kelas_kosong_ditangani").notNull().default(0),
  syncedToLkh: boolean("synced_to_lkh").notNull().default(false),
  lkhEntryId: uuid("lkh_entry_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPerizinan = pgTable("kbk_perizinan", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  tanggal: date("tanggal").notNull(),
  jenisIzin: varchar("jenis_izin", { length: 40 }).notNull(), // tidak_masuk | keluar_madrasah | tinggalkan_jam_pelajaran
  alasan: text("alasan").notNull(),
  jamKeMulai: integer("jam_ke_mulai"),
  jamKeSelesai: integer("jam_ke_selesai"),
  jamKeluarAktual: varchar("jam_keluar_aktual", { length: 10 }),
  estimasiKembali: varchar("estimasi_kembali", { length: 10 }),
  jamKembaliAktual: varchar("jam_kembali_aktual", { length: 10 }),
  status: varchar("status", { length: 30 }).notNull().default("disetujui"), // menunggu | disetujui | sedang_keluar | kembali | terlambat_kembali | ditolak
  penyetujuEmployeeId: uuid("penyetuju_employee_id").references(() => employees.id, { onDelete: "set null" }),
  pencatatUserId: text("pencatat_user_id").references(() => user.id, { onDelete: "set null" }),
  lampiranUrl: text("lampiran_url"),
  qrToken: varchar("qr_token", { length: 64 }),
  attachmentId: uuid("attachment_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const kbkPelanggaranKategori = pgTable("kbk_pelanggaran_kategori", {
  id: uuid("id").primaryKey().defaultRandom(),
  kode: varchar("kode", { length: 20 }).notNull().unique(),
  tipe: varchar("tipe", { length: 20 }).notNull().default("pelanggaran"), // pelanggaran | apresiasi
  kategori: varchar("kategori", { length: 80 }).notNull(),
  namaPelanggaran: text("nama_pelanggaran").notNull(),
  tingkat: varchar("tingkat", { length: 20 }).notNull().default("ringan"), // ringan | sedang | berat | positif
  poinDefault: integer("poin_default").notNull().default(5),
  pedomanPembinaan: text("pedoman_pembinaan"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPelanggaranSiswa = pgTable("kbk_pelanggaran_siswa", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  kategoriId: uuid("kategori_id").references(() => kbkPelanggaranKategori.id, { onDelete: "set null" }),
  tipe: varchar("tipe", { length: 20 }).notNull().default("pelanggaran"), // pelanggaran | apresiasi
  tanggal: date("tanggal").notNull(),
  lokasi: varchar("lokasi", { length: 150 }),
  deskripsiKejadian: text("deskripsi_kejadian"),
  poinSnapshot: integer("poin_snapshot").notNull().default(5),
  sanksiPembinaan: text("sanksi_pembinaan"),
  pelaporUserId: text("pelapor_user_id").references(() => user.id, { onDelete: "set null" }),
  statusPenanganan: varchar("status_penanganan", { length: 30 }).notNull().default("dicatat"), // dicatat | pembinaan_wali | dirujuk_bk | selesai
  attachmentId: uuid("attachment_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkSuratPeringatan = pgTable("kbk_surat_peringatan", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  sumberPengajuan: varchar("sumber_pengajuan", { length: 30 }).notNull().default("guru_bk"), // wali_kelas | guru_bk
  jenisSp: varchar("jenis_sp", { length: 30 }).notNull(), // SP1 | SP2 | SP3 | Pemanggilan_Ortu
  nomorSurat: varchar("nomor_surat", { length: 120 }).notNull(),
  eofficeSuratKeluarId: uuid("eoffice_surat_keluar_id").references(() => suratKeluars.id, { onDelete: "set null" }),
  verifyToken: varchar("verify_token", { length: 64 }),
  tanggalTerbit: date("tanggal_terbit").notNull(),
  tanggalPemanggilan: varchar("tanggal_pemanggilan", { length: 80 }),
  lokasiPertemuan: varchar("lokasi_pertemuan", { length: 150 }),
  ringkasanAlasan: text("ringkasan_alasan").notNull(),
  poinSaatTerbit: integer("poin_saat_terbit").notNull().default(0),
  status: varchar("status", { length: 30 }).notNull().default("menunggu_ttd"), // diusulkan_bk | ditolak_bk | menunggu_ttd | terbit | diterima_ortu | selesai
  pengusulUserId: text("pengusul_user_id").references(() => user.id, { onDelete: "set null" }),
  penerbitBkUserId: text("penerbit_bk_user_id").references(() => user.id, { onDelete: "set null" }),
  disetujuiBkAt: timestamp("disetujui_bk_at"),
  catatanBk: text("catatan_bk"),
  penandatanganUserId: text("penandatangan_user_id").references(() => user.id, { onDelete: "set null" }),
  ditandatanganiAt: timestamp("ditandatangani_at"),
  konfirmasiOrtuStatus: varchar("konfirmasi_ortu_status", { length: 30 }).notNull().default("belum_respon"), // belum_respon | akan_hadir | minta_reschedule
  konfirmasiOrtuCatatan: text("konfirmasi_ortu_catatan"),
  konfirmasiOrtuAt: timestamp("konfirmasi_ortu_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkBkBinaanKelas = pgTable("kbk_bk_binaan_kelas", {
  id: uuid("id").primaryKey().defaultRandom(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkBkTopik = pgTable("kbk_bk_topik", {
  id: uuid("id").primaryKey().defaultRandom(),
  bidang: varchar("bidang", { length: 60 }).notNull(), // Pribadi | Sosial | Belajar | Karir
  judulTopik: varchar("judul_topik", { length: 200 }).notNull(),
  tingkatSasaran: varchar("tingkat_sasaran", { length: 80 }),
  materiRingkas: text("materi_ringkas"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkBkMasalahKasus = pgTable("kbk_bk_masalah_kasus", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  konselorEmployeeId: uuid("konselor_employee_id").references(() => employees.id, { onDelete: "set null" }),
  topikId: uuid("topik_id").references(() => kbkBkTopik.id, { onDelete: "set null" }),
  sumberRujukan: varchar("sumber_rujukan", { length: 80 }).notNull(),
  judulKasusUmum: varchar("judul_kasus_umum", { length: 255 }).notNull(),
  tingkatKerahasiaan: varchar("tingkat_kerahasiaan", { length: 30 }).notNull().default("rahasia"), // rahasia | sangat_rahasia
  prioritas: varchar("prioritas", { length: 20 }).notNull().default("sedang"), // rendah | sedang | tinggi
  status: varchar("status", { length: 30 }).notNull().default("terbuka"), // terbuka | dalam_konseling | pemantauan | selesai | alihtangan
  statusKoordinasiPublik: text("status_koordinasi_publik"),
  pengirimUserId: text("pengirim_user_id").references(() => user.id, { onDelete: "set null" }),
  modeSamaran: boolean("mode_samaran").notNull().default(false),
  aliasNama: varchar("alias_nama", { length: 80 }),
  jadwalTemu: varchar("jadwal_temu", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const kbkBkSesiKonseling = pgTable("kbk_bk_sesi_konseling", {
  id: uuid("id").primaryKey().defaultRandom(),
  kasusId: uuid("kasus_id").references(() => kbkBkMasalahKasus.id, { onDelete: "cascade" }).notNull(),
  tanggalSesi: varchar("tanggal_sesi", { length: 60 }).notNull(),
  metode: varchar("metode", { length: 60 }).notNull().default("Tatap Muka Individual"),
  catatanPrivat: text("catatan_privat").notNull(),
  rencanaTindakLanjutUmum: text("rencana_tindak_lanjut_umum"),
  konselorUserId: text("konselor_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkBkHomeVisit = pgTable("kbk_bk_home_visit", {
  id: uuid("id").primaryKey().defaultRandom(),
  kasusId: uuid("kasus_id").references(() => kbkBkMasalahKasus.id, { onDelete: "set null" }),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  tanggalKunjungan: date("tanggal_kunjungan").notNull(),
  timKunjungan: varchar("tim_kunjungan", { length: 255 }).notNull(),
  pihakDitemui: varchar("pihak_ditemui", { length: 150 }).notNull(),
  alamatKunjungan: text("alamat_kunjungan"),
  laporanPrivat: text("laporan_privat").notNull(),
  rekomendasiUmum: text("rekomendasi_umum"),
  konfirmasiOrtuStatus: varchar("konfirmasi_ortu_status", { length: 30 }).notNull().default("belum_konfirmasi"), // belum_konfirmasi | disetujui_ortu | minta_penyesuaian
  konfirmasiOrtuCatatan: text("konfirmasi_ortu_catatan"),
  konfirmasiOrtuAt: timestamp("konfirmasi_ortu_at"),
  konfirmasiOrtuIp: varchar("konfirmasi_ortu_ip", { length: 64 }),
  attachmentId: uuid("attachment_id"),
  createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkBkKonferensiKasus = pgTable("kbk_bk_konferensi_kasus", {
  id: uuid("id").primaryKey().defaultRandom(),
  kasusId: uuid("kasus_id").references(() => kbkBkMasalahKasus.id, { onDelete: "set null" }),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  tanggalKonferensi: date("tanggal_konferensi").notNull(),
  pesertaRingkas: varchar("peserta_ringkas", { length: 255 }).notNull(),
  kesepakatanUmum: text("kesepakatan_umum").notNull(),
  laporanPrivat: text("laporan_privat").notNull(),
  konfirmasiOrtuStatus: varchar("konfirmasi_ortu_status", { length: 30 }).notNull().default("belum_konfirmasi"),
  konfirmasiOrtuCatatan: text("konfirmasi_ortu_catatan"),
  konfirmasiOrtuAt: timestamp("konfirmasi_ortu_at"),
  konfirmasiOrtuIp: varchar("konfirmasi_ortu_ip", { length: 64 }),
  createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkImportBatch = pgTable("kbk_import_batch", {
  id: uuid("id").primaryKey().defaultRandom(),
  jenisImport: varchar("jenis_import", { length: 30 }).notNull(), // psikotes | penerimaan_pt
  namaFile: varchar("nama_file", { length: 255 }).notNull(),
  totalBaris: integer("total_baris").notNull().default(0),
  barisValid: integer("baris_valid").notNull().default(0),
  barisError: integer("baris_error").notNull().default(0),
  diimporOlehUserId: text("diimpor_oleh_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPsikotesHasil = pgTable("kbk_psikotes_hasil", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  tanggalTes: date("tanggal_tes").notNull(),
  lembagaPenyelenggara: varchar("lembaga_penyelenggara", { length: 150 }),
  iqSkor: integer("iq_skor"),
  iqKategori: varchar("iq_kategori", { length: 80 }),
  gayaBelajar: varchar("gaya_belajar", { length: 80 }),
  bakatUtama: text("bakat_utama"),
  riasecKode: varchar("riasec_kode", { length: 40 }),
  mbtiTipe: varchar("mbti_tipe", { length: 20 }),
  rekomendasiJurusan: text("rekomendasi_jurusan"),
  catatanKonselor: text("catatan_konselor"),
  batchId: uuid("batch_id").references(() => kbkImportBatch.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPenerimaanPt = pgTable("kbk_penerimaan_pt", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  jalurMasuk: varchar("jalur_masuk", { length: 40 }).notNull(), // SNBP | SNBT | SPAN-PTKIN | UM-PTKIN | Mandiri PTN | Kedinasan | PTS / Beasiswa
  namaKampus: varchar("nama_kampus", { length: 200 }).notNull(),
  jenisKampus: varchar("jenis_kampus", { length: 30 }).notNull().default("PTN"),
  programStudi: varchar("program_studi", { length: 200 }).notNull(),
  statusPenerimaan: varchar("status_penerimaan", { length: 40 }).notNull().default("diterima"), // lulus | cadangan | diterima | registrasi_ulang | mengundurkan_diri
  isPilihanFinal: boolean("is_pilihan_final").notNull().default(false),
  beasiswaInfo: varchar("beasiswa_info", { length: 150 }),
  batchId: uuid("batch_id").references(() => kbkImportBatch.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkAuditAksesSensitif = pgTable("kbk_audit_akses_sensitif", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  roleSaatAkses: varchar("role_saat_akses", { length: 50 }).notNull(),
  modul: varchar("modul", { length: 60 }).notNull(),
  aksi: varchar("aksi", { length: 40 }).notNull(),
  targetId: text("target_id"),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "set null" }),
  ipAddress: varchar("ip_address", { length: 64 }),
  keterangan: text("keterangan"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Wali Kelas & Guru Piket Dedicated Domain Tables (Additive Restrukturisasi)
export const wkPengurusKelas = pgTable("wk_pengurus_kelas", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  jabatan: varchar("jabatan", { length: 80 }).notNull(), // Ketua Kelas | Wakil Ketua | Sekretaris | Bendahara | Keamanan | Kebersihan | Rohis
  periode: varchar("periode", { length: 60 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const wkPiketKebersihan = pgTable("wk_piket_kebersihan", {
  id: uuid("id").primaryKey().defaultRandom(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  hariKe: integer("hari_ke").notNull(), // 1=Senin..6=Sabtu
  areaTugas: varchar("area_tugas", { length: 120 }).notNull().default("Ruang Kelas"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const wkJurnalPembinaan = pgTable("wk_jurnal_pembinaan", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  waliUserId: text("wali_user_id").references(() => user.id, { onDelete: "set null" }),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  tanggal: date("tanggal").notNull(),
  kategori: varchar("kategori", { length: 60 }).notNull(), // Pembinaan | Sikap | Apresiasi | Teguran Lisan | Komunikasi Ortu
  judul: varchar("judul", { length: 200 }).notNull(),
  catatan: text("catatan").notNull(),
  tindakLanjut: text("tindak_lanjut"),
  rujukBk: boolean("rujuk_bk").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gpKelasKosongLog = pgTable("gp_kelas_kosong_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  tanggal: date("tanggal").notNull(),
  jamKe: varchar("jam_ke", { length: 20 }).notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }).notNull(),
  teachingSubjectId: uuid("teaching_subject_id").references(() => teachingSubjects.id, { onDelete: "set null" }),
  guruAsalId: uuid("guru_asal_id").references(() => employees.id, { onDelete: "set null" }),
  statusGuru: varchar("status_guru", { length: 40 }).notNull().default("Belum Hadir"), // Belum Hadir | Izin | Sakit | Dinas
  tindakan: varchar("tindakan", { length: 40 }).notNull().default("Tugas Mandiri"), // Guru Pengganti | Tugas Mandiri | Piket Awasi
  penggantiEmployeeId: uuid("pengganti_employee_id").references(() => employees.id, { onDelete: "set null" }),
  catatanTugas: text("catatan_tugas"),
  pencatatUserId: text("pencatat_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gpBukuTamu = pgTable("gp_buku_tamu", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaTamu: varchar("nama_tamu", { length: 150 }).notNull(),
  instansi: varchar("instansi", { length: 150 }),
  noHp: varchar("no_hp", { length: 40 }),
  kategoriTamu: varchar("kategori_tamu", { length: 40 }).notNull().default("Umum"), // Orang Tua | Dinas | Alumni | Umum
  keperluan: text("keperluan").notNull(),
  pihakDitujuEmployeeId: uuid("pihak_dituju_employee_id").references(() => employees.id, { onDelete: "set null" }),
  pihakDitujuNama: varchar("pihak_dituju_nama", { length: 150 }),
  waktuMasuk: timestamp("waktu_masuk").defaultNow().notNull(),
  waktuKeluar: timestamp("waktu_keluar"),
  status: varchar("status", { length: 30 }).notNull().default("sedang_berkunjung"), // sedang_berkunjung | keluar
  pencatatUserId: text("pencatat_user_id").references(() => user.id, { onDelete: "set null" }),
  retensiHapusPada: timestamp("retensi_hapus_pada").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const kbkPrivateAttachments = pgTable("kbk_private_attachments", {
  id: uuid("id").primaryKey().defaultRandom(),
  modul: varchar("modul", { length: 50 }).notNull(), // koreksi_absensi | perizinan | pelanggaran | home_visit | sesi_bk | gw_portofolio | gw_beasiswa
  ownerRecordId: uuid("owner_record_id"),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  storedPath: text("stored_path").notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  fileSize: integer("file_size").notNull().default(0),
  uploadedByUserId: text("uploaded_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════
// Modul Guru Wali (gw_*) — Pendampingan Longitudinal Murid (X-XII)
// ═══════════════════════════════════════════════════════════════

export const gwPenugasanGuruWali = pgTable("gw_penugasan_guru_wali", {
  id: uuid("id").primaryKey().defaultRandom(),
  guruEmployeeId: uuid("guru_employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearMulaiId: uuid("academic_year_mulai_id").references(() => academicYears.id, { onDelete: "set null" }),
  nomorSk: varchar("nomor_sk", { length: 120 }),
  tanggalSk: date("tanggal_sk"),
  tanggalMulai: date("tanggal_mulai").notNull(),
  tanggalSelesai: date("tanggal_selesai"),
  status: varchar("status", { length: 30 }).notNull().default("aktif"), // aktif | selesai | dialihkan
  alasanPengalihan: text("alasan_pengalihan"),
  assignedBy: text("assigned_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwProfilMinatPotensi = pgTable("gw_profil_minat_potensi", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
  mapelDiminati: jsonb("mapel_diminati").$type<string[]>().default([]),
  mapelSulit: jsonb("mapel_sulit").$type<string[]>().default([]),
  bidangAkademik: jsonb("bidang_akademik").$type<string[]>().default([]),
  bidangNonakademik: jsonb("bidang_nonakademik").$type<string[]>().default([]),
  hobiAktivitas: text("hobi_aktivitas"),
  keterampilan: jsonb("keterampilan").$type<string[]>().default([]),
  pengalamanOrganisasi: jsonb("pengalaman_organisasi").$type<string[]>().default([]),
  kegiatanSosialKeagamaan: text("kegiatan_sosial_keagamaan"),
  prestasiRingkas: jsonb("prestasi_ringkas").$type<string[]>().default([]),
  citaCita: varchar("cita_cita", { length: 255 }),
  bidangPekerjaanMinat: varchar("bidang_pekerjaan_minat", { length: 255 }),
  halInginDikembangkan: text("hal_ingin_dikembangkan"),
  refleksiMurid: text("refleksi_murid"),
  catatanObservasiGw: text("catatan_observasi_gw"),
  diisiMandiriAt: timestamp("diisi_mandiri_at"),
  ditinjauGwAt: timestamp("ditinjau_gw_at"),
  sumberIsian: varchar("sumber_isian", { length: 30 }).notNull().default("guru_wali"), // murid | guru_wali | kolaborasi
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwJurnalPendampingan = pgTable("gw_jurnal_pendampingan", {
  id: uuid("id").primaryKey().defaultRandom(),
  penugasanId: uuid("penugasan_id").references(() => gwPenugasanGuruWali.id, { onDelete: "set null" }),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  guruEmployeeId: uuid("guru_employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  referralBkKasusId: uuid("referral_bk_kasus_id").references(() => kbkBkMasalahKasus.id, { onDelete: "set null" }),
  lkhEntryId: uuid("lkh_entry_id").references(() => lkhEntries.id, { onDelete: "set null" }),
  semester: varchar("semester", { length: 15 }).notNull().default("Ganjil"),
  tanggal: date("tanggal").notNull(),
  metodePertemuan: varchar("metode_pertemuan", { length: 40 }).notNull().default("tatap_muka"), // tatap_muka | kelompok | daring | koordinasi_ortu
  topikPembahasan: varchar("topik_pembahasan", { length: 255 }).notNull(),
  kondisiPerkembangan: text("kondisi_perkembangan").notNull(),
  halPositif: text("hal_positif").notNull(),
  kendalaDihadapi: text("kendala_dihadapi"),
  arahanRekomendasi: text("arahan_rekomendasi"),
  kesepakatanMurid: text("kesepakatan_murid"),
  rencanaTindakLanjut: text("rencana_tindak_lanjut"),
  jadwalPertemuanBerikutnya: date("jadwal_pertemuan_berikutnya"),
  statusPenyelesaian: varchar("status_penyelesaian", { length: 30 }).notNull().default("selesai"), // terjadwal | berjalan | selesai
  perluPerhatianKhusus: boolean("perlu_perhatian_khusus").notNull().default(false),
  bagikanRingkasanOrtu: boolean("bagikan_ringkasan_ortu").notNull().default(false),
  syncedToLkh: boolean("synced_to_lkh").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwTargetPengembangan = pgTable("gw_target_pengembangan", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  guruEmployeeId: uuid("guru_employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
  jangka: varchar("jangka", { length: 20 }).notNull().default("menengah"), // pendek | menengah | panjang
  kategori: varchar("kategori", { length: 60 }).notNull().default("akademik"),
  namaTarget: varchar("nama_target", { length: 200 }).notNull(),
  latarBelakang: text("latar_belakang"),
  kondisiAwal: text("kondisi_awal"),
  targetCapai: text("target_capai").notNull(),
  langkahKegiatan: text("langkah_kegiatan"),
  dukunganDiperlukan: text("dukungan_diperlukan"),
  indikatorKeberhasilan: text("indikator_keberhasilan"),
  mulaiTanggal: date("mulai_tanggal"),
  targetTanggal: date("target_tanggal"),
  persentaseProgres: integer("persentase_progres").notNull().default(0),
  status: varchar("status", { length: 30 }).notNull().default("aktif"), // draf | aktif | dalam_progres | perlu_penyesuaian | tercapai | dihentikan
  hasilEvaluasi: text("hasil_evaluasi"),
  catatanGuruWali: text("catatan_guru_wali"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwProgresTarget = pgTable("gw_progres_target", {
  id: uuid("id").primaryKey().defaultRandom(),
  targetId: uuid("target_id").references(() => gwTargetPengembangan.id, { onDelete: "cascade" }).notNull(),
  dicatatOlehUserId: text("dicatat_oleh_user_id").references(() => user.id, { onDelete: "set null" }),
  tanggal: date("tanggal").notNull(),
  persentase: integer("persentase").notNull().default(0),
  catatanProgres: text("catatan_progres").notNull(),
  hambatan: text("hambatan"),
  buktiRef: text("bukti_ref"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gwMonitoringPeriode = pgTable("gw_monitoring_periode", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  guruEmployeeId: uuid("guru_employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }).notNull(),
  semester: varchar("semester", { length: 15 }).notNull(), // Ganjil | Genap
  aspekData: jsonb("aspek_data").$type<Record<string, { rating: string; catatan: string }>>().default({}),
  snapshotAkademik: jsonb("snapshot_akademik").$type<any>().default({}),
  snapshotKehadiran: jsonb("snapshot_kehadiran").$type<any>().default({}),
  catatanUmumPeriode: text("catatan_umum_periode"),
  rekomendasiPeriodeDepan: text("rekomendasi_periode_depan"),
  disetujuiPada: timestamp("disetujui_pada"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwMasterPtProdi = pgTable("gw_master_pt_prodi", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaPt: varchar("nama_pt", { length: 200 }).notNull(),
  jenisPt: varchar("jenis_pt", { length: 30 }).notNull().default("PTN"), // PTN | PTS | PTKIN | PTKIS | Politeknik | Kedinasan
  provinsi: varchar("provinsi", { length: 100 }),
  kota: varchar("kota", { length: 100 }),
  fakultas: varchar("fakultas", { length: 150 }),
  programStudi: varchar("program_studi", { length: 200 }).notNull(),
  jenjang: varchar("jenjang", { length: 20 }).notNull().default("S1"),
  kategoriBidang: varchar("kategori_bidang", { length: 100 }).notNull(),
  akreditasi: varchar("akreditasi", { length: 40 }),
  mapelPendukung: jsonb("mapel_pendukung").$type<string[]>().default([]),
  jalurTersedia: jsonb("jalur_tersedia").$type<string[]>().default([]),
  perkiraanUktBiaya: text("perkiraan_ukt_biaya"),
  infoBeasiswa: text("info_beasiswa"),
  persyaratanRingkas: text("persyaratan_ringkas"),
  tautanResmi: text("tautan_resmi"),
  statusVerifikasi: varchar("status_verifikasi", { length: 30 }).notNull().default("perlu_pemeriksaan"), // terverifikasi | perlu_pemeriksaan | kedaluwarsa
  verifiedByUserId: text("verified_by_user_id").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwMasterJalurSeleksi = pgTable("gw_master_jalur_seleksi", {
  id: uuid("id").primaryKey().defaultRandom(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  kode: varchar("kode", { length: 40 }).notNull(),
  namaJalur: varchar("nama_jalur", { length: 150 }).notNull(),
  kategori: varchar("kategori", { length: 50 }).notNull().default("SNPMB"), // SNPMB | PTKIN | Mandiri | Kedinasan | Vokasi | Kerja_Wirausaha
  persyaratanUmum: text("persyaratan_umum"),
  jadwalBuka: date("jadwal_buka"),
  jadwalTutup: date("jadwal_tutup"),
  checklistTemplate: jsonb("checklist_template").$type<Array<{ kode: string; nama: string }>>().default([]),
  tautanResmi: text("tautan_resmi"),
  statusVerifikasi: varchar("status_verifikasi", { length: 30 }).notNull().default("perlu_pemeriksaan"),
  verifiedByUserId: text("verified_by_user_id").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwMasterBeasiswa = pgTable("gw_master_beasiswa", {
  id: uuid("id").primaryKey().defaultRandom(),
  namaBeasiswa: varchar("nama_beasiswa", { length: 200 }).notNull(),
  penyelenggara: varchar("penyelenggara", { length: 150 }).notNull(),
  jenis: varchar("jenis", { length: 60 }).notNull().default("Nasional"),
  persyaratanRingkas: text("persyaratan_ringkas"),
  jadwalPendaftaran: varchar("jadwal_pendaftaran", { length: 150 }),
  tautanResmi: text("tautan_resmi"),
  statusVerifikasi: varchar("status_verifikasi", { length: 30 }).notNull().default("perlu_pemeriksaan"),
  verifiedByUserId: text("verified_by_user_id").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwRencanaStudi = pgTable("gw_rencana_studi", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  ptProdiId: uuid("pt_prodi_id").references(() => gwMasterPtProdi.id, { onDelete: "set null" }),
  jalurSeleksiId: uuid("jalur_seleksi_id").references(() => gwMasterJalurSeleksi.id, { onDelete: "set null" }),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
  prioritasPilihan: varchar("prioritas_pilihan", { length: 20 }).notNull().default("utama"), // utama | alternatif_1 | alternatif_2
  jalurPascaLulus: varchar("jalur_pasca_lulus", { length: 60 }).notNull().default("Belum Menentukan Pilihan"),
  kategoriBidangUtama: varchar("kategori_bidang_utama", { length: 100 }),
  kategoriBidangAlternatif: varchar("kategori_bidang_alternatif", { length: 100 }),
  namaPtCustom: varchar("nama_pt_custom", { length: 200 }),
  namaProdiMinat: varchar("nama_prodi_minat", { length: 200 }),
  alasanMemilih: text("alasan_memilih"),
  mapelPendukung: jsonb("mapel_pendukung").$type<string[]>().default([]),
  kemampuanPerluDitingkatkan: text("kemampuan_perlu_ditingkatkan"),
  aspirasiKarier: varchar("aspirasi_karier", { length: 200 }),
  tingkatKeyakinan: integer("tingkat_keyakinan").notNull().default(3),
  pertanyaanKonsultasi: text("pertanyaan_konsultasi"),
  catatanKonsultasiGw: text("catatan_konsultasi_gw"),
  statusTahap: varchar("status_tahap", { length: 40 }).notNull().default("eksplorasi"), // belum_menentukan | eksplorasi | rencana_ditetapkan | persiapan_berkas | proses_seleksi | final_terkonfirmasi
  statusPersetujuanOrtu: varchar("status_persetujuan_ortu", { length: 30 }).notNull().default("belum_dibagikan"), // belum_dibagikan | menunggu | diketahui_disetujui | perlu_diskusi
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwRiwayatPerubahanRencana = pgTable("gw_riwayat_perubahan_rencana", {
  id: uuid("id").primaryKey().defaultRandom(),
  rencanaStudiId: uuid("rencana_studi_id").references(() => gwRencanaStudi.id, { onDelete: "cascade" }).notNull(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  changedByUserId: text("changed_by_user_id").references(() => user.id, { onDelete: "set null" }),
  snapshotSebelum: jsonb("snapshot_sebelum").$type<any>(),
  snapshotSesudah: jsonb("snapshot_sesudah").$type<any>().notNull(),
  alasanPerubahan: text("alasan_perubahan"),
  catatanMurid: text("catatan_murid"),
  catatanGuruWali: text("catatan_guru_wali"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const gwPersiapanStudi = pgTable("gw_persiapan_studi", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  rencanaStudiId: uuid("rencana_studi_id").references(() => gwRencanaStudi.id, { onDelete: "set null" }),
  jalurSeleksiId: uuid("jalur_seleksi_id").references(() => gwMasterJalurSeleksi.id, { onDelete: "set null" }),
  itemKode: varchar("item_kode", { length: 50 }).notNull(),
  namaItem: varchar("nama_item", { length: 200 }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("belum"), // belum | proses | selesai
  catatanKelengkapan: text("catatan_kelengkapan"),
  verifiedByGwAt: timestamp("verified_by_gw_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwPendampinganBeasiswa = pgTable("gw_pendampingan_beasiswa", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  beasiswaId: uuid("beasiswa_id").references(() => gwMasterBeasiswa.id, { onDelete: "cascade" }).notNull(),
  statusKelayakanAwal: varchar("status_kelayakan_awal", { length: 40 }).notNull().default("perlu_verifikasi"), // perlu_verifikasi | memenuhi_kriteria_awal | belum_memenuhi_sementara
  statusPendaftaran: varchar("status_pendaftaran", { length: 30 }).notNull().default("minat"), // minat | siapkan_berkas | terdaftar | lulus | tidak_lulus
  hasilSeleksi: varchar("hasil_seleksi", { length: 100 }),
  catatanPendampingan: text("catatan_pendampingan"),
  attachmentId: uuid("attachment_id").references(() => kbkPrivateAttachments.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwKonsultasiOrtu = pgTable("gw_konsultasi_ortu", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  parentUserId: text("parent_user_id").references(() => user.id, { onDelete: "set null" }),
  guruEmployeeId: uuid("guru_employee_id").references(() => employees.id, { onDelete: "set null" }),
  rencanaStudiId: uuid("rencana_studi_id").references(() => gwRencanaStudi.id, { onDelete: "set null" }),
  jenisAktivitas: varchar("jenis_aktivitas", { length: 40 }).notNull().default("konfirmasi_rencana"), // konfirmasi_rencana | permintaan_konsultasi | catatan_komunikasi
  tanggapanStatus: varchar("tanggapan_status", { length: 30 }).notNull().default("menunggu"), // menunggu | setuju | perlu_diskusi | selesai
  masukanOrangTua: text("masukan_orang_tua"),
  dukunganKeluarga: text("dukungan_keluarga"),
  jadwalKonsultasi: varchar("jadwal_konsultasi", { length: 100 }),
  catatanHasilGw: text("catatan_hasil_gw"),
  konfirmasiIp: varchar("konfirmasi_ip", { length: 64 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwPortofolioItem = pgTable("gw_portofolio_item", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
  attachmentId: uuid("attachment_id").references(() => kbkPrivateAttachments.id, { onDelete: "set null" }),
  createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
  kategori: varchar("kategori", { length: 50 }).notNull().default("karya_proyek"),
  judul: varchar("judul", { length: 255 }).notNull(),
  penyelenggara: varchar("penyelenggara", { length: 150 }),
  tingkat: varchar("tingkat", { length: 60 }),
  tahun: varchar("tahun", { length: 10 }),
  deskripsi: text("deskripsi"),
  statusVerifikasiGw: varchar("status_verifikasi_gw", { length: 30 }).notNull().default("tercatat"), // tercatat | terverifikasi
  tampilkanPortofolioCetak: boolean("tampilkan_portofolio_cetak").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const gwStudentSelfTokens = pgTable("gw_student_self_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => studentProfiles.id, { onDelete: "cascade" }).notNull(),
  issuedByEmployeeId: uuid("issued_by_employee_id").references(() => employees.id, { onDelete: "set null" }),
  tokenHash: varchar("token_hash", { length: 128 }).notNull(),
  scope: varchar("scope", { length: 60 }).notNull().default("profil_dan_rencana"),
  expiresAt: timestamp("expires_at").notNull(),
  usedCount: integer("used_count").notNull().default(0),
  revoked: boolean("revoked").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// ═══════════════════════════════════════════════════════════════════════════
// Modul Presensi Kegiatan Eksternal Guru & Pegawai (Hybrid + Android Native)
// ═══════════════════════════════════════════════════════════════════════════

export const extAttendanceSettings = pgTable("ext_attendance_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  requireDeviceBinding: boolean("require_device_binding").notNull().default(true),
  autoApproveFirstDevice: boolean("auto_approve_first_device").notNull().default(true),
  allowUnregisteredMenuNavigation: boolean("allow_unregistered_menu_navigation").notNull().default(true),
  defaultRadiusMeters: integer("default_radius_meters").notNull().default(100),
  maxAccuracyMeters: integer("max_accuracy_meters").notNull().default(50),
  maxLocationAgeSeconds: integer("max_location_age_seconds").notNull().default(30),
  mockLocationPolicy: varchar("mock_location_policy", { length: 30 }).notNull().default("reject"), // reject | flag
  playIntegrityPolicy: varchar("play_integrity_policy", { length: 40 }).notNull().default("require_device"), // require_strong | require_device | require_basic_or_review | lenient_staging
  requireLiveSelfie: boolean("require_live_selfie").notNull().default(true),
  allowManualVerification: boolean("allow_manual_verification").notNull().default(true),
  photoRetentionDays: integer("photo_retention_days").notNull().default(180),
  livenessEnabled: boolean("liveness_enabled").notNull().default(false),
  enableOpeningReminder: boolean("enable_opening_reminder").notNull().default(true),
  enableClosingReminder: boolean("enable_closing_reminder").notNull().default(true),
  closingReminderMinutes: integer("closing_reminder_minutes").notNull().default(15),
  notifyRoles: jsonb("notify_roles").$type<string[]>().notNull().default(["admin", "kepala_madrasah", "wakil_kepala"]),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const extAttendanceLocations = pgTable("ext_attendance_locations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 180 }).notNull(),
  address: text("address"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  radiusMeters: integer("radius_meters").notNull().default(100),
  maxAccuracyMeters: integer("max_accuracy_meters").notNull().default(50),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const extAttendanceEvents = pgTable("ext_attendance_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 220 }).notNull(),
  description: text("description"),
  eventType: varchar("event_type", { length: 60 }).notNull().default("dinas"), // apel | upacara | doa_bersama | dinas | rakor | workshop | lainnya
  organizer: varchar("organizer", { length: 160 }),
  eventDate: date("event_date").notNull(),
  startTime: varchar("start_time", { length: 10 }).notNull(), // HH:mm
  endTime: varchar("end_time", { length: 10 }).notNull(), // HH:mm
  checkinOpenAt: timestamp("checkin_open_at", { withTimezone: true }).notNull(),
  checkinCloseAt: timestamp("checkin_close_at", { withTimezone: true }).notNull(),
  timezone: varchar("timezone", { length: 50 }).notNull().default("Asia/Makassar"),
  locationId: uuid("location_id").references(() => extAttendanceLocations.id, { onDelete: "set null" }),
  locationNameSnapshot: varchar("location_name_snapshot", { length: 180 }).notNull(),
  locationAddressSnapshot: text("location_address_snapshot"),
  snapshotLat: doublePrecision("snapshot_lat").notNull(),
  snapshotLng: doublePrecision("snapshot_lng").notNull(),
  snapshotRadiusMeters: integer("snapshot_radius_meters").notNull().default(100),
  maxAccuracyOverride: integer("max_accuracy_override"),
  targetMode: varchar("target_mode", { length: 30 }).notNull().default("selected"), // all_active_staff | selected
  attachmentUrl: text("attachment_url"),
  attachmentName: varchar("attachment_name", { length: 255 }),
  status: varchar("status", { length: 30 }).notNull().default("active"), // draft | active | cancelled | archived
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  deletedAt: timestamp("deleted_at"),
});

export const extAttendanceParticipants = pgTable(
  "ext_attendance_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    isRequired: boolean("is_required").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    eventEmployeeUnique: uniqueIndex("uq_ext_att_participants_event_emp").on(table.eventId, table.employeeId),
  })
);

export const registeredDevices = pgTable("registered_devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  deviceKeyId: varchar("device_key_id", { length: 80 }).notNull(), // SHA-256 hex of SPKI public key
  publicKeyPem: text("public_key_pem").notNull(),
  keyAttestationLevel: varchar("key_attestation_level", { length: 30 }).notNull().default("unknown"), // strongbox | tee | software | unknown
  attestationVerified: boolean("attestation_verified").notNull().default(false),
  deviceModel: varchar("device_model", { length: 140 }),
  deviceManufacturer: varchar("device_manufacturer", { length: 100 }),
  osVersion: varchar("os_version", { length: 40 }),
  sdkInt: integer("sdk_int"),
  appVersion: varchar("app_version", { length: 40 }),
  integrityStatusOnRegister: varchar("integrity_status_on_register", { length: 50 }),
  registrationReason: text("registration_reason"),
  status: varchar("status", { length: 30 }).notNull().default("pending"), // pending | active | blocked | revoked
  registeredAt: timestamp("registered_at", { withTimezone: true }).defaultNow(),
  approvedBy: text("approved_by").references(() => user.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedBy: text("revoked_by").references(() => user.id, { onDelete: "set null" }),
  revokeReason: text("revoke_reason"),
});

export const deviceBindingLogs = pgTable("device_binding_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  action: varchar("action", { length: 50 }).notNull(), // register_request | approved | rejected | blocked | reset | reinstall_recovery | reactivated
  oldDeviceId: uuid("old_device_id"),
  newDeviceId: uuid("new_device_id"),
  oldKeyMasked: varchar("old_key_masked", { length: 40 }),
  newKeyMasked: varchar("new_key_masked", { length: 40 }),
  reason: text("reason").notNull(),
  actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
  ipAddress: varchar("ip_address", { length: 80 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const extAttendanceChallenges = pgTable("ext_attendance_challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  nonce: varchar("nonce", { length: 96 }).unique().notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }),
  purpose: varchar("purpose", { length: 40 }).notNull(), // device_register | attendance_check
  deviceKeyId: varchar("device_key_id", { length: 80 }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const extAttendancePhotos = pgTable("ext_attendance_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  fileName: varchar("file_name", { length: 255 }).notNull(),
  storedPath: text("stored_path").notNull(),
  sha256Hash: varchar("sha256_hash", { length: 64 }).notNull(),
  mimeType: varchar("mime_type", { length: 60 }).notNull().default("image/jpeg"),
  fileSize: integer("file_size").notNull().default(0),
  capturedSource: varchar("captured_source", { length: 40 }).notNull().default("camerax_front"),
  purgedAt: timestamp("purged_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const extAttendanceRecords = pgTable("ext_attendance_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }).notNull(),
  registeredDeviceId: uuid("registered_device_id").references(() => registeredDevices.id, { onDelete: "set null" }),
  attendanceMode: varchar("attendance_mode", { length: 30 }).notNull().default("gps_native"), // gps_native | manual_approved
  status: varchar("status", { length: 30 }).notNull().default("hadir"), // hadir | ditolak | perlu_pemeriksaan | batal
  idempotencyKey: varchar("idempotency_key", { length: 96 }).unique().notNull(),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }).notNull(),
  submittedLat: doublePrecision("submitted_lat"),
  submittedLng: doublePrecision("submitted_lng"),
  gpsAccuracyMeters: doublePrecision("gps_accuracy_meters"),
  distanceMeters: doublePrecision("distance_meters"),
  locationCapturedAt: timestamp("location_captured_at", { withTimezone: true }),
  isMockReported: boolean("is_mock_reported").notNull().default(false),
  integrityVerdict: varchar("integrity_verdict", { length: 60 }),
  integrityStatus: varchar("integrity_status", { length: 40 }).notNull().default("unverified"), // verified | rejected | warning_review | unavailable_technical
  photoId: uuid("photo_id").references(() => extAttendancePhotos.id, { onDelete: "set null" }),
  manualRequestId: uuid("manual_request_id"),
  signatureVerified: boolean("signature_verified").notNull().default(false),
  verifiedByUserId: text("verified_by_user_id").references(() => user.id, { onDelete: "set null" }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  verificationNotes: text("verification_notes"),
  rejectionReason: text("rejection_reason"),
  retainedUntil: timestamp("retained_until", { withTimezone: true }).notNull(),
  piiPurgedAt: timestamp("pii_purged_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const extAttendanceManualRequests = pgTable("ext_attendance_manual_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }).notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  technicalIssueType: varchar("technical_issue_type", { length: 50 }).notNull(), // gps_unavailable | gps_inaccurate | network_error | integrity_unavailable | camera_error | device_issue | other
  reason: text("reason").notNull(),
  evidencePhotoId: uuid("evidence_photo_id").references(() => extAttendancePhotos.id, { onDelete: "set null" }),
  reportedLat: doublePrecision("reported_lat"),
  reportedLng: doublePrecision("reported_lng"),
  status: varchar("status", { length: 30 }).notNull().default("pending"), // pending | approved | rejected
  reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNotes: text("review_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
});

export const attendanceSecurityLogs = pgTable("attendance_security_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "set null" }),
  registeredDeviceId: uuid("registered_device_id").references(() => registeredDevices.id, { onDelete: "set null" }),
  eventCode: varchar("event_code", { length: 60 }).notNull(),
  severity: varchar("severity", { length: 20 }).notNull().default("warning"), // info | warning | high | critical
  outcome: varchar("outcome", { length: 40 }).notNull(), // DITERIMA | DITOLAK | PERLU_PEMERIKSAAN | TIDAK_DAPAT_DIVERIFIKASI
  details: jsonb("details").$type<Record<string, any>>().default({}),
  ipAddress: varchar("ip_address", { length: 80 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const extAttendanceNotifications = pgTable("ext_attendance_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
  recordId: uuid("record_id").references(() => extAttendanceRecords.id, { onDelete: "set null" }),
  actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
  actorName: varchar("actor_name", { length: 180 }).notNull(),
  eventTitle: varchar("event_title", { length: 220 }).notNull(),
  notifType: varchar("notif_type", { length: 40 }).notNull().default("attendance_checkin"), // attendance_checkin | manual_request | security_alert
  message: text("message").notNull(),
  timeLabelWita: varchar("time_label_wita", { length: 30 }).notNull(),
  fcmSentCount: integer("fcm_sent_count").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const fcmDeviceTokens = pgTable("fcm_device_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
  fcmToken: text("fcm_token").unique().notNull(),
  platform: varchar("platform", { length: 30 }).notNull().default("android"),
  appVersion: varchar("app_version", { length: 40 }),
  isActive: boolean("is_active").notNull().default(true),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
});

export const extAttendanceReminderDispatches = pgTable(
  "ext_attendance_reminder_dispatches",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id").references(() => extAttendanceEvents.id, { onDelete: "cascade" }).notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }).notNull(),
    phase: varchar("phase", { length: 30 }).notNull(), // opening | closing_soon
    sentVia: varchar("sent_via", { length: 30 }).notNull().default("fcm_sse"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (table) => ({
    uniqueEventUserPhase: uniqueIndex("uq_ext_att_reminder_event_user_phase").on(
      table.eventId,
      table.userId,
      table.phase
    ),
  })
);

export const userMenuUsage = pgTable(
  "user_menu_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .references(() => user.id, { onDelete: "cascade" })
      .notNull(),
    menuKey: varchar("menu_key", { length: 64 }).notNull(),
    hitCount: integer("hit_count").notNull().default(0),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    uniqueUserMenuKey: uniqueIndex("uq_user_menu_usage_user_menu").on(
      table.userId,
      table.menuKey
    ),
  })
);



