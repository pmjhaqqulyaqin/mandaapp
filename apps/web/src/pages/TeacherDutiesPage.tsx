import React, { useState, useEffect } from 'react';
import { useTeacherDuties, useMasterDutyTypes, useCreateTeacherDuty, useUpdateTeacherDuty, useDeleteTeacherDuty, useCreateMasterDutyType, useDeleteMasterDutyType, TeacherDuty } from '../hooks/api/useTeacherDuties';
import { useAuth } from '../contexts/AuthContext';
import { useAcademicPeriod } from '../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../components/ArchiveModeBanner';
import { useSiteSettings } from '../hooks/api/useSettings';
import { apiClient } from '../lib/api';
import { Settings, Plus, X, Calendar, Edit2, Trash2 } from 'lucide-react';
import { useEmployees } from '../hooks/api/useEmployeeProfile';
import { ConfirmSheet } from '../components/mobile/ConfirmSheet';

export const TeacherDutiesPage: React.FC = () => {
  const { get: getSiteSetting } = useSiteSettings();
  const {
    viewingPeriod,
    systemActivePeriod,
    isYearFullyLocked,
    isYearSystemActive,
    resetToSystemActive,
  } = useAcademicPeriod();
  const settingYear = getSiteSetting('active_academic_year', '');
  const [activePeriodYear, setActivePeriodYear] = useState('');

  useEffect(() => {
    if (viewingPeriod?.tahunAjaran) {
      setActivePeriodYear(viewingPeriod.tahunAjaran);
      return;
    }
    apiClient<{ tahunAjaran?: string }>('/academic-periods/active')
      .then((res) => {
        if (res?.tahunAjaran) setActivePeriodYear(res.tahunAjaran);
      })
      .catch(() => {});
  }, [viewingPeriod?.tahunAjaran]);

  const academicYear = viewingPeriod?.tahunAjaran || activePeriodYear || systemActivePeriod?.tahunAjaran || settingYear || `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`;
  const { data: duties, isLoading } = useTeacherDuties({ academicYear });
  const { user } = useAuth();
  const isRoleAdmin = user?.role === 'admin' || user?.role === 'superadmin' || user?.role === 'kepsek';
  const isYearLocked = isYearFullyLocked(academicYear);
  const isYearArchive = !isYearSystemActive(academicYear);
  const isReadOnlyArchive = isYearLocked || isYearArchive;
  const isAdmin = isRoleAdmin && !isReadOnlyArchive;

  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="flex-1">
      <div className="max-w-6xl mx-auto space-y-4">
        {isReadOnlyArchive && (
          <ArchiveModeBanner
            isArchiveView={isYearArchive}
            isLocked={isYearLocked}
            tahunAjaran={academicYear}
            semesterLabel=""
            onResetToActive={resetToSystemActive}
          />
        )}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-text-primary dark:text-text-darkPrimary">Jadwal Tugas Guru</h1>
            <p className="text-xs sm:text-sm text-text-secondary dark:text-text-darkSecondary mt-0.5">Daftar jadwal tugas pembina upacara, piket, dan imtaq.</p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="min-h-[44px] text-sm font-bold text-white bg-primary hover:bg-primary/90 px-4 py-2 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 shadow-sm shrink-0"
            >
              <Settings size={16} />
              Atur Jadwal
            </button>
          )}
        </div>

        <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 sm:p-5 shadow-sm border border-[#DCE5E0] dark:border-[#273B31]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm sm:text-base font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-2 tabular-nums">
              Jadwal Tugas Guru (TA {academicYear})
            </h3>
          </div>
          
          {isLoading ? (
            <div className="animate-pulse space-y-3">
              {[1, 2, 3, 4, 5].map(i => (
                <div key={i} className="h-16 bg-[#EAF4EF] dark:bg-[#182921] rounded-2xl" />
              ))}
            </div>
          ) : !duties || duties.length === 0 ? (
            <div className="py-12 flex flex-col items-center justify-center text-text-secondary">
              <Calendar size={44} className="mb-3 opacity-30" />
              <p className="text-sm">Belum ada jadwal tugas tersimpan.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {duties
                .sort((a, b) => a.dutyDate.localeCompare(b.dutyDate))
                .map(duty => {
                  const d = new Date(duty.dutyDate);
                  return (
                    <div 
                      key={duty.id} 
                      className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/50 dark:bg-[#182921] hover:bg-[#EAF4EF]/60 dark:hover:bg-[#1D3127] transition-colors"
                    >
                      <div 
                        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
                        style={{ backgroundColor: `${duty.dutyTypeColor}20`, color: duty.dutyTypeColor }}
                      >
                        {duty.dutyTypeIcon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate">
                          {duty.teacherName}
                        </div>
                        <div className="text-xs font-semibold mt-0.5 flex items-center gap-1.5" style={{ color: duty.dutyTypeColor }}>
                          {duty.dutyTypeName}
                        </div>
                        {duty.notes && (
                          <div className="text-xs text-text-secondary dark:text-text-darkSecondary truncate mt-0.5" title={duty.notes}>
                            {duty.notes}
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-text-primary dark:text-text-darkPrimary tabular-nums">
                          {d.getDate()} {d.toLocaleString('id-ID', { month: 'short' })} {d.getFullYear()}
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>

        {isModalOpen && (
          <TeacherDutiesManagerModal 
            onClose={() => setIsModalOpen(false)} 
            academicYear={academicYear}
            duties={duties || []}
          />
        )}
      </div>
    </div>
  );
};

// ─── MODAL MANAGER ───
const TeacherDutiesManagerModal: React.FC<{ onClose: () => void, academicYear: string, duties: TeacherDuty[] }> = ({ onClose, academicYear, duties }) => {
  const { data: types } = useMasterDutyTypes();
  const { data: employees } = useEmployees();
  
  const createMutation = useCreateTeacherDuty();
  const updateMutation = useUpdateTeacherDuty();
  const deleteMutation = useDeleteTeacherDuty();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showTypesManager, setShowTypesManager] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  
  const defaultDate = new Date().toISOString().split('T')[0];
  const [formData, setFormData] = useState({
    dutyDate: defaultDate,
    teacherId: '',
    dutyTypeId: '',
    notes: '',
  });

  const resetForm = () => {
    setFormData({ dutyDate: defaultDate, teacherId: '', dutyTypeId: '', notes: '' });
    setEditingId(null);
  };

  const handleEdit = (duty: TeacherDuty) => {
    setEditingId(duty.id);
    setFormData({
      dutyDate: duty.dutyDate,
      teacherId: duty.teacherId,
      dutyTypeId: duty.dutyTypeId,
      notes: duty.notes || '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.teacherId || !formData.dutyTypeId) return;
    
    if (editingId) {
      await updateMutation.mutateAsync({ id: editingId, ...formData, academicYear });
    } else {
      await createMutation.mutateAsync({ ...formData, academicYear });
    }
    resetForm();
  };

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in">
      <div
        data-mp-modal="true"
        className="bg-white dark:bg-[#121D18] w-full max-w-4xl max-h-[92dvh] rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden border border-[#DCE5E0] dark:border-[#273B31]"
      >
        
        {/* Left Side: Form */}
        <div className="w-full md:w-1/3 bg-[#F2F6F4] dark:bg-[#182921] p-4 sm:p-5 border-b md:border-b-0 md:border-r border-[#DCE5E0] dark:border-[#273B31] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base sm:text-lg font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
              {editingId ? <Edit2 size={18} className="text-primary" /> : <Plus size={18} className="text-primary" />}
              {editingId ? 'Edit Jadwal' : 'Tambah Jadwal'}
            </h2>
            <button onClick={onClose} aria-label="Tutup" className="md:hidden w-11 h-11 rounded-xl flex items-center justify-center text-text-secondary hover:bg-white dark:hover:bg-[#121D18]">
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 flex-1">
            <div>
              <label className="block text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1">Tanggal Tugas *</label>
              <input 
                type="date" 
                required
                value={formData.dutyDate}
                onChange={e => setFormData(f => ({ ...f, dutyDate: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm focus:ring-2 focus:ring-primary/25 outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-text-secondary dark:text-text-darkSecondary">Jenis Tugas *</label>
                <button type="button" onClick={() => setShowTypesManager(true)} className="text-xs font-bold text-primary hover:underline flex items-center gap-1 min-h-[32px]">
                  <Settings size={12} /> Kelola Jenis
                </button>
              </div>
              <select 
                required
                value={formData.dutyTypeId}
                onChange={e => setFormData(f => ({ ...f, dutyTypeId: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm focus:ring-2 focus:ring-primary/25 outline-none"
              >
                <option value="">-- Pilih Tugas --</option>
                {types?.map(t => (
                  <option key={t.id} value={t.id}>{t.icon} {t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1">Pilih Guru *</label>
              <select 
                required
                value={formData.teacherId}
                onChange={e => setFormData(f => ({ ...f, teacherId: e.target.value }))}
                className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm focus:ring-2 focus:ring-primary/25 outline-none"
              >
                <option value="">-- Pilih Guru --</option>
                {employees?.filter(e => (e.type === 'Guru' || e.type === 'Guru BK' || e.type === 'BK') && e.status === 'active').map(e => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1">Keterangan (Opsional)</label>
              <textarea 
                value={formData.notes}
                onChange={e => setFormData(f => ({ ...f, notes: e.target.value }))}
                placeholder="Tambahkan catatan khusus..."
                className="w-full px-3 py-2 bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl text-base md:text-sm focus:ring-2 focus:ring-primary/25 min-h-[76px] outline-none"
              />
            </div>
            <div className="pt-1 flex gap-2">
              <button 
                type="submit" 
                disabled={createMutation.isPending || updateMutation.isPending}
                className="flex-1 min-h-[44px] bg-primary text-white font-bold py-2 rounded-xl text-sm hover:bg-primary/90 disabled:opacity-50"
              >
                {editingId ? 'Simpan' : 'Tambahkan'}
              </button>
              {editingId && (
                <button 
                  type="button" 
                  onClick={resetForm}
                  className="min-h-[44px] px-4 py-2 bg-gray-200 dark:bg-gray-800 text-text-primary dark:text-text-darkPrimary rounded-xl text-sm font-semibold"
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Side: List */}
        <div className="w-full md:w-2/3 flex flex-col p-4 sm:p-5 flex-1 min-h-[240px] max-h-[50dvh] md:max-h-none overflow-hidden">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base sm:text-lg font-bold text-text-primary dark:text-text-darkPrimary tabular-nums">Daftar Jadwal (TA {academicYear})</h2>
            <button onClick={onClose} aria-label="Tutup" className="hidden md:flex w-9 h-9 items-center justify-center rounded-xl hover:bg-[#EAF4EF] dark:hover:bg-[#182921] text-text-secondary">
              <X size={20} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto pr-1 space-y-2 pb-safe">
            {duties.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-text-secondary py-8">
                <Calendar size={44} className="mb-2 opacity-25" />
                <p className="text-sm">Belum ada jadwal tersimpan.</p>
              </div>
            ) : (
              duties.map(duty => {
                const d = new Date(duty.dutyDate);
                return (
                  <div key={duty.id} className="flex items-center gap-3 p-3 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921]">
                    <div className="w-12 h-12 rounded-xl flex flex-col items-center justify-center bg-[#EAF4EF] dark:bg-[#121D18] shrink-0 border border-[#DCE5E0] dark:border-[#273B31] tabular-nums">
                      <span className="text-[11px] font-bold uppercase text-text-secondary dark:text-text-darkSecondary">{d.toLocaleString('id-ID', { month: 'short' })}</span>
                      <span className="text-base font-extrabold leading-none mt-0.5">{d.getDate()}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5 mb-0.5">
                        <span className="text-sm font-bold text-text-primary dark:text-text-darkPrimary truncate">{duty.teacherName}</span>
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: `${duty.dutyTypeColor}20`, color: duty.dutyTypeColor }}>
                          {duty.dutyTypeIcon} {duty.dutyTypeName}
                        </span>
                      </div>
                      {duty.notes && <p className="text-xs text-text-secondary truncate">{duty.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => handleEdit(duty)} aria-label="Edit jadwal" className="w-10 h-10 flex items-center justify-center text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-xl transition-colors">
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => setDeleteTargetId(duty.id)}
                        aria-label="Hapus jadwal"
                        className="w-10 h-10 flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-colors"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <ConfirmSheet
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteMutation.mutate(deleteTargetId);
          setDeleteTargetId(null);
        }}
        title="Hapus Jadwal Tugas?"
        message="Yakin ingin menghapus jadwal tugas guru ini?"
        confirmLabel="Hapus"
      />
      
      {showTypesManager && <DutyTypesManagerModal onClose={() => setShowTypesManager(false)} />}
    </div>
  );
};

// ─── MASTER DUTY TYPES MANAGER ───
const DutyTypesManagerModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { data: types } = useMasterDutyTypes();
  const createType = useCreateMasterDutyType();
  const deleteType = useDeleteMasterDutyType();
  
  const [formData, setFormData] = useState({ name: '', color: '#059669', icon: '📋' });
  const [deleteTypeId, setDeleteTypeId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name) return;
    await createType.mutateAsync(formData);
    setFormData({ name: '', color: '#059669', icon: '📋' });
  };

  return (
    <div className="mp-mobile-overlay-sheet fixed inset-0 z-[10000] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-sm p-0 sm:p-4">
      <div data-mp-modal="true" className="bg-white dark:bg-[#121D18] w-full max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 border border-[#DCE5E0] dark:border-[#273B31] pb-safe">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-text-primary dark:text-text-darkPrimary">Kelola Jenis Tugas</h2>
          <button onClick={onClose} aria-label="Tutup" className="w-10 h-10 rounded-xl flex items-center justify-center text-text-secondary hover:bg-[#EAF4EF] dark:hover:bg-[#182921]">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mb-5 flex items-end gap-2">
          <div className="flex-1 min-w-[54px]">
            <label className="block text-xs font-bold text-text-secondary mb-1">Ikon</label>
            <input type="text" maxLength={2} value={formData.icon} onChange={e => setFormData(f => ({ ...f, icon: e.target.value }))} className="w-full min-h-[44px] px-2 border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] rounded-xl text-center text-base" />
          </div>
          <div className="flex-[3] min-w-0">
            <label className="block text-xs font-bold text-text-secondary mb-1">Nama Tugas</label>
            <input type="text" required value={formData.name} onChange={e => setFormData(f => ({ ...f, name: e.target.value }))} className="w-full min-h-[44px] px-3 border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#182921] rounded-xl text-base md:text-sm" placeholder="Misal: Upacara" />
          </div>
          <div className="flex-1 min-w-[48px]">
            <label className="block text-xs font-bold text-text-secondary mb-1">Warna</label>
            <input type="color" value={formData.color} onChange={e => setFormData(f => ({ ...f, color: e.target.value }))} className="w-full h-[44px] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl p-1 cursor-pointer bg-white dark:bg-[#182921]" />
          </div>
          <button type="submit" disabled={createType.isPending} className="min-h-[44px] min-w-[44px] px-3.5 bg-primary text-white rounded-xl text-base font-bold hover:bg-primary/90">
            +
          </button>
        </form>

        <div className="space-y-2 max-h-[40dvh] overflow-y-auto">
          {types?.map(t => (
            <div key={t.id} className="flex items-center justify-between p-2.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/50 dark:bg-[#182921]">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0" style={{ backgroundColor: `${t.color}20`, color: t.color }}>{t.icon}</span>
                <span className="text-sm font-semibold truncate">{t.name}</span>
              </div>
              <button
                onClick={() => setDeleteTypeId(t.id)}
                aria-label="Hapus jenis tugas"
                className="w-10 h-10 flex items-center justify-center text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl shrink-0"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>

        <ConfirmSheet
          isOpen={Boolean(deleteTypeId)}
          onClose={() => setDeleteTypeId(null)}
          onConfirm={() => {
            if (deleteTypeId) deleteType.mutate(deleteTypeId);
            setDeleteTypeId(null);
          }}
          title="Hapus Jenis Tugas?"
          message="Yakin ingin menghapus jenis tugas ini?"
          confirmLabel="Hapus"
        />
      </div>
    </div>
  );
};
