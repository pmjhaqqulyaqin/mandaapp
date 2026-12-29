import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import {
  X,
  Search,
  Save,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  AlertTriangle,
  BookOpen,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@mandaapp/ui/src/components/Button';
import { toast } from 'sonner';

interface MutasiFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'masuk' | 'keluar' | 'internal';
  initialData?: any;
}

interface ConversionGradeRow {
  subjectName: string;
  semester: number;
  classLevel: string;
  score: string;
}

const DEFAULT_EXIT_REASONS = [
  { code: 'MUTASI', studentStatus: 'Mutasi', label: 'Pindah Sekolah / Mutasi', description: 'Peserta didik pindah ke satuan pendidikan lain.', requiresSuratPindah: true },
  { code: 'MENGUNDURKAN_DIRI', studentStatus: 'Keluar', label: 'Mengundurkan Diri', description: 'Berhenti atas permohonan orang tua/wali.', requiresSuratPindah: false },
  { code: 'DIKELUARKAN_DO', studentStatus: 'DO', label: 'Dikeluarkan (Drop Out / DO)', description: 'Dikeluarkan sesuai ketentuan tata tertib madrasah.', requiresSuratPindah: false },
  { code: 'PUTUS_SEKOLAH', studentStatus: 'DO', label: 'Putus Sekolah', description: 'Berhenti belajar di tengah semester tanpa surat pindah.', requiresSuratPindah: false },
  { code: 'WAFAT', studentStatus: 'Keluar', label: 'Wafat / Meninggal Dunia', description: 'Peserta didik meninggal dunia.', requiresSuratPindah: false },
  { code: 'HILANG', studentStatus: 'Keluar', label: 'Hilang / Tanpa Keterangan', description: 'Tidak diketahui keberadaannya.', requiresSuratPindah: false },
];

const inferGradeLevel = (name?: string | null) => {
  const s = String(name || '').trim().toUpperCase();
  if (/^(XII|12)\b/.test(s) || s.startsWith('XII')) return 'XII';
  if (/^(XI|11)\b/.test(s) || s.startsWith('XI')) return 'XI';
  if (/^(X|10)\b/.test(s) || s.startsWith('X')) return 'X';
  return '';
};

export const MutasiFormModal: React.FC<MutasiFormModalProps> = ({ isOpen, onClose, type, initialData }) => {
  const queryClient = useQueryClient();
  const { viewingPeriod } = useAcademicPeriod();
  const isEditing = Boolean(initialData?.id);

  // For type === 'masuk' when creating new: 'new_student' | 'existing_student'
  const [masukMode, setMasukMode] = useState<'new_student' | 'existing_student'>('new_student');
  const [tingkatFilter, setTingkatFilter] = useState<string>('ALL');
  const [showGradesAccordion, setShowGradesAccordion] = useState(false);
  const [conversionGrades, setConversionGrades] = useState<ConversionGradeRow[]>([]);
  const [confirmDifferentLevel, setConfirmDifferentLevel] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');

  const [formData, setFormData] = useState<any>({
    studentId: '',
    // New transfer student profile fields
    fullName: '',
    nisn: '',
    nik: '',
    nis: '',
    gender: 'Laki-laki',
    agama: 'Islam',
    birthPlace: '',
    birthDate: '',
    address: '',
    // Common mutation fields
    reasonCode: type === 'keluar' ? 'MUTASI' : type === 'masuk' ? 'MASUK_PINDAHAN' : 'PINDAH_ROMBEL',
    reason: '',
    fromSchool: '',
    toSchool: '',
    destinationAddress: '',
    destinationNpsn: '',
    emisMutationCode: '',
    fromClass: '',
    toClass: '',
    toClassId: '',
    keluarStatus: 'Mutasi',
    suratNumber: '',
    effectiveDate: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setMasukMode('existing_student');
      setShowGradesAccordion(false);
      setConversionGrades([]);
      setConfirmDifferentLevel(false);
      setFormData({
        ...initialData,
        toClassId: initialData.toClassId || '',
        reasonCode: initialData.reasonCode || (type === 'keluar' ? 'MUTASI' : type === 'masuk' ? 'MASUK_PINDAHAN' : 'PINDAH_ROMBEL'),
        effectiveDate: initialData.effectiveDate
          ? new Date(initialData.effectiveDate).toISOString().split('T')[0]
          : new Date().toISOString().split('T')[0],
      });
      setStudentSearch(initialData.student?.fullName || '');
    } else {
      setMasukMode(type === 'masuk' ? 'new_student' : 'existing_student');
      setTingkatFilter('ALL');
      setShowGradesAccordion(false);
      setConversionGrades([]);
      setConfirmDifferentLevel(false);
      setFormData({
        studentId: '',
        fullName: '',
        nisn: '',
        nik: '',
        nis: '',
        gender: 'Laki-laki',
        agama: 'Islam',
        birthPlace: '',
        birthDate: '',
        address: '',
        reasonCode: type === 'keluar' ? 'MUTASI' : type === 'masuk' ? 'MASUK_PINDAHAN' : 'PINDAH_ROMBEL',
        reason: '',
        fromSchool: '',
        toSchool: '',
        destinationAddress: '',
        destinationNpsn: '',
        emisMutationCode: '',
        fromClass: '',
        toClass: '',
        toClassId: '',
        keluarStatus: 'Mutasi',
        suratNumber: '',
        effectiveDate: new Date().toISOString().split('T')[0],
      });
      setStudentSearch('');
    }
  }, [isOpen, initialData, type]);

  // Search existing students (for existing_student masuk, keluar, internal)
  const { data: students = [] } = useQuery({
    queryKey: ['students-search', studentSearch],
    queryFn: () => apiClient<any[]>(`/students/search-autocomplete?q=${encodeURIComponent(studentSearch)}`),
    enabled: isOpen && (type !== 'masuk' || masukMode === 'existing_student') && studentSearch.length > 1 && !formData.studentId,
  });

  // Fetch active rombels with real-time quota for masuk / internal
  const { data: classOptions = [] } = useQuery({
    queryKey: ['mutation-classes-options', viewingPeriod?.academicYearId, viewingPeriod?.semester],
    queryFn: () => {
      const p = new URLSearchParams();
      if (viewingPeriod?.academicYearId) p.set('academicYearId', viewingPeriod.academicYearId);
      if (viewingPeriod?.semester) p.set('semester', viewingPeriod.semester);
      const qs = p.toString() ? `?${p.toString()}` : '';
      return apiClient<any[]>(`/classes${qs}`);
    },
    enabled: isOpen && (type === 'masuk' || type === 'internal'),
  });

  // Fetch standardized Dapodik/EMIS exit reason codes & E-Office SKet preview
  const { data: reasonMeta } = useQuery({
    queryKey: ['mutation-reason-codes'],
    queryFn: () => apiClient<any>('/mutations/reason-codes'),
    enabled: isOpen && type === 'keluar',
  });

  const exitReasons = reasonMeta?.studentExitReasons || DEFAULT_EXIT_REASONS;
  const selectedExitMeta = exitReasons.find((r: any) => r.code === formData.reasonCode) || exitReasons[0];
  const eofficePreview = reasonMeta?.eofficePreview;

  const filteredClassOptions = useMemo(() => {
    return classOptions.filter((c: any) => {
      if (tingkatFilter === 'ALL') return true;
      const lvl = c.tingkatKode || inferGradeLevel(c.name);
      return lvl === tingkatFilter;
    });
  }, [classOptions, tingkatFilter]);

  const fromLevel = useMemo(() => inferGradeLevel(formData.fromClass), [formData.fromClass]);
  const selectedTargetClass = useMemo(
    () => classOptions.find((c: any) => c.id === formData.toClassId),
    [classOptions, formData.toClassId]
  );
  const toLevel = useMemo(
    () => selectedTargetClass?.tingkatKode || inferGradeLevel(selectedTargetClass?.name),
    [selectedTargetClass]
  );
  const isCrossLevelInternal =
    type === 'internal' && Boolean(fromLevel && toLevel && fromLevel !== toLevel);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['mutations-all'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-recent'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-stats'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-directory'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-keluar'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-masuk'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-internal'] });
    queryClient.invalidateQueries({ queryKey: ['mutations-laporan'] });
    queryClient.invalidateQueries({ queryKey: ['students'] });
    queryClient.invalidateQueries({ queryKey: ['classes'] });
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const periodPayload = {
        ...(viewingPeriod?.academicYearId ? { academicYearId: viewingPeriod.academicYearId } : {}),
        ...(viewingPeriod?.semester ? { semester: viewingPeriod.semester } : {}),
      };

      if (!isEditing && type === 'masuk' && masukMode === 'new_student') {
        if (!formData.fullName?.trim()) throw new Error('Nama lengkap siswa wajib diisi.');
        if (!/^\d{10}$/.test(String(formData.nisn || '').trim())) {
          throw new Error('NISN wajib tepat 10 digit angka.');
        }
        if (!formData.toClassId) throw new Error('Rombel tujuan wajib dipilih.');
        return apiClient('/mutations/masuk-baru', {
          method: 'POST',
          data: {
            fullName: formData.fullName,
            nisn: formData.nisn,
            nik: formData.nik || undefined,
            nis: formData.nis || undefined,
            gender: formData.gender,
            agama: formData.agama,
            birthPlace: formData.birthPlace || undefined,
            birthDate: formData.birthDate || undefined,
            address: formData.address || undefined,
            fromSchool: formData.fromSchool,
            fromClass: formData.fromClass,
            destinationNpsn: formData.destinationNpsn || undefined,
            emisMutationCode: formData.emisMutationCode || undefined,
            targetClassId: formData.toClassId,
            effectiveDate: formData.effectiveDate,
            suratNumber: formData.suratNumber || undefined,
            reason: formData.reason || undefined,
            conversionGrades: conversionGrades.filter((g) => g.subjectName.trim() && String(g.score).trim() !== ''),
            ...periodPayload,
          },
        });
      }

      if (type === 'internal' && isCrossLevelInternal && !confirmDifferentLevel) {
        throw new Error(`Centang persetujuan pindah lintas tingkat (${fromLevel} → ${toLevel}) atau pilih rombel pada tingkat ${fromLevel}.`);
      }

      const payload = {
        ...formData,
        type,
        keluarStatus: selectedExitMeta?.studentStatus || formData.keluarStatus,
        confirmDifferentLevel,
        ...(type === 'masuk' && conversionGrades.length > 0
          ? { conversionGrades: conversionGrades.filter((g) => g.subjectName.trim() && String(g.score).trim() !== '') }
          : {}),
        ...periodPayload,
      };

      if (isEditing) {
        return apiClient(`/mutations/${initialData.id}`, {
          method: 'PUT',
          data: payload,
        });
      }
      return apiClient('/mutations', {
        method: 'POST',
        data: payload,
      });
    },
    onSuccess: (res: any) => {
      invalidateAll();
      if (!isEditing && type === 'keluar' && res?.suratNumber) {
        toast.success(`Mutasi keluar dicatat. Nomor Surat E-Office: ${res.suratNumber}`);
      } else if (!isEditing && type === 'masuk' && masukMode === 'new_student') {
        toast.success(`Siswa pindahan ${formData.fullName} berhasil masuk ke rombel ${res?.assignedClassName || ''}.`);
      } else {
        toast.success('Data mutasi berhasil disimpan.');
      }
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Gagal menyimpan data mutasi.');
    },
  });

  if (!isOpen) return null;

  const addGradeRow = () => {
    setConversionGrades((prev) => [
      ...prev,
      { subjectName: '', semester: 1, classLevel: 'X', score: '' },
    ]);
  };

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-[#121D18] w-full max-w-2xl rounded-3xl shadow-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-gray-100 dark:border-[#273B31]">
          <div>
            <h2 className="text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">
              {isEditing ? 'Edit Data Mutasi ' : 'Catat Mutasi '}
              <span className="capitalize text-[#059669] dark:text-[#34D399]">{type}</span>
            </h2>
            {viewingPeriod && (
              <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                Periode: TA {viewingPeriod.tahunAjaran} • {viewingPeriod.semesterLabel}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-[#1E352B] transition-colors"
            aria-label="Tutup modal"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 hide-scrollbar flex flex-col gap-4">
          {/* Mode Switcher for New Incoming Transfer Student vs Existing DB */}
          {!isEditing && type === 'masuk' && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31]">
              <button
                type="button"
                onClick={() => setMasukMode('new_student')}
                className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  masukMode === 'new_student'
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'text-[#4A6156] dark:text-[#9BB2A7]'
                }`}
              >
                <UserPlus size={14} /> Siswa Pindahan Baru
              </button>
              <button
                type="button"
                onClick={() => setMasukMode('existing_student')}
                className={`min-h-[42px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  masukMode === 'existing_student'
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'text-[#4A6156] dark:text-[#9BB2A7]'
                }`}
              >
                <Users size={14} /> Pilih dari Data Siswa
              </button>
            </div>
          )}

          {/* Mode A: New Transfer Student Profile Inputs */}
          {!isEditing && type === 'masuk' && masukMode === 'new_student' ? (
            <div className="p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#0D1612] flex flex-col gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399]">
                Identitas Siswa Pindahan Baru
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Nama Lengkap *</label>
                  <input
                    type="text"
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Nama sesuai ijazah / akta..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">NISN (10 Digit) *</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={formData.nisn}
                    onChange={(e) => setFormData({ ...formData, nisn: e.target.value.replace(/\D/g, '') })}
                    placeholder="0012345678"
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm font-mono outline-none focus:ring-2 focus:ring-[#059669]/30"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">NIK (Opsional)</label>
                  <input
                    type="text"
                    value={formData.nik}
                    onChange={(e) => setFormData({ ...formData, nik: e.target.value })}
                    placeholder="16 digit NIK..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm font-mono outline-none focus:ring-2 focus:ring-[#059669]/30"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">NIS Madrasah (Opsional)</label>
                  <input
                    type="text"
                    value={formData.nis}
                    onChange={(e) => setFormData({ ...formData, nis: e.target.value })}
                    placeholder="Kosongkan jika diisi kemudian"
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Jenis Kelamin</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm outline-none"
                  >
                    <option value="Laki-laki">Laki-laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Tempat Lahir</label>
                  <input
                    type="text"
                    value={formData.birthPlace}
                    onChange={(e) => setFormData({ ...formData, birthPlace: e.target.value })}
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={formData.birthDate}
                    onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Existing Student Picker */
            <div className="flex flex-col gap-2 relative">
              <label className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Siswa *</label>
              {!formData.studentId ? (
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Ketik minimal 2 huruf nama atau NISN..."
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
                  />
                  {students.length > 0 && studentSearch.length > 1 && (
                    <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl shadow-lg max-h-48 overflow-y-auto z-20 p-1">
                      {students.map((s: any) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, studentId: s.id, fromClass: s.className || '' });
                            setStudentSearch(s.fullName);
                          }}
                          className="w-full text-left p-2.5 hover:bg-gray-50 dark:hover:bg-[#1E352B] rounded-lg flex flex-col"
                        >
                          <span className="font-bold text-sm text-[#0F1F18] dark:text-[#EDF4F0]">{s.fullName}</span>
                          <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                            NISN: {s.nisn} | Kelas: {s.className || '-'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl border border-[#059669]/30 bg-emerald-50/50 dark:bg-emerald-950/20">
                  <div className="flex flex-col">
                    <span className="font-bold text-sm text-[#059669] dark:text-[#34D399]">{studentSearch}</span>
                    <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                      Kelas: {formData.fromClass || '-'}
                    </span>
                  </div>
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormData({ ...formData, studentId: '', fromClass: '' });
                        setStudentSearch('');
                      }}
                      className="text-xs font-semibold text-rose-500 hover:underline px-2.5 py-1.5 rounded-lg"
                    >
                      Ganti
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Common Date & Surat/EMIS Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Tanggal Efektif *</label>
              <input
                type="date"
                value={formData.effectiveDate}
                onChange={(e) => setFormData({ ...formData, effectiveDate: e.target.value })}
                className="w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
              />
            </div>

            {type === 'keluar' ? (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Nomor Surat Keluar (E-Office)</label>
                {selectedExitMeta?.requiresSuratPindah && !isEditing ? (
                  <div className="h-11 px-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/40 bg-emerald-50 dark:bg-emerald-950/30 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-semibold">
                    <FileCheck2 size={15} className="shrink-0" />
                    <span className="truncate">
                      Otomatis E-Office: {eofficePreview?.previewNomor || 'SKet / Kesiswaan'}
                    </span>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={formData.suratNumber}
                    onChange={(e) => setFormData({ ...formData, suratNumber: e.target.value })}
                    placeholder="Nomor surat / otomatis jika dikosongkan"
                    disabled={isEditing && Boolean(formData.eofficeSuratKeluarId)}
                    className="w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">No. Surat Pindah / Keputusan</label>
                <input
                  type="text"
                  placeholder="Opsional"
                  value={formData.suratNumber}
                  onChange={(e) => setFormData({ ...formData, suratNumber: e.target.value })}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                />
              </div>
            )}
          </div>

          {/* MASUK specific fields */}
          {type === 'masuk' && (
            <div className="flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Sekolah / Madrasah Asal *</label>
                  <input
                    type="text"
                    value={formData.fromSchool}
                    onChange={(e) => setFormData({ ...formData, fromSchool: e.target.value })}
                    placeholder="Nama sekolah/madrasah asal..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Kelas Asal</label>
                  <input
                    type="text"
                    value={formData.fromClass}
                    onChange={(e) => setFormData({ ...formData, fromClass: e.target.value })}
                    placeholder="Misal: X-B"
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">NPSN Sekolah Asal (Opsional)</label>
                  <input
                    type="text"
                    value={formData.destinationNpsn}
                    onChange={(e) => setFormData({ ...formData, destinationNpsn: e.target.value })}
                    placeholder="8 digit NPSN..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Kode Mutasi EMIS / Dapodik</label>
                  <input
                    type="text"
                    value={formData.emisMutationCode}
                    onChange={(e) => setFormData({ ...formData, emisMutationCode: e.target.value })}
                    placeholder="Kode dokumen EMIS (jika ada)..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
              </div>

              {/* Rombel Placement with Hard Quota Guard */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Filter Tingkat</label>
                  <select
                    value={tingkatFilter}
                    onChange={(e) => setTingkatFilter(e.target.value)}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  >
                    <option value="ALL">Semua Tingkat</option>
                    <option value="X">Kelas X (Fase E)</option>
                    <option value="XI">Kelas XI (Fase F)</option>
                    <option value="XII">Kelas XII (Fase F)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Penempatan Rombel Tujuan (Maks. 36) *</label>
                  <select
                    value={formData.toClassId || ''}
                    onChange={(e) => {
                      const cls = classOptions.find((c: any) => c.id === e.target.value);
                      setFormData({
                        ...formData,
                        toClassId: e.target.value,
                        toClass: cls ? cls.name : '',
                      });
                    }}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  >
                    <option value="">-- Pilih Rombel Tujuan --</option>
                    {filteredClassOptions.map((c: any) => {
                      const cap = c.kapasitas ?? 36;
                      const cur = c.activeStudentCount ?? c.studentCount ?? 0;
                      const isFull = cur >= cap;
                      return (
                        <option key={c.id} value={c.id} disabled={isFull}>
                          {c.name} ({cur}/{cap} siswa{isFull ? ' — KUOTA PENUH' : ''})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Optional Conversion Grades Accordion */}
              {!isEditing && (
                <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowGradesAccordion(!showGradesAccordion)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-[#F2F6F4] dark:bg-[#0A110E] text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0]"
                  >
                    <span className="flex items-center gap-2">
                      <BookOpen size={15} className="text-[#059669]" />
                      Rekam Nilai Konversi Sekolah Asal (Opsional — {conversionGrades.length} entri)
                    </span>
                    {showGradesAccordion ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {showGradesAccordion && (
                    <div className="p-3.5 space-y-2.5 bg-white dark:bg-[#121D18]">
                      <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                        Catat nilai rapor dari sekolah asal (semester sebelumnya) agar tersimpan otomatis di Buku Induk peserta didik.
                      </p>
                      {conversionGrades.map((row, idx) => (
                        <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            placeholder="Nama Mapel..."
                            value={row.subjectName}
                            onChange={(e) => {
                              const next = [...conversionGrades];
                              next[idx].subjectName = e.target.value;
                              setConversionGrades(next);
                            }}
                            className="col-span-6 h-9 px-2.5 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-xs outline-none"
                          />
                          <select
                            value={row.semester}
                            onChange={(e) => {
                              const semNum = Number(e.target.value);
                              const next = [...conversionGrades];
                              next[idx].semester = semNum;
                              next[idx].classLevel = semNum <= 2 ? 'X' : semNum <= 4 ? 'XI' : 'XII';
                              setConversionGrades(next);
                            }}
                            className="col-span-3 h-9 px-2 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-xs outline-none"
                          >
                            <option value={1}>Sem 1 (X)</option>
                            <option value={2}>Sem 2 (X)</option>
                            <option value={3}>Sem 3 (XI)</option>
                            <option value={4}>Sem 4 (XI)</option>
                            <option value={5}>Sem 5 (XII)</option>
                            <option value={6}>Sem 6 (XII)</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Nilai"
                            value={row.score}
                            onChange={(e) => {
                              const next = [...conversionGrades];
                              next[idx].score = e.target.value;
                              setConversionGrades(next);
                            }}
                            className="col-span-2 h-9 px-2 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-center outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setConversionGrades((prev) => prev.filter((_, i) => i !== idx))}
                            className="col-span-1 h-9 flex items-center justify-center text-rose-500 hover:bg-rose-50 rounded-lg"
                            aria-label="Hapus baris nilai"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={addGradeRow}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] hover:underline pt-1"
                      >
                        <Plus size={14} /> Tambah Baris Nilai Rapor
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* KELUAR specific fields */}
          {type === 'keluar' && (
            <div className="flex flex-col gap-3.5">
              {!isEditing && (
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                    Alasan Keluar Standar Dapodik / EMIS 4.0 *
                  </label>
                  <select
                    value={formData.reasonCode}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      const found = exitReasons.find((r: any) => r.code === nextCode);
                      setFormData({
                        ...formData,
                        reasonCode: nextCode,
                        keluarStatus: found?.studentStatus || 'Keluar',
                      });
                    }}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  >
                    {exitReasons.map((opt: any) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {selectedExitMeta?.description && (
                    <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7] mt-1">
                      {selectedExitMeta.description}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Sekolah / Madrasah Tujuan</label>
                  <input
                    type="text"
                    value={formData.toSchool}
                    onChange={(e) => setFormData({ ...formData, toSchool: e.target.value })}
                    placeholder="Nama sekolah tujuan (bila pindah)..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Kode Mutasi EMIS / NPSN Tujuan</label>
                  <input
                    type="text"
                    value={formData.emisMutationCode}
                    onChange={(e) => setFormData({ ...formData, emisMutationCode: e.target.value })}
                    placeholder="Kode dokumen EMIS 4.0 (opsional)..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Alamat Sekolah Tujuan (Opsional)</label>
                  <input
                    type="text"
                    value={formData.destinationAddress}
                    onChange={(e) => setFormData({ ...formData, destinationAddress: e.target.value })}
                    placeholder="Alamat lengkap sekolah tujuan untuk Surat Pindah..."
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* INTERNAL specific fields */}
          {type === 'internal' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Rombel Asal</label>
                  <input
                    type="text"
                    value={formData.fromClass || '-'}
                    disabled
                    className="mt-1 w-full h-11 px-3.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-gray-100 dark:bg-[#0A110E]/60 text-gray-500 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Rombel Tujuan (Maks. 36) *</label>
                  <select
                    value={formData.toClassId || ''}
                    onChange={(e) => {
                      const cls = classOptions.find((c: any) => c.id === e.target.value);
                      setConfirmDifferentLevel(false);
                      setFormData({
                        ...formData,
                        toClassId: e.target.value,
                        toClass: cls ? cls.name : '',
                      });
                    }}
                    className="mt-1 w-full h-11 px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none"
                  >
                    <option value="">-- Pilih Rombel Tujuan --</option>
                    {classOptions.map((c: any) => {
                      const cap = c.kapasitas ?? 36;
                      const cur = c.activeStudentCount ?? c.studentCount ?? 0;
                      const isFull = cur >= cap;
                      return (
                        <option key={c.id} value={c.id} disabled={isFull || c.name === formData.fromClass}>
                          {c.name} ({cur}/{cap} siswa{isFull ? ' — PENUH' : ''})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {isCrossLevelInternal && (
                <div className="p-3 rounded-xl border border-amber-200 dark:border-amber-800/40 bg-amber-50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                    <span>
                      Pindah rombel umumnya dilakukan dalam tingkat yang sama ({fromLevel}). Anda memilih rombel di tingkat <strong>{toLevel}</strong>.
                    </span>
                  </div>
                  <label className="flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmDifferentLevel}
                      onChange={(e) => setConfirmDifferentLevel(e.target.checked)}
                    />
                    Konfirmasi izinkan mutasi lintas tingkat
                  </label>
                </div>
              )}

              <div className="p-3 rounded-xl border border-blue-200 dark:border-blue-800/40 bg-blue-50/70 dark:bg-blue-950/20 text-xs text-blue-800 dark:text-blue-200">
                Nilai e-Rapor (TP &amp; formatif belum terkunci) serta rekap presensi sebelum tanggal efektif pindah otomatis terbawa dan tetap terjaga untuk wali kelas tujuan.
              </div>
            </div>
          )}

          {/* Reason textarea */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Keterangan / Alasan Mutasi</label>
            <textarea
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              rows={2}
              placeholder="Tuliskan detail alasan atau nomor berkas pendukung..."
              className="w-full p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] text-sm outline-none focus:ring-2 focus:ring-[#059669]/30"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-gray-100 dark:border-[#273B31] flex justify-end gap-3 bg-[#F8FAF9] dark:bg-[#0A110E]">
          <Button type="button" variant="outline" onClick={onClose} className="min-h-[44px]">
            Batal
          </Button>
          <Button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={
              mutation.isPending ||
              ((type !== 'masuk' || masukMode === 'existing_student') && !formData.studentId)
            }
            className="min-h-[44px] flex items-center gap-2 bg-[#059669] hover:bg-[#047857] text-white"
          >
            <Save size={16} />
            {mutation.isPending ? 'Menyimpan...' : 'Simpan Mutasi'}
          </Button>
        </div>
      </div>
    </div>
  );
};
