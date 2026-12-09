import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Users, Shuffle, UserPlus, ArrowLeftRight } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { getRoleBadgeClass } from '../../hooks/api/useUsers';

export const PenetapanMappingPage: React.FC = () => {
  const [refs, setRefs] = useState<any>(null);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [selectedGurus, setSelectedGurus] = useState<string[]>([]);
  const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
  const [nomorSk, setNomorSk] = useState('');
  const [manualForm, setManualForm] = useState({ guruEmployeeId: '', studentId: '', alasanPengalihan: '' });
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [refRes, assignRes] = await Promise.all([
        apiClient<any>('/guru-wali/admin/refs'),
        apiClient<any[]>('/guru-wali/penugasan?status=aktif'),
      ]);
      setRefs(refRes);
      setAssignments(assignRes || []);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat data pemetaan Guru Wali.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleGuru = (id: string) => {
    setSelectedGurus((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleClass = (id: string) => {
    setSelectedClasses((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAutoDistribute = async () => {
    if (selectedGurus.length === 0) return toast.error('Pilih minimal 1 guru calon Guru Wali.');
    try {
      const res = await apiClient<any>('/guru-wali/penugasan/auto-distribute', {
        method: 'POST',
        data: { guruEmployeeIds: selectedGurus, classIds: selectedClasses, nomorSk },
      });
      toast.success(res.message || 'Pembagian merata berhasil.');
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleManualAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualForm.guruEmployeeId || !manualForm.studentId) {
      return toast.error('Pilih guru dan murid.');
    }
    try {
      await apiClient('/guru-wali/penugasan', {
        method: 'POST',
        data: { ...manualForm, nomorSk },
      });
      toast.success('Murid berhasil dipetakan ke Guru Wali terpilih.');
      setManualForm({ guruEmployeeId: '', studentId: '', alasanPengalihan: '' });
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleFinishAssignment = async (id: string) => {
    try {
      await apiClient(`/guru-wali/penugasan/${id}/status`, {
        method: 'PUT',
        data: { status: 'selesai', alasanPengalihan: 'Diselesaikan oleh Admin/Wakamad' },
      });
      toast.success('Penugasan diselesaikan.');
      loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const teachers: any[] = refs?.teachers || [];
  const unassigned: any[] = refs?.unassignedStudents || [];
  const classesList: any[] = refs?.classes || [];

  return (
    <div className="space-y-4 text-xs">
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2">
        <h1 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
          <Users size={18} className="text-indigo-600" /> Penetapan &amp; Pemetaan Murid Guru Wali (Admin &amp; Wakamad)
        </h1>
        <p className="text-gray-500">
          Total siswa aktif: <strong>{refs?.totalActiveStudents ?? 0}</strong> • Belum punya Guru Wali aktif: <strong className="text-amber-700 dark:text-amber-400">{unassigned.length}</strong> • Penetapan otomatis menambahkan peran <code>guru_wali</code> pada guru/BK terpilih (Wakil Kepala &amp; Kepala Unit tetap dapat ditugaskan sebagai Guru Wali; guru lainnya maks. 3 tugas, JTM awal 0 dapat diatur di KBM).
        </p>
      </div>

      {/* Auto-Distribute Merata (Decision #4) */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-extrabold flex items-center gap-1.5">
            <Shuffle size={15} className="text-teal-600" /> Pembagian Merata Otomatis (Auto-Distribute)
          </h2>
          <input
            value={nomorSk}
            onChange={(e) => setNomorSk(e.target.value)}
            placeholder="Nomor SK Madrasah (Opsional)..."
            className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]"
          />
        </div>

        <div>
          <strong className="block mb-1.5">1. Centang Guru yang Akan Ditugaskan ({selectedGurus.length} dipilih):</strong>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
            {teachers.map((t) => {
              const disabled = t.canAssignGuruWali === false;
              const badgeRoles = Array.isArray(t.tugasMeta) ? t.tugasMeta : [];
              return (
                <label
                  key={t.id}
                  title={disabled ? t.ineligibleReason || 'Slot tugas tambahan penuh' : undefined}
                  className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                    disabled
                      ? 'opacity-60 cursor-not-allowed border-gray-200 dark:border-[#2a2a2a] bg-gray-50 dark:bg-[#151515]'
                      : selectedGurus.includes(t.id)
                      ? 'cursor-pointer border-teal-500 bg-teal-50/60 dark:bg-teal-950/20'
                      : 'cursor-pointer border-gray-200 dark:border-[#2a2a2a]'
                  }`}
                >
                  <span className="flex items-start gap-2 min-w-0">
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={selectedGurus.includes(t.id)}
                      onChange={() => !disabled && toggleGuru(t.id)}
                      className="mt-0.5 shrink-0"
                    />
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block truncate font-semibold">{t.name}</span>
                      <span className="flex flex-wrap gap-1">
                        {badgeRoles.map((b: any) => (
                          <span key={b.slug} className={`px-1.5 py-0.2 rounded text-[9px] font-semibold ${getRoleBadgeClass(b.color, b.slug)}`}>
                            {b.name}
                          </span>
                        ))}
                        {t.type === 'Guru BK' || t.type === 'BK' ? (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                            Guru BK
                          </span>
                        ) : null}
                        {disabled && (
                          <span className="text-[9px] text-red-600 dark:text-red-400 font-medium">
                            ({t.ineligibleReason || 'Tidak memenuhi syarat'})
                          </span>
                        )}
                      </span>
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-[10px] font-bold shrink-0">
                    {t.activeStudentCount} murid
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div>
          <strong className="block mb-1.5">2. Filter Kelas (Kosongkan = Semua Kelas Belum Terpetakan):</strong>
          <div className="flex flex-wrap gap-1.5">
            {classesList.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleClass(c.id)}
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  selectedClasses.includes(c.id) ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-gray-300'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleAutoDistribute}
          className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold inline-flex items-center gap-1.5"
        >
          <Shuffle size={14} /> Bagi Rata Otomatis Sekarang
        </button>
      </div>

      {/* Pemetaan Manual / Alih Dampingan */}
      <form onSubmit={handleManualAssign} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2.5">
        <h2 className="text-sm font-extrabold flex items-center gap-1.5">
          <UserPlus size={15} className="text-indigo-600" /> Pemetaan Manual / Alih Guru Wali Satuan
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select value={manualForm.guruEmployeeId} onChange={(e) => setManualForm({ ...manualForm, guruEmployeeId: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
            <option value="">-- Pilih Guru Wali --</option>
            {teachers.map((t) => {
              const roleTag = Array.isArray(t.tugasMeta) && t.tugasMeta.length > 0
                ? ` — ${t.tugasMeta.map((b: any) => b.name).join(', ')}`
                : '';
              const disabled = t.canAssignGuruWali === false;
              return (
                <option key={t.id} value={t.id} disabled={disabled}>
                  {t.name}{roleTag} ({t.activeStudentCount} murid){disabled ? ` [${t.ineligibleReason || 'Penuh'}]` : ''}
                </option>
              );
            })}
          </select>
          <select value={manualForm.studentId} onChange={(e) => setManualForm({ ...manualForm, studentId: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
            <option value="">-- Pilih Murid (Belum Terpetakan: {unassigned.length}) --</option>
            {unassigned.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.className || '-'})</option>)}
          </select>
          <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold">Simpan Pemetaan</button>
        </div>
      </form>

      {/* Tabel Mapping Aktif */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs overflow-x-auto">
        <h2 className="text-sm font-extrabold mb-3">Daftar Penugasan Aktif ({assignments.length})</h2>
        {loading ? (
          <p className="text-gray-400">Memuat...</p>
        ) : (
          <table className="w-full border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-[#252525] text-left text-gray-500">
                <th className="py-2 pr-3">Guru Wali</th>
                <th className="py-2 pr-3">Murid Dampingan</th>
                <th className="py-2 pr-3">Kelas</th>
                <th className="py-2 pr-3">No. SK / Mulai</th>
                <th className="py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((a) => (
                <tr key={a.id} className="border-b border-gray-100 dark:border-[#202020]">
                  <td className="py-2 pr-3 font-bold">{a.guruName}</td>
                  <td className="py-2 pr-3">{a.studentName} <span className="text-gray-400">({a.nisn})</span></td>
                  <td className="py-2 pr-3">{a.className || '-'}</td>
                  <td className="py-2 pr-3">{a.nomorSk || '-'} • {a.tanggalMulai}</td>
                  <td className="py-2">
                    <button type="button" onClick={() => handleFinishAssignment(a.id)} className="text-rose-600 hover:underline font-bold inline-flex items-center gap-1">
                      <ArrowLeftRight size={11} /> Akhiri
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
