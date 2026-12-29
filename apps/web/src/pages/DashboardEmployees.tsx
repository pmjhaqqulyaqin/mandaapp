import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { useAuth } from '../contexts/AuthContext';
import {
  UserPlus, Upload, Download, Edit2, Trash2, FileSpreadsheet,
  Image, Eye, Link2, Unlink, Plus, Search, SlidersHorizontal, Lock, ArrowLeftRight
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { apiClient, API_BASE_URL } from '../lib/api';
import { DataTableToolbar } from '../components/DataTableToolbar';
import { ResponsiveDataView } from '../components/mobile/ResponsiveDataView';
import { ActionSheet } from '../components/mobile/ActionSheet';
import { ConfirmSheet } from '../components/mobile/ConfirmSheet';
import { MasterRoleModal } from '../components/modals/MasterRoleModal';
import { RoleItem, getRoleBadgeClass, useRoles } from '../hooks/api/useUsers';

export const DashboardEmployees = () => {
  const navigate = useNavigate();
  const { user, refreshSession } = useAuth();
  const { roles: masterRoles, fetchRoles } = useRoles();
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ show: false, percent: 0 });
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(10);
  const [isMasterRoleModalOpen, setIsMasterRoleModalOpen] = useState(false);

  // Action & Confirm Sheets
  const [actionEmp, setActionEmp] = useState<any>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    type: 'delete' | 'reset-link';
    id: string;
    name: string;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Add Employee State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    id: '',
    type: 'Guru',
    name: '',
    nip: '',
    rank: '',
    grade: '',
    position: '',
    gender: '',
    birthPlace: '',
    birthDate: '',
    task: '',
    tugasTambahan: [] as string[],
    homeroomClassNames: [] as string[],
  });

  useEffect(() => {
    fetchEmployees();
    fetchRoles();
  }, [user, fetchRoles]);

  useEffect(() => {
    const onRolesUpdated = () => {
      fetchRoles();
      fetchEmployees();
    };
    window.addEventListener('mandaapp:roles-updated', onRolesUpdated);
    return () => window.removeEventListener('mandaapp:roles-updated', onRolesUpdated);
  }, [fetchRoles]);

  const roleMetaMap = useMemo(() => {
    const m = new Map<string, RoleItem>();
    for (const r of masterRoles) {
      m.set(r.slug || r.value, r);
    }
    return m;
  }, [masterRoles]);

  const getRoleName = (slug: string) => roleMetaMap.get(slug)?.label || slug;
  const getRoleColor = (slug: string) => getRoleBadgeClass(roleMetaMap.get(slug)?.color, slug);
  const getExclusivityMode = (slug: string): 'strict' | 'guru_wali_only' | 'none' => {
    const meta = roleMetaMap.get(slug);
    if (meta?.exclusivityMode) return meta.exclusivityMode;
    if (slug === 'admin' || slug === 'kepala_madrasah') return 'strict';
    if (slug === 'wakil_kepala' || slug === 'kepala_unit') return 'guru_wali_only';
    return meta?.isExclusive ? 'strict' : 'none';
  };

  const getBaseRoleFromType = (empType: string) => {
    if (empType === 'Kepala Madrasah') return 'kepala_madrasah';
    if (empType === 'Tenaga Kependidikan') return 'pegawai_tu';
    if (empType === 'Guru BK' || empType === 'BK') return 'guru_bk';
    return 'guru';
  };

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const data = await apiClient<any[]>('/employees');
      setEmployees(data);
    } catch (error) {
      console.error('Failed to fetch employees', error);
      toast.error('Gagal memuat data pegawai');
    } finally {
      setLoading(false);
    }
  };

  const filteredEmployees = useMemo(() => {
    if (!searchQuery.trim()) return employees;
    const q = searchQuery.toLowerCase();
    return employees.filter(emp => emp.name?.toLowerCase().includes(q) || emp.nip?.toLowerCase().includes(q));
  }, [employees, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredEmployees.length / entriesPerPage));
  const paginatedEmployees = filteredEmployees.slice((page - 1) * entriesPerPage, page * entriesPerPage);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setUploadProgress({ show: true, percent: 10 });
    const uploadData = new FormData();
    uploadData.append('file', file);

    const progressInterval = setInterval(() => {
      setUploadProgress(prev => ({
        show: true,
        percent: prev.percent >= 90 ? 90 : prev.percent + 15
      }));
    }, 300);

    try {
      const res = await fetch(`${API_BASE_URL}/employees/upload`, {
        method: 'POST',
        body: uploadData
      });

      const responseData = await res.json();
      if (!res.ok) {
        throw new Error(responseData.error || responseData.message || 'Gagal import.');
      }

      clearInterval(progressInterval);
      setUploadProgress({ show: true, percent: 100 });

      setTimeout(() => {
        toast.success(responseData.message || 'Import pegawai berhasil!');
        setUploadProgress({ show: false, percent: 0 });
        fetchEmployees();
      }, 400);

    } catch (error: any) {
      clearInterval(progressInterval);
      setUploadProgress({ show: false, percent: 0 });
      console.error('Failed to import', error);
      toast.error('Gagal import: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const photoInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetId) return;

    setLoading(true);
    const uploadForm = new FormData();
    uploadForm.append('file', file);

    try {
      const res = await apiClient<any>('/system/upload/image', {
        method: 'POST',
        data: uploadForm
      });

      const photoUrl = res?.data?.url || res?.url;
      if (!photoUrl) throw new Error('Gagal mendapatkan URL foto');

      await apiClient(`/employees/${uploadTargetId}`, {
        method: 'PUT',
        data: { photoUrl }
      });

      toast.success('Foto profil pegawai berhasil diunggah!');
      fetchEmployees();
    } catch (error: any) {
      console.error('Photo upload error:', error);
      toast.error('Gagal mengunggah foto: ' + error.message);
    } finally {
      setLoading(false);
      setUploadTargetId(null);
      e.target.value = '';
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setFormData({
      id: '',
      type: 'Guru',
      name: '',
      nip: '',
      rank: '',
      grade: '',
      position: '',
      gender: '',
      birthPlace: '',
      birthDate: '',
      task: '',
      tugasTambahan: [],
      homeroomClassNames: [],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (emp: any) => {
    setIsEditing(true);
    setFormData({
      id: emp.id,
      type: emp.type || 'Guru',
      name: emp.name || '',
      nip: emp.nip || '',
      rank: emp.rank || '',
      grade: emp.grade || '',
      position: emp.position || '',
      gender: emp.gender || '',
      birthPlace: emp.birthPlace || '',
      birthDate: emp.birthDate ? new Date(emp.birthDate).toISOString().split('T')[0] : '',
      task: emp.task || '',
      tugasTambahan: Array.isArray(emp.tugasTambahan) ? emp.tugasTambahan : [],
      homeroomClassNames: Array.isArray(emp.homeroomClassNames) ? emp.homeroomClassNames : [],
    });
    setIsModalOpen(true);
  };

  const handleDelete = (id: string, name: string) => {
    setConfirmTarget({ type: 'delete', id, name });
  };

  const handleResetLink = (id: string, name: string) => {
    setConfirmTarget({ type: 'reset-link', id, name });
  };

  const executeConfirmAction = async () => {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    try {
      if (confirmTarget.type === 'delete') {
        await apiClient(`/employees/${confirmTarget.id}`, { method: 'DELETE' });
        toast.success(`Pegawai ${confirmTarget.name} dihapus`);
      } else {
        await apiClient(`/employees/${confirmTarget.id}/reset-link`, { method: 'POST' });
        toast.success(`Link pegawai ${confirmTarget.name} berhasil direset`);
      }
      setConfirmTarget(null);
      fetchEmployees();
    } catch (e: any) {
      toast.error((confirmTarget.type === 'delete' ? 'Gagal menghapus: ' : 'Gagal mereset link: ') + (e.message || 'Terjadi kesalahan'));
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { homeroomClassNames: _hc, ...payload } = formData;
      if (isEditing) {
        await apiClient(`/employees/${formData.id}`, { method: 'PUT', data: payload });
        toast.success('Pegawai berhasil diperbarui!');
      } else {
        await apiClient('/employees', { method: 'POST', data: payload });
        toast.success('Pegawai berhasil ditambahkan!');
      }
      setIsModalOpen(false);
      await fetchEmployees();
      await refreshSession();
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
    } catch (error: any) {
      toast.error('Gagal menyimpan pegawai: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    window.location.href = `${API_BASE_URL}/employees/template`;
  };

  const handleExportExcel = () => {
    const data = employees.map((emp, idx) => ({
      'No': idx + 1,
      'Jenis Pegawai': emp.type || '-',
      'Nama Lengkap': emp.name || '-',
      'NIP / NUPTK': emp.nip || '-',
      'Jenis Kelamin': emp.gender || '-',
      'Pangkat': emp.rank || '-',
      'Golongan': emp.grade || '-',
      'Nama Jabatan': emp.position || '-',
      'Tugas/Mapel': emp.task || '-',
      'Tugas Tambahan': Array.isArray(emp.tugasTambahan) && emp.tugasTambahan.length > 0
        ? emp.tugasTambahan.map((s: string) => getRoleName(s)).join(', ')
        : '-',
      'Tempat Lahir': emp.birthPlace || '-',
      'Tanggal Lahir': emp.birthDate ? new Date(emp.birthDate).toLocaleDateString('id-ID') : '-'
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Data Pegawai");
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    import('@/lib/mobileUtils').then(m => m.downloadOrShareBlob(blob, "Data_Pegawai.xlsx"));
  };

  const handleTypeChange = async (emp: any, newType: string) => {
    try {
      const updated = await apiClient<any>(`/employees/${emp.id}`, { method: 'PUT', data: { type: newType } });
      setEmployees(prev => prev.map(em => em.id === emp.id ? { ...em, ...updated, type: newType } : em));
      await refreshSession();
      window.dispatchEvent(new CustomEvent('mandaapp:roles-updated'));
      toast.success('Jenis pegawai diperbarui');
    } catch (err: any) {
      toast.error('Gagal mengubah jenis pegawai: ' + err.message);
    }
  };

  return (
    <div className="space-y-4 md:space-y-5 pb-20 md:pb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F1F18] dark:text-[#EDF4F0] tracking-tight">
            Data Pegawai
          </h1>
          <p className="text-sm text-[#4A6156] dark:text-[#9BB2A7] mt-1">
            Kelola data Guru, Guru BK, Kepala Madrasah, dan Tenaga Kependidikan sekolah.
          </p>
          {employees.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/30 tabular-nums">
                <Link2 size={12} />
                {employees.filter(e => e.userId).length} Terhubung
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F2F6F4] dark:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31] tabular-nums">
                <Unlink size={12} />
                {employees.filter(e => !e.userId).length} Belum Terhubung
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="file"
            accept=".xlsx, .xls, .csv"
            id="excel-upload"
            style={{ display: 'none' }}
            onChange={handleFileUpload}
          />
          <input
            type="file"
            accept="image/*"
            ref={photoInputRef}
            style={{ display: 'none' }}
            onChange={handlePhotoUpload}
          />
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5"
            onClick={downloadTemplate}
          >
            <Download size={15} /> Template
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5"
            onClick={handleExportExcel}
            title="Export ke format Excel"
          >
            <FileSpreadsheet size={15} className="text-[#059669]" /> Export Excel
          </Button>
          <Button
            variant="tonal"
            size="sm"
            className="flex items-center gap-1.5"
            onClick={() => document.getElementById('excel-upload')?.click()}
            disabled={loading}
          >
            <Upload size={15} /> Import Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="flex items-center gap-1.5"
            onClick={() => setIsMasterRoleModalOpen(true)}
            title="Tambah, Edit, Hapus jenis tugas tambahan / role"
          >
            <SlidersHorizontal size={15} className="text-[#059669]" /> Jenis Tugas Tambahan
          </Button>
          <Button
            size="sm"
            className="hidden md:inline-flex items-center gap-1.5"
            onClick={openAddModal}
          >
            <UserPlus size={15} /> Tambah Pegawai
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-3.5 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4A6156] dark:text-[#9BB2A7]" />
            <Input
              placeholder="Cari NIP atau Nama..."
              className="pl-9"
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setSearchQuery(e.target.value); setPage(1); }}
            />
          </div>
          <div className="text-xs font-medium text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">
            {filteredEmployees.length} pegawai ditemukan
          </div>
        </div>
        <DataTableToolbar
          data={filteredEmployees}
          columns={[
            { header: 'Nama Lengkap', key: 'name', transform: (v) => v || '-' },
            { header: 'NIP / NUPTK', key: 'nip', transform: (v) => v || '-' },
            { header: 'Jenis Pegawai', key: 'type', transform: (v) => v || '-' },
            { header: 'Jenis Kelamin', key: 'gender', transform: (v) => v || '-' },
            { header: 'Jabatan', key: 'position', transform: (v) => v || '-' },
            { header: 'Tugas/Mapel', key: 'task', transform: (v) => v || '-' },
            {
              header: 'Tugas Tambahan',
              key: 'tugasTambahan',
              transform: (v) => Array.isArray(v) && v.length > 0 ? v.map((s: string) => getRoleName(s)).join(', ') : '-',
            },
          ]}
          fileName="Data_Pegawai"
          title="Data Pegawai"
          entriesPerPage={entriesPerPage}
          onEntriesPerPageChange={(n) => { setEntriesPerPage(n); setPage(1); }}
          totalEntries={filteredEmployees.length}
        />
      </div>

      {/* Responsive Data View */}
      <ResponsiveDataView
        data={paginatedEmployees}
        keyExtractor={(emp) => emp.id}
        loading={loading}
        onOpenActions={(emp) => setActionEmp(emp)}
        page={page}
        totalPages={totalPages}
        totalItems={filteredEmployees.length}
        itemsPerPage={entriesPerPage}
        onPageChange={(nextPage) => setPage(nextPage)}
        itemLabel="pegawai"
        emptyState={
          <div className="py-6 text-center space-y-2">
            <p className="text-sm font-medium text-[#4A6156] dark:text-[#9BB2A7]">
              {searchQuery ? 'Tidak ada pegawai yang sesuai pencarian.' : 'Belum ada data pegawai.'}
            </p>
            {searchQuery && (
              <Button variant="tonal" size="sm" onClick={() => setSearchQuery('')}>
                Reset Pencarian
              </Button>
            )}
          </div>
        }
        columns={[
          {
            header: 'No',
            align: 'center',
            className: 'w-12 text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
            render: (_emp, idx) => (page - 1) * entriesPerPage + idx + 1,
          },
          {
            header: 'Nama / Jabatan',
            render: (emp) => (
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">{emp.name}</span>
                  {emp.userId ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40"
                      title="Data pegawai sudah terhubung dengan akun pengguna"
                    >
                      <Link2 size={11} /> Linked
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[#F2F6F4] dark:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31]"
                      title="Belum terhubung dengan akun pengguna"
                    >
                      <Unlink size={11} /> Belum
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#4A6156] dark:text-[#9BB2A7] mt-0.5">{emp.position || '-'}</div>
              </div>
            ),
          },
          {
            header: 'NIP',
            className: 'font-mono text-xs text-[#4A6156] dark:text-[#9BB2A7] tabular-nums',
            render: (emp) => emp.nip || '-',
          },
          {
            header: 'Jenis Pegawai',
            render: (emp) => (
              <select
                value={emp.type || 'Guru'}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => handleTypeChange(emp, e.target.value)}
                className={`px-2.5 py-1.5 min-h-[34px] text-xs font-semibold rounded-full border-0 cursor-pointer outline-none focus:ring-2 focus:ring-[#059669]/30 ${
                  emp.type === 'Guru' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                  emp.type === 'Guru BK' || emp.type === 'BK' ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' :
                  emp.type === 'Kepala Madrasah' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' :
                  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                }`}
              >
                <option value="Guru">Guru</option>
                <option value="Guru BK">Guru BK</option>
                <option value="Tenaga Kependidikan">Tenaga Kependidikan</option>
                <option value="Kepala Madrasah">Kepala Madrasah</option>
              </select>
            ),
          },
          {
            header: 'Tugas/Mapel',
            className: 'text-xs text-[#0F1F18] dark:text-[#EDF4F0]',
            render: (emp) => emp.task || '-',
          },
          {
            header: 'Tugas Tambahan',
            render: (emp) => {
              const tugasList: string[] = Array.isArray(emp.tugasTambahan) ? emp.tugasTambahan : [];
              const classNames: string[] = Array.isArray(emp.homeroomClassNames) ? emp.homeroomClassNames : [];
              if (tugasList.length === 0) {
                return (
                  <span className="text-xs text-[#4A6156] dark:text-[#9BB2A7]">
                    - <span className="opacity-70">({getRoleName(getBaseRoleFromType(emp.type))})</span>
                  </span>
                );
              }
              return (
                <div className="flex flex-wrap gap-1 max-w-[230px]">
                  {tugasList.map((slug) => (
                    <span
                      key={slug}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${getRoleColor(slug)}`}
                      title={slug === 'wali_kelas' ? 'Otomatis sinkron dari Kelas & Rombel' : undefined}
                    >
                      {slug === 'wali_kelas' && <Lock size={10} />}
                      {getRoleName(slug)}
                      {slug === 'wali_kelas' && classNames.length > 0 ? ` (${classNames.join(', ')})` : ''}
                    </span>
                  ))}
                </div>
              );
            },
          },
          {
            header: 'Aksi',
            align: 'center',
            render: (emp) => (
              <div className="flex justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => openEditModal(emp)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 text-blue-600 dark:text-blue-400 transition-colors"
                  title="Edit Pegawai"
                  aria-label="Edit Pegawai"
                >
                  <Edit2 size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => { setUploadTargetId(emp.id); photoInputRef.current?.click(); }}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-[#F2F6F4] dark:hover:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7] transition-colors"
                  title="Upload Foto Profil"
                  aria-label="Upload Foto Profil"
                >
                  <Image size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => { if (emp.photoUrl) window.open(emp.photoUrl, '_blank'); }}
                  className={`h-9 w-9 inline-flex items-center justify-center rounded-lg transition-colors ${
                    emp.photoUrl
                      ? 'hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-[#059669] cursor-pointer'
                      : 'text-gray-300 dark:text-gray-600 cursor-not-allowed'
                  }`}
                  title={emp.photoUrl ? 'Lihat Foto' : 'Foto Belum Ada'}
                  aria-label={emp.photoUrl ? 'Lihat Foto' : 'Foto Belum Ada'}
                  disabled={!emp.photoUrl}
                >
                  <Eye size={16} />
                </button>
                {emp.userId && (
                  <button
                    type="button"
                    onClick={() => handleResetLink(emp.id, emp.name)}
                    className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600 dark:text-amber-400 transition-colors"
                    title="Reset Link Pegawai (lepas koneksi akun)"
                    aria-label="Reset Link Pegawai"
                  >
                    <Unlink size={16} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate(`/dashboard/mutasi/pegawai?employeeId=${emp.id}`)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/30 text-amber-600 dark:text-amber-400 transition-colors"
                  title="Catat Mutasi GTK (Keluar/Pensiun/Jabatan)"
                  aria-label="Catat Mutasi Pegawai"
                >
                  <ArrowLeftRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(emp.id, emp.name)}
                  className="h-9 w-9 inline-flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 transition-colors"
                  title="Hapus Pegawai"
                  aria-label="Hapus Pegawai"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ),
          },
        ]}
        renderMobileCard={(emp) => (
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0] truncate">
                  {emp.name}
                </p>
                <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] truncate">
                  {emp.position || '-'} {emp.task ? `• ${emp.task}` : ''}
                </p>
                <p className="text-xs font-mono text-[#4A6156] dark:text-[#9BB2A7] tabular-nums mt-0.5">
                  NIP: {emp.nip || '-'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                  emp.type === 'Guru' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                  emp.type === 'Guru BK' || emp.type === 'BK' ? 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400' :
                  emp.type === 'Kepala Madrasah' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' :
                  'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
                }`}
              >
                {emp.type || 'Guru'}
              </span>
              {Array.isArray(emp.tugasTambahan) && emp.tugasTambahan.map((slug: string) => (
                <span key={slug} className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-full ${getRoleColor(slug)}`}>
                  {slug === 'wali_kelas' && <Lock size={10} />}
                  {getRoleName(slug)}
                </span>
              ))}
              {emp.userId ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40">
                  <Link2 size={11} /> Linked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F2F6F4] dark:bg-[#182921] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31]">
                  <Unlink size={11} /> Belum Terhubung
                </span>
              )}
            </div>
          </div>
        )}
      />

      {/* Contextual Mobile FAB (+ Pegawai) */}
      <button
        type="button"
        onClick={openAddModal}
        className="md:hidden fixed right-4 bottom-[86px] z-30 h-14 px-4 rounded-2xl bg-[#059669] hover:bg-[#047857] text-white shadow-lg shadow-emerald-900/25 flex items-center gap-2 font-semibold text-sm active:scale-95 transition-transform print:hidden"
        aria-label="Tambah Pegawai"
      >
        <Plus size={18} /> Pegawai
      </button>

      {/* Row / Card Action Sheet */}
      <ActionSheet
        isOpen={!!actionEmp}
        onClose={() => setActionEmp(null)}
        title={actionEmp?.name || 'Aksi Pegawai'}
        subtitle={actionEmp ? `${actionEmp.type || 'Guru'} • NIP ${actionEmp.nip || '-'}` : undefined}
        items={
          actionEmp
            ? [
                {
                  id: 'edit',
                  label: 'Edit Data Pegawai',
                  description: 'Perbarui profil, jabatan, atau NIP',
                  icon: <Edit2 size={18} />,
                  variant: 'primary',
                  onClick: () => openEditModal(actionEmp),
                },
                {
                  id: 'upload-photo',
                  label: 'Upload Foto Profil',
                  description: 'Pilih gambar foto pegawai',
                  icon: <Image size={18} />,
                  onClick: () => {
                    setUploadTargetId(actionEmp.id);
                    photoInputRef.current?.click();
                  },
                },
                {
                  id: 'view-photo',
                  label: 'Lihat Foto Profil',
                  description: actionEmp.photoUrl ? 'Buka foto di tab baru' : 'Foto belum tersedia',
                  icon: <Eye size={18} />,
                  disabled: !actionEmp.photoUrl,
                  onClick: () => {
                    if (actionEmp.photoUrl) window.open(actionEmp.photoUrl, '_blank');
                  },
                },
                ...(actionEmp.userId
                  ? [
                      {
                        id: 'reset-link',
                        label: 'Reset Link Akun',
                        description: 'Lepaskan koneksi data dari akun pengguna',
                        icon: <Unlink size={18} />,
                        onClick: () => handleResetLink(actionEmp.id, actionEmp.name),
                      },
                    ]
                  : []),
                {
                  id: 'mutasi-gtk',
                  label: 'Catat Mutasi Pegawai (GTK)',
                  description: 'Mutasi keluar, pensiun, atau mutasi jabatan',
                  icon: <ArrowLeftRight size={18} />,
                  onClick: () => navigate(`/dashboard/mutasi/pegawai?employeeId=${actionEmp.id}`),
                },
                {
                  id: 'delete',
                  label: 'Hapus / Arsipkan Pegawai',
                  description: 'Hapus entri baru atau nonaktifkan pegawai berhistori',
                  icon: <Trash2 size={18} />,
                  variant: 'danger',
                  onClick: () => handleDelete(actionEmp.id, actionEmp.name),
                },
              ]
            : []
        }
      />

      {/* Confirm Delete / Reset Link Sheet */}
      <ConfirmSheet
        isOpen={!!confirmTarget}
        onClose={() => !confirmBusy && setConfirmTarget(null)}
        onConfirm={executeConfirmAction}
        title={confirmTarget?.type === 'delete' ? 'Hapus Data Pegawai?' : 'Reset Link Pegawai?'}
        message={
          confirmTarget?.type === 'delete'
            ? `Data pegawai "${confirmTarget.name}" akan dihapus permanen. Lanjutkan?`
            : `Reset link pegawai "${confirmTarget?.name || ''}"? Koneksi ke akun pengguna akan dilepas; pegawai dapat menautkan ulang lewat NIP.`
        }
        confirmLabel={confirmTarget?.type === 'delete' ? 'Ya, Hapus Pegawai' : 'Ya, Reset Link'}
        cancelLabel="Batal"
        variant={confirmTarget?.type === 'delete' ? 'danger' : 'warning'}
        isLoading={confirmBusy}
      />

      {uploadProgress.show && (
        <div className="mp-mobile-overlay-center fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#121D18] p-6 rounded-2xl shadow-xl border border-[#DCE5E0] dark:border-[#273B31] w-full max-w-sm text-center">
            <h3 className="text-lg font-bold mb-4 text-[#0F1F18] dark:text-[#EDF4F0]">Mengimpor Data Excel...</h3>
            <div className="w-full bg-[#F2F6F4] dark:bg-[#182921] rounded-full h-4 mb-2 overflow-hidden">
              <div
                className="bg-[#059669] h-4 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress.percent}%` }}
              ></div>
            </div>
            <p className="text-sm font-medium text-[#4A6156] dark:text-[#9BB2A7] tabular-nums">{uploadProgress.percent}% Selesai</p>
          </div>
        </div>
      )}

      <MasterRoleModal
        isOpen={isMasterRoleModalOpen}
        onClose={() => setIsMasterRoleModalOpen(false)}
        onRolesChanged={() => {
          fetchRoles();
          fetchEmployees();
          refreshSession();
        }}
      />

      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={isEditing ? "Edit Data Pegawai" : "Tambah Pegawai Baru"}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Jenis Pegawai*</label>
              <select
                className="w-full flex min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 py-2 text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                value={formData.type}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setFormData((prev) => ({
                    ...prev,
                    type: nextType,
                    tugasTambahan:
                      nextType === 'Kepala Madrasah'
                        ? []
                        : nextType === 'Tenaga Kependidikan'
                        ? prev.tugasTambahan.filter((s) => s !== getBaseRoleFromType(nextType) && s !== 'guru_wali' && s !== 'wali_kelas')
                        : prev.tugasTambahan.filter((s) => s !== getBaseRoleFromType(nextType)),
                  }));
                }}
              >
                <option value="Guru">Guru</option>
                <option value="Guru BK">Guru BK</option>
                <option value="Tenaga Kependidikan">Tenaga Kependidikan</option>
                <option value="Kepala Madrasah">Kepala Madrasah</option>
              </select>
            </div>
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Nama Lengkap*</label>
              <Input required placeholder="Budi Santoso, M.Pd" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">NIP / NUPTK*</label>
              <Input required placeholder="1980..." value={formData.nip} onChange={e => setFormData({...formData, nip: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Jenis Kelamin</label>
              <select
                className="w-full flex min-h-[44px] sm:min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 py-2 text-base md:text-sm text-[#0F1F18] dark:text-[#EDF4F0] focus:border-[#059669] focus:outline-none focus:ring-2 focus:ring-[#059669]/20"
                value={formData.gender}
                onChange={e => setFormData({...formData, gender: e.target.value})}
              >
                <option value="">-- Pilih --</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Pangkat</label>
              <Input placeholder="Penata Muda" value={formData.rank} onChange={e => setFormData({...formData, rank: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Golongan</label>
              <Input placeholder="III/a" value={formData.grade} onChange={e => setFormData({...formData, grade: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Nama Jabatan</label>
              <Input placeholder="Guru Kelas" value={formData.position} onChange={e => setFormData({...formData, position: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Tugas/Mapel</label>
              <Input placeholder="Guru Matematika" value={formData.task} onChange={e => setFormData({...formData, task: e.target.value})} />
            </div>

            {/* Tugas Tambahan Section (0..3 reguler; Wakamad/Kepala Unit hanya boleh rangkap Guru Wali; Kamad mutlak 1 role) */}
            {(() => {
              const baseSlug = getBaseRoleFromType(formData.type);
              const isGuruOrBk = formData.type === 'Guru' || formData.type === 'Guru BK' || formData.type === 'BK';
              const hasHomeroom = formData.homeroomClassNames.length > 0 || formData.tugasTambahan.includes('wali_kelas');
              const manualTugas = formData.tugasTambahan.filter((s) => s !== 'wali_kelas');
              const hasStrictExclusive = manualTugas.some((s) => getExclusivityMode(s) === 'strict');
              const gwOnlyRole = manualTugas.find((s) => getExclusivityMode(s) === 'guru_wali_only') || null;
              const totalSlots = (hasHomeroom ? 1 : 0) + manualTugas.length;
              const maxAllowedSlots = gwOnlyRole ? 2 : 3;
              const isKamad = formData.type === 'Kepala Madrasah';

              const assignableRoles = masterRoles.filter((r) => {
                const slug = r.slug || r.value;
                if (!r.isAssignableAsTugasTambahan) return false;
                if (slug === 'admin' || slug === 'orang_tua' || slug === 'wali_kelas' || slug === baseSlug) return false;
                if (slug === 'guru_wali' && !isGuruOrBk) return false;
                return true;
              });

              const canAddSlot =
                !isKamad &&
                !hasStrictExclusive &&
                (gwOnlyRole
                  ? isGuruOrBk && !hasHomeroom && !manualTugas.includes('guru_wali') && totalSlots < 2
                  : totalSlots < 3);

              const updateManualAt = (idx: number, nextSlug: string) => {
                if (nextSlug === 'guru_wali' && !isGuruOrBk) {
                  toast.error('Tugas tambahan Guru Wali hanya berlaku untuk pegawai berjenis Guru atau Guru BK.');
                  return;
                }
                const nextMode = getExclusivityMode(nextSlug);
                if (nextMode === 'strict') {
                  if (hasHomeroom) {
                    toast.error('Pegawai aktif sebagai Wali Kelas di Kelas & Rombel. Lepas Wali Kelas terlebih dahulu untuk memilih peran eksklusif.');
                    return;
                  }
                  if (manualTugas.length > 1) {
                    toast.info(`${getRoleName(nextSlug)} bersifat eksklusif dan tidak dapat dirangkap dengan tugas tambahan lainnya.`);
                  }
                  setFormData((prev) => ({ ...prev, tugasTambahan: [nextSlug] }));
                  return;
                }

                if (nextMode === 'guru_wali_only') {
                  if (hasHomeroom) {
                    toast.error('Pegawai aktif sebagai Wali Kelas di Kelas & Rombel. Lepas Wali Kelas terlebih dahulu untuk memilih jabatan ini.');
                    return;
                  }
                  const hadGwElsewhere = manualTugas.some((m, i) => i !== idx && m === 'guru_wali');
                  const hadIncompatible = manualTugas.some((m, i) => i !== idx && m !== 'guru_wali');
                  if (hadIncompatible) {
                    toast.info(`${getRoleName(nextSlug)} hanya dapat dirangkap dengan Guru Wali. Tugas tambahan lainnya dilepas.`);
                  }
                  setFormData((prev) => ({
                    ...prev,
                    tugasTambahan: hadGwElsewhere ? [nextSlug, 'guru_wali'] : [nextSlug],
                  }));
                  return;
                }

                const otherGwOnly = manualTugas.find((m, i) => i !== idx && getExclusivityMode(m) === 'guru_wali_only');
                if (otherGwOnly && nextSlug !== 'guru_wali') {
                  toast.error(`${getRoleName(otherGwOnly)} hanya dapat dirangkap dengan Guru Wali.`);
                  return;
                }

                const nextManual = [...manualTugas];
                nextManual[idx] = nextSlug;
                const dedup = Array.from(new Set(nextManual));
                const leadGwOnly = dedup.find((s) => getExclusivityMode(s) === 'guru_wali_only');
                if (leadGwOnly) {
                  setFormData((prev) => ({
                    ...prev,
                    tugasTambahan: dedup.includes('guru_wali') ? [leadGwOnly, 'guru_wali'] : [leadGwOnly],
                  }));
                  return;
                }

                setFormData((prev) => ({
                  ...prev,
                  tugasTambahan: hasHomeroom ? ['wali_kelas', ...dedup] : dedup,
                }));
              };

              const removeManualAt = (idx: number) => {
                const nextManual = manualTugas.filter((_, i) => i !== idx);
                setFormData((prev) => ({
                  ...prev,
                  tugasTambahan: hasHomeroom ? ['wali_kelas', ...nextManual] : nextManual,
                }));
              };

              const addManualSlot = () => {
                if (!canAddSlot) return;
                if (gwOnlyRole) {
                  setFormData((prev) => ({
                    ...prev,
                    tugasTambahan: [gwOnlyRole, 'guru_wali'],
                  }));
                  return;
                }
                const candidate = assignableRoles.find((r) => {
                  const slug = r.slug || r.value;
                  const mode = getExclusivityMode(slug);
                  if (manualTugas.includes(slug)) return false;
                  if (mode === 'strict' && (hasHomeroom || manualTugas.length > 0)) return false;
                  if (mode === 'guru_wali_only' && (hasHomeroom || manualTugas.some((m) => m !== 'guru_wali'))) return false;
                  return true;
                });
                if (!candidate) {
                  toast.error('Tidak ada opsi tugas tambahan tersisa yang dapat ditambahkan.');
                  return;
                }
                const slug = candidate.slug || candidate.value;
                if (getExclusivityMode(slug) === 'guru_wali_only' && manualTugas.includes('guru_wali')) {
                  setFormData((prev) => ({
                    ...prev,
                    tugasTambahan: [slug, 'guru_wali'],
                  }));
                  return;
                }
                setFormData((prev) => ({
                  ...prev,
                  tugasTambahan: [...prev.tugasTambahan, slug],
                }));
              };

              return (
                <div className="sm:col-span-2 p-3.5 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <label className="text-sm font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">
                        Tugas Tambahan
                      </label>
                      <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                        {gwOnlyRole
                          ? `${getRoleName(gwOnlyRole)} hanya dapat dirangkap dengan Guru Wali (maks. 2). Tanpa tugas tambahan memakai role dasar.`
                          : 'Maks. 3 tugas tambahan (Wakil Kepala & Kepala Unit hanya dapat dirangkap dengan Guru Wali; Guru tanpa tugas memakai role Guru).'}
                      </p>
                    </div>
                    {!isKamad && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!canAddSlot}
                        onClick={addManualSlot}
                        className="shrink-0 flex items-center gap-1 text-xs"
                        title={
                          gwOnlyRole && !isGuruOrBk
                            ? 'Guru Wali khusus pegawai jenis Guru / Guru BK'
                            : gwOnlyRole && !manualTugas.includes('guru_wali')
                            ? 'Tambahkan Guru Wali sebagai satu-satunya tugas rangkap'
                            : undefined
                        }
                      >
                        <Plus size={13} /> {gwOnlyRole && !manualTugas.includes('guru_wali') && canAddSlot ? 'Tambah Guru Wali' : `Tambah (${totalSlots}/${maxAllowedSlots})`}
                      </Button>
                    )}
                  </div>

                  {isKamad ? (
                    <p className="text-xs text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/20 px-3 py-2 rounded-lg border border-purple-200 dark:border-purple-800/40">
                      Kepala Madrasah bersifat mutlak 1 role dan tidak dapat dirangkap tugas tambahan lainnya.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {hasHomeroom && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800/40 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-800 dark:text-cyan-300">
                            <Lock size={13} />
                            {getRoleName('wali_kelas')}
                            {formData.homeroomClassNames.length > 0 ? ` (${formData.homeroomClassNames.join(', ')})` : ''}
                          </span>
                          <span className="text-[11px] text-cyan-700 dark:text-cyan-400">
                            Otomatis dari Kelas &amp; Rombel
                          </span>
                        </div>
                      )}

                      {manualTugas.map((slug, idx) => (
                        <div key={`${slug}-${idx}`} className="flex items-center gap-2">
                          <select
                            value={slug}
                            onChange={(e) => updateManualAt(idx, e.target.value)}
                            className="flex-1 min-h-[40px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#0A110E] px-3 py-1.5 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
                          >
                            {assignableRoles.map((r) => {
                              const optSlug = r.slug || r.value;
                              const optMode = getExclusivityMode(optSlug);
                              const alreadyOther = manualTugas.some((m, i) => i !== idx && m === optSlug);
                              const hasOtherTasks = manualTugas.some((m, i) => i !== idx);
                              const hasOtherNonGw = manualTugas.some((m, i) => i !== idx && m !== 'guru_wali');
                              const otherGwOnly = manualTugas.find((m, i) => i !== idx && getExclusivityMode(m) === 'guru_wali_only');
                              const disabledExcl =
                                (optMode === 'strict' && (hasHomeroom || hasOtherTasks)) ||
                                (optMode === 'guru_wali_only' && (hasHomeroom || hasOtherNonGw)) ||
                                (Boolean(otherGwOnly) && optSlug !== 'guru_wali');
                              const suffix =
                                optMode === 'strict'
                                  ? ' (Eksklusif)'
                                  : optMode === 'guru_wali_only'
                                  ? ' (Rangkap: Guru Wali Saja)'
                                  : '';
                              return (
                                <option key={optSlug} value={optSlug} disabled={alreadyOther || disabledExcl}>
                                  {r.label}{suffix}
                                </option>
                              );
                            })}
                          </select>
                          <button
                            type="button"
                            onClick={() => removeManualAt(idx)}
                            className="h-10 w-10 inline-flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900/40 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 shrink-0"
                            title="Hapus tugas tambahan"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ))}

                      {totalSlots === 0 && (
                        <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] italic">
                          Belum ada tugas tambahan — role aktif otomatis menjadi <strong>{getRoleName(baseSlug)}</strong>.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Tempat Lahir</label>
              <Input placeholder="Jakarta" value={formData.birthPlace} onChange={e => setFormData({...formData, birthPlace: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Tanggal Lahir</label>
              <Input type="date" value={formData.birthDate} onChange={e => setFormData({...formData, birthDate: e.target.value})} />
            </div>
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-4 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Menyimpan...' : 'Simpan Pegawai'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
