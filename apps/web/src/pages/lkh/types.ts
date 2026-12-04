export type SyncItemStatus = 'local_only' | 'pending' | 'syncing' | 'synced' | 'failed';

export type LkhSourceType =
  | 'agenda'
  | 'jadwal'
  | 'jurnal'
  | 'tugas'
  | 'template'
  | 'catatan'
  | 'manual';

export interface LkhEntryRecord {
  id?: string;
  clientUid: string;
  userId: string;
  employeeId?: string | null;
  entryDate: string; // YYYY-MM-DD
  groupLabel?: string | null;
  kegiatan: string;
  uraian: string;
  outputText?: string | null;
  notes?: string | null;
  sortOrder: number;
  status: 'draft' | 'saved';
  verificationStatus?: 'none' | 'submitted' | 'approved' | 'revision';
  sourceType: LkhSourceType;
  sourceRefKey?: string | null;
  serverVersion: number;
  expectedServerVersion?: number;
  syncStatus: SyncItemStatus;
  syncError?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface LkhNoteRecord {
  id?: string;
  clientUid: string;
  userId: string;
  noteDate: string;
  title: string;
  content: string;
  category: string;
  outputHint?: string | null;
  isConverted: boolean;
  convertedLkhId?: string | null;
  serverVersion: number;
  expectedServerVersion?: number;
  syncStatus: SyncItemStatus;
  syncError?: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface LkhTemplateRecord {
  id?: string;
  clientUid: string;
  userId?: string | null;
  isGlobal: boolean;
  scopeRole?: string | null;
  title: string;
  category: string;
  uraianFormat: string;
  exampleOutput?: string | null;
  isActive: boolean;
  usageCount: number;
  serverVersion: number;
  syncStatus: SyncItemStatus;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface LkhAgendaRecord {
  id?: string;
  clientUid: string;
  userId: string;
  title: string;
  description?: string | null;
  eventDate: string;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  location?: string | null;
  category: string;
  status: string;
  isHoliday: boolean;
  reminderMinutes?: number | null;
  serverVersion: number;
  expectedServerVersion?: number;
  syncStatus: SyncItemStatus;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface DayPattern {
  hari: string;
  uraian: string[];
  output?: string;
}

export interface LkhAdditionalTaskRecord {
  id?: string;
  clientUid: string;
  userId: string;
  kbmTugasId?: string | null;
  namaTugas: string;
  jabatanTerkait?: string | null;
  kategori: string;
  periode?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  responsibilityDesc?: string | null;
  defaultOutput?: string | null;
  status: 'berjalan' | 'selesai' | 'tertunda';
  dayPatterns: DayPattern[];
  serverVersion: number;
  expectedServerVersion?: number;
  syncStatus: SyncItemStatus;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface LkhWorkScheduleRecord {
  id?: string;
  clientUid: string;
  userId: string;
  dayOfWeek: number; // 1..6
  scheduleType: 'rutin' | 'piket' | 'shift';
  shiftName?: string | null;
  unitKerja?: string | null;
  location?: string | null;
  startTime: string;
  endTime: string;
  activityTitle: string;
  description?: string | null;
  color?: string | null;
  isActive: boolean;
  serverVersion: number;
  expectedServerVersion?: number;
  syncStatus: SyncItemStatus;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface LkhBootstrapPayload {
  userId: string;
  cachedAt: number;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    image?: string | null;
  } | null;
  employee: {
    id: string;
    name: string;
    nip: string;
    type: string;
    rank?: string | null;
    grade?: string | null;
    position?: string | null;
    birthPlace?: string | null;
    birthDate?: string | null;
    photoUrl?: string | null;
    signatureUrl?: string | null;
    phone?: string | null;
    task?: string | null;
  } | null;
  isTendik: boolean;
  institution: {
    schoolName: string;
    districtCity: string;
    province: string;
    principalName: string;
    principalNip: string;
  };
  preferences: {
    workingDaysMode: 'mon_sat' | 'mon_fri';
    defaultReportPlace: string;
    supervisorName: string;
    supervisorNip: string;
    unitKerja: string;
    signatureUrl: string | null;
    customCategories: string[];
    agendaStatuses: string[];
  };
  globalLkhConfig: {
    workingDaysMode: 'mon_sat' | 'mon_fri';
    verificationEnabled: boolean;
    defaultCategories: string[];
    agendaStatuses: string[];
  };
  references: {
    schoolEvents: Array<{
      id: string;
      title: string;
      description?: string | null;
      eventDate: string;
      endDate?: string | null;
      category: string;
      academicYear: string;
    }>;
    teachingSchedules: Array<{
      id: string;
      source: string;
      dayOfWeek: number;
      jamKeLabel: string;
      startTime: string;
      endTime: string;
      className: string;
      subjectName: string;
      roomName?: string | null;
    }>;
    kbmAssignments: Array<{
      id: string;
      namaTugas: string | null;
      kategori: string | null;
      keterangan?: string | null;
      setaraJam: number;
      semester: string;
    }>;
    teacherDuties: Array<{
      id: string;
      dutyDate: string;
      notes?: string | null;
      dutyName: string | null;
      dutyColor?: string | null;
      dutyIcon?: string | null;
    }>;
  };
}

export interface LkhConflictItem {
  entity: 'entries' | 'notes' | 'agendas' | 'tasks' | 'workSchedules';
  clientUid: string;
  local: any;
  server: any;
}

export interface LkhDateSourcesResponse {
  date: string;
  dayOfWeek: number;
  hariName: string;
  isHoliday: boolean;
  holidayReasons: string[];
  usedSourceKeys: string[];
  agendas: Array<{
    sourceRefKey: string;
    id: string;
    origin: 'school_events' | 'lkh_agendas';
    title: string;
    description: string;
    category: string;
    status?: string;
    location?: string | null;
    isHoliday: boolean;
    timeLabel: string;
  }>;
  teachingSchedules: Array<{
    sourceRefKey: string;
    id: string;
    origin: string;
    kegiatan: string;
    uraian: string;
    output: string;
  }>;
  jurnals: Array<{
    sourceRefKey: string;
    id: string;
    kegiatan: string;
    uraian: string;
    output: string;
  }>;
  workSchedules: Array<{
    sourceRefKey: string;
    id: string;
    kegiatan: string;
    uraian: string;
    output: string;
  }>;
  additionalTasks: Array<{
    sourceRefKey: string;
    kegiatan: string;
    uraian: string;
    output: string;
    badge: string;
  }>;
  templates: LkhTemplateRecord[];
  notes: LkhNoteRecord[];
}
