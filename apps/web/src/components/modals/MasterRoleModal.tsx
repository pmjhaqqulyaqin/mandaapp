import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Modal } from '@mandaapp/ui/src/components/Modal';
import { Button } from '@mandaapp/ui/src/components/Button';
import { Input } from '@mandaapp/ui/src/components/Input';
import { Plus, Edit2, Trash2, Lock, Shield, Check, X } from 'lucide-react';
import {
  RoleItem,
  ROLE_COLOR_CLASSES,
  getRoleBadgeClass,
  useMasterRolesAdmin,
  useRoles,
} from '../../hooks/api/useUsers';
import { useAuth } from '../../contexts/AuthContext';

interface MasterRoleModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRolesChanged?: () => void;
}

const COLOR_OPTIONS = [
  { value: 'emerald', label: 'Hijau Emerald' },
  { value: 'teal', label: 'Teal' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'sky', label: 'Biru Langit' },
  { value: 'blue', label: 'Biru' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'purple', label: 'Ungu' },
  { value: 'amber', label: 'Kuning Amber' },
  { value: 'orange', label: 'Oranye' },
  { value: 'pink', label: 'Merah Muda' },
  { value: 'red', label: 'Merah' },
];

export const MasterRoleModal: React.FC<MasterRoleModalProps> = ({ isOpen, onClose, onRolesChanged }) => {
  const { user: currentUser } = useAuth();
  const isSuperAdminActor = currentUser?.role === 'admin';
  const { roles, loading, fetchRoles } = useRoles();
  const { saving, createMasterRole, updateMasterRole, deleteMasterRole } = useMasterRolesAdmin();

  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list');
  const [editingRole, setEditingRole] = useState<RoleItem | null>(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    color: 'teal',
    isExclusive: false,
    copyMenusFromRole: 'guru',
  });
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode('list');
      setEditingRole(null);
      setConfirmDeleteSlug(null);
      fetchRoles();
    }
  }, [isOpen, fetchRoles]);

  const openCreate = () => {
    setEditingRole(null);
    setForm({
      name: '',
      description: '',
      color: 'teal',
      isExclusive: false,
      copyMenusFromRole: 'guru',
    });
    setMode('create');
  };

  const openEdit = (r: RoleItem) => {
    setEditingRole(r);
    setForm({
      name: r.label || r.name || '',
      description: r.description || '',
      color: r.color || 'emerald',
      isExclusive: Boolean(r.isExclusive),
      copyMenusFromRole: 'guru',
    });
    setMode('edit');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Nama jenis tugas tambahan wajib diisi');
      return;
    }

    try {
      if (mode === 'create') {
        await createMasterRole({
          name: form.name.trim(),
          description: form.description.trim() || undefined,
          color: form.color,
          isExclusive: form.isExclusive,
          copyMenusFromRole: form.copyMenusFromRole,
        });
        toast.success(`Jenis tugas tambahan "${form.name.trim()}" berhasil ditambahkan`);
      } else if (mode === 'edit' && editingRole) {
        const slug = editingRole.slug || editingRole.value;
        await updateMasterRole(slug, {
          name: form.name.trim(),
          description: form.description.trim(),
          color: form.color,
          ...(!editingRole.isSystem ? { isExclusive: form.isExclusive } : {}),
        });
        toast.success(`Nama & pengaturan "${form.name.trim()}" diperbarui`);
      }
      await fetchRoles();
      onRolesChanged?.();
      setMode('list');
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan jenis tugas tambahan');
    }
  };

  const handleDelete = async (slug: string, name: string) => {
    try {
      await deleteMasterRole(slug);
      toast.success(`Jenis tugas tambahan "${name}" dihapus`);
      setConfirmDeleteSlug(null);
      await fetchRoles();
      onRolesChanged?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus jenis tugas tambahan');
    }
  };

  const manageableRoles = roles.filter((r) => (r.slug || r.value) !== 'orang_tua');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        mode === 'create'
          ? 'Tambah Jenis Tugas Tambahan Baru'
          : mode === 'edit'
          ? `Edit "${editingRole?.label || ''}"`
          : 'Kelola Master Jenis Tugas Tambahan / Role'
      }
    >
      {mode === 'list' ? (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3 bg-[#F2F6F4] dark:bg-[#182921] p-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31]">
            <div className="text-xs text-[#4A6156] dark:text-[#9BB2A7] leading-relaxed">
              <strong className="text-[#0F1F18] dark:text-[#EDF4F0]">Aturan Sistem:</strong>{' '}
              Nama tampilan seluruh role bawaan maupun kustom dapat diubah.{' '}
              <span className="font-semibold">Kepala Madrasah</span> bersifat mutlak 1 role,{' '}
              <span className="font-semibold">Wakil Kepala &amp; Kepala Unit</span> hanya dapat dirangkap dengan <span className="font-semibold">Guru Wali</span>, sedangkan tugas lain maksimal 3 tugas tambahan per guru.
            </div>
            <Button size="sm" onClick={openCreate} className="shrink-0 flex items-center gap-1">
              <Plus size={14} /> Tambah
            </Button>
          </div>

          <div className="max-h-[380px] overflow-y-auto divide-y divide-[#DCE5E0]/70 dark:divide-[#273B31] border border-[#DCE5E0] dark:border-[#273B31] rounded-xl">
            {loading ? (
              <div className="py-10 text-center text-sm text-[#4A6156]">Memuat daftar...</div>
            ) : (
              manageableRoles.map((r) => {
                const slug = r.slug || r.value;
                const isConfirming = confirmDeleteSlug === slug;
                return (
                  <div key={slug} className="p-3 flex items-center justify-between gap-3 hover:bg-[#F2F6F4]/50 dark:hover:bg-[#182921]/40">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${getRoleBadgeClass(r.color, slug)}`}>
                          {r.label}
                        </span>
                        {r.isSystem ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400">
                            <Shield size={10} /> Sistem
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300">
                            Kustom
                          </span>
                        )}
                        {r.isExclusive && slug !== 'admin' && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                            {r.exclusivityMode === 'guru_wali_only' || slug === 'wakil_kepala' || slug === 'kepala_unit'
                              ? 'Rangkap Guru Wali Saja'
                              : 'Eksklusif Mutlak'}
                          </span>
                        )}
                        {r.isAutoFromClass && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-cyan-50 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300">
                            Otomatis Kelas &amp; Rombel
                          </span>
                        )}
                        {slug === 'admin' && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300">
                            <Lock size={10} /> Khusus Manajemen Users
                          </span>
                        )}
                      </div>
                      {r.description && (
                        <p className="text-xs text-[#4A6156] dark:text-[#9BB2A7] truncate">{r.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDelete(slug, r.label)}
                            className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 flex items-center gap-1"
                          >
                            <Check size={13} /> Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSlug(null)}
                            className="h-8 w-8 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] text-[#4A6156] flex items-center justify-center"
                            aria-label="Batal hapus"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <>
                          {(slug !== 'admin' || isSuperAdminActor) && (
                            <button
                              type="button"
                              onClick={() => openEdit(r)}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30"
                              title="Edit nama tugas tambahan"
                            >
                              <Edit2 size={15} />
                            </button>
                          )}
                          {!r.isSystem && (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlug(slug)}
                              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                              title="Hapus tugas tambahan kustom"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" variant="ghost" onClick={onClose}>Tutup</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Nama Jenis Tugas Tambahan*</label>
            <Input
              required
              placeholder="Contoh: Koordinator P5 / Kepala Perpustakaan"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Deskripsi Singkat</label>
            <Input
              placeholder="Tugas & kewenangan singkat"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Warna Badge</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setForm({ ...form, color: c.value })}
                  className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${ROLE_COLOR_CLASSES[c.value]} ${
                    form.color === c.value ? 'ring-2 ring-offset-1 ring-[#059669] dark:ring-offset-[#121D18]' : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {(!editingRole || !editingRole.isSystem) && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isExclusive}
                onChange={(e) => setForm({ ...form, isExclusive: e.target.checked })}
                className="mt-0.5 rounded border-gray-300 text-[#059669] focus:ring-[#059669]"
              />
              <div className="text-xs">
                <p className="font-semibold text-[#0F1F18] dark:text-[#EDF4F0]">Role Eksklusif (Tidak Bisa Rangkap)</p>
                <p className="text-[#4A6156] dark:text-[#9BB2A7]">Jika dicentang, pegawai dengan tugas kustom ini mutlak tidak bisa dirangkap dengan tugas tambahan lain (seperti Kepala Madrasah).</p>
              </div>
            </label>
          )}

          {mode === 'create' && (
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#0F1F18] dark:text-[#EDF4F0]">Salin Hak Akses Menu Awal Dari</label>
              <select
                value={form.copyMenusFromRole}
                onChange={(e) => setForm({ ...form, copyMenusFromRole: e.target.value })}
                className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4] dark:bg-[#0A110E] px-3 text-sm text-[#0F1F18] dark:text-[#EDF4F0]"
              >
                {manageableRoles
                  .filter((r) => (r.slug || r.value) !== 'admin')
                  .map((r) => (
                    <option key={r.slug || r.value} value={r.slug || r.value}>
                      {r.label}
                    </option>
                  ))}
              </select>
              <p className="text-[11px] text-[#4A6156] dark:text-[#9BB2A7]">
                Setelah dibuat, menu detail dapat disesuaikan kapan saja di tab <strong>Manajemen Users → Hak Akses Menu</strong>.
              </p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-[#DCE5E0] dark:border-[#273B31]">
            <Button type="button" variant="ghost" onClick={() => setMode('list')}>Kembali</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Menyimpan...' : mode === 'create' ? 'Buat Jenis Tugas' : 'Simpan Perubahan'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
