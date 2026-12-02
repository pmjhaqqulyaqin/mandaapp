import React, { useState } from 'react';
import { Button, Input, Modal, Badge } from '@mandaapp/ui';
import { useMenus } from '../../hooks/api/useMenus';
import { usePages } from '../../hooks/api/usePages';
import { toast } from 'sonner';
import { Edit2, Trash2, ArrowUp, ArrowDown, Upload, Image as ImageIcon } from 'lucide-react';
import { galleryService } from '../../lib/services/gallery';
import { ConfirmSheet } from '../../components/mobile/ConfirmSheet';

export const DashboardMenus = () => {
  const { queryAll, createMutation, updateMutation, deleteMutation } = useMenus();
  const { queryAll: queryAllPages } = usePages();
  
  const menus = queryAll.data || [];
  const pages = queryAllPages.data || [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  
  const [formData, setFormData] = useState({
    label: '',
    url: '',
    parentId: '',
    icon: '',
    order: 0,
    isActive: true,
  });
  const [uploadingIcon, setUploadingIcon] = useState(false);

  const resetForm = () => {
    setFormData({
      label: '',
      url: '',
      parentId: '',
      icon: '',
      order: 0,
      isActive: true,
    });
    setEditingId(null);
  };

  const openCreateModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (menu: any) => {
    setFormData({
      label: menu.label,
      url: menu.url,
      parentId: menu.parentId || '',
      icon: menu.icon || '',
      order: menu.order,
      isActive: menu.isActive,
    });
    setEditingId(menu.id);
    setIsModalOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeleteTargetId(id);
  };

  const confirmDeleteMenu = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await deleteMutation.mutateAsync(deleteTargetId);
      toast.success('Menu berhasil dihapus');
      setDeleteTargetId(null);
    } catch (e) {
      toast.error('Gagal menghapus menu');
    } finally {
      setDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        parentId: formData.parentId === '' ? null : formData.parentId,
      };

      if (editingId) {
        await updateMutation.mutateAsync({ id: editingId, data: payload });
        toast.success('Menu berhasil diupdate');
      } else {
        await createMutation.mutateAsync(payload);
        toast.success('Menu berhasil dibuat');
      }
      setIsModalOpen(false);
      resetForm();
    } catch (e) {
      toast.error('Gagal menyimpan menu');
    }
  };

  const handleMove = async (menu: any, direction: 'up' | 'down') => {
    // Find siblings
    const siblings = menus.filter((m: any) => m.parentId === menu.parentId).sort((a: any, b: any) => a.order - b.order);
    const currentIndex = siblings.findIndex((m: any) => m.id === menu.id);
    
    if (direction === 'up' && currentIndex > 0) {
      const swap = siblings[currentIndex - 1];
      try {
        await Promise.all([
          updateMutation.mutateAsync({ id: menu.id, data: { order: swap.order } }),
          updateMutation.mutateAsync({ id: swap.id, data: { order: menu.order } })
        ]);
        toast.success('Urutan berhasil diubah');
      } catch {
        toast.error('Gagal mengubah urutan');
      }
    } else if (direction === 'down' && currentIndex < siblings.length - 1) {
      const swap = siblings[currentIndex + 1];
      try {
        await Promise.all([
          updateMutation.mutateAsync({ id: menu.id, data: { order: swap.order } }),
          updateMutation.mutateAsync({ id: swap.id, data: { order: menu.order } })
        ]);
        toast.success('Urutan berhasil diubah');
      } catch {
        toast.error('Gagal mengubah urutan');
      }
    }
  };

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIcon(true);
    
    try {
      const data = await galleryService.upload(file);
      if (data && data.url) {
         setFormData({...formData, icon: data.url});
         toast.success('Ikon berhasil diunggah');
      } else {
         toast.error('Gagal mendapatkan URL ikon');
      }
    } catch (err: any) {
       toast.error(`Gagal mengunggah ikon: ${err.message || ''}`);
    } finally {
       setUploadingIcon(false);
    }
  };

  // Helper to build a tree so we can display them nested visually
  const buildMenuTree = (menuList: any[]) => {
    const map = new Map();
    const roots: any[] = [];
    menuList.forEach(m => map.set(m.id, { ...m, children: [] }));
    menuList.forEach(m => {
      if (m.parentId) {
        const parent = map.get(m.parentId);
        if (parent) parent.children.push(map.get(m.id));
      } else {
        roots.push(map.get(m.id));
      }
    });
    // Sort logic (if not sorted securely by query)
    roots.sort((a, b) => a.order - b.order);
    roots.forEach(r => r.children.sort((a: any, b: any) => a.order - b.order));
    return roots;
  };

  const menuTree = buildMenuTree(menus);
  const parentCandidates = menus.filter(m => !m.parentId && m.id !== editingId);

  const renderMenuRow = (m: any, level: number = 0) => {
    return (
      <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 border-b border-gray-100 dark:border-gray-800">
        <td className="p-4 text-gray-900 dark:text-gray-100 font-medium" style={{ paddingLeft: `${16 + level * 32}px` }}>
          <div className="flex items-center gap-2">
            {level > 0 && <span className="text-gray-400">↳</span>}
            {m.icon && <span className="text-gray-500 text-sm">[{m.icon}]</span>}
            {m.label}
          </div>
        </td>
        <td className="p-4 text-gray-500 dark:text-gray-400">
          {m.url}
        </td>
        <td className="p-4 text-gray-500 dark:text-gray-400">
          {m.order}
        </td>
        <td className="p-4">
          <Badge variant={m.isActive ? 'success' as any : 'warning' as any}>
            {m.isActive ? 'Aktif' : 'Non-aktif'}
          </Badge>
        </td>
        <td className="p-4 text-right">
          <div className="flex justify-end items-center gap-3 transition-opacity">
            <button 
               onClick={() => handleMove(m, 'up')}
               className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
               title="Geser ke Atas"
            >
               <ArrowUp size={16} />
            </button>
            <button 
               onClick={() => handleMove(m, 'down')}
               className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
               title="Geser ke Bawah"
            >
               <ArrowDown size={16} />
            </button>
            <div className="w-px h-4 bg-gray-200 dark:bg-gray-700 mx-1"></div>
            <button 
              onClick={() => openEditModal(m)} 
              className="text-blue-500 hover:text-blue-700" 
              title="Edit Menu"
            >
              <Edit2 size={16} />
            </button>
            <button 
              onClick={() => handleDelete(m.id)} 
              className="text-red-500 hover:text-red-700 disabled:opacity-50"
              title="Hapus Menu"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </td>
      </tr>
    );
  };

  const renderTree = (nodes: any[], level = 0) => {
    return nodes.map(node => (
      <React.Fragment key={node.id}>
        {renderMenuRow(node, level)}
        {node.children && node.children.length > 0 && renderTree(node.children, level + 1)}
      </React.Fragment>
    ));
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Menu Navigasi</h1>
          <p className="text-gray-500 dark:text-gray-400">Atur tata letak dinamis menu bar dan drop-down submenu website.</p>
        </div>
        <Button onClick={openCreateModal}>+ Tambah Menu</Button>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="w-full overflow-x-auto pb-2 custom-scrollbar">
          <table className="w-full text-left min-w-[800px]">
            <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="font-semibold text-gray-900 dark:text-gray-100 p-4 whitespace-nowrap">Nama Menu</th>
                <th className="font-semibold text-gray-900 dark:text-gray-100 p-4 whitespace-nowrap">URL / Link</th>
                <th className="font-semibold text-gray-900 dark:text-gray-100 p-4 whitespace-nowrap">Urutan</th>
                <th className="font-semibold text-gray-900 dark:text-gray-100 p-4 whitespace-nowrap">Status</th>
                <th className="font-semibold text-gray-900 dark:text-gray-100 text-right p-4 whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {queryAll.isLoading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    <div className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-primary" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Memuat menu...
                    </div>
                  </td>
                </tr>
              ) : menus.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500">
                    Belum ada menu. Klik Tambah Menu.
                  </td>
                </tr>
              ) : (
                renderTree(menuTree)
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingId ? 'Edit Menu' : 'Tambah Menu Baru'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Label Menu
            </label>
            <Input 
              value={formData.label} 
              onChange={(e) => setFormData({ ...formData, label: e.target.value })} 
              required
              placeholder="Contoh: Profil, Sejarah, Berita"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              URL Goal
            </label>
            <div className="flex gap-2 mb-2">
               <select 
                 className="w-1/2 rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                 onChange={(e) => {
                   if(e.target.value) {
                     setFormData({ ...formData, url: e.target.value });
                   }
                 }}
               >
                 <option value="">-- Pilih Halaman Selesai --</option>
                 {pages.map(p => (
                   <option key={p.id} value={`/page/${p.slug}`}>/page/{p.slug} ({p.title})</option>
                 ))}
                 <option value="/">/ (Beranda)</option>
                 <option value="/login">/login</option>
                 <option value="/news">/news (Berita)</option>
               </select>
            </div>
            <Input 
              value={formData.url} 
              onChange={(e) => setFormData({ ...formData, url: e.target.value })} 
              required
              placeholder="/page/sejarah (atau ketik manual)"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Induk Menu (Parent)
            </label>
            <select
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 bg-white dark:bg-gray-800 text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              value={formData.parentId}
              onChange={(e) => setFormData({ ...formData, parentId: e.target.value })}
            >
              <option value="">(Tidak Ada - Ini adalah Menu Utama)</option>
              {parentCandidates.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
            <p className="text-xs text-gray-500">Jika dipilih, menu ini akan menjadi dropdown di bawah Induk Menu tersebut.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Ikon (Opsional)
              </label>
              <div className="flex items-center gap-2">
                <Input 
                  value={formData.icon} 
                  onChange={(e) => setFormData({ ...formData, icon: e.target.value })} 
                  placeholder="Contoh: Users atau /uploads/gbr.png"
                  className="flex-1"
                />
                
                <input 
                  type="file" 
                  id="icon-upload" 
                  accept=".png,.jpg,.jpeg,.svg,.webp" 
                  className="hidden" 
                  onChange={handleIconUpload}
                  disabled={uploadingIcon}
                />
                <label 
                  htmlFor="icon-upload"
                  className={`flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 text-sm cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700 transition ${uploadingIcon ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {uploadingIcon ? <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div> : <Upload size={16} />}
                  Upload
                </label>
              </div>

              {formData.icon && (formData.icon.startsWith('/') || formData.icon.startsWith('http')) && (
                 <div className="pt-2 flex items-center gap-2 text-sm text-gray-500">
                    <span className="shrink-0"><ImageIcon size={14} /> Pratinjau:</span>
                    <img src={formData.icon} alt="Ikon preview" className="w-6 h-6 object-contain rounded" />
                 </div>
              )}
              
              <p className="text-xs text-gray-500 mt-1">Nama ikon Lucide (Cth: Users) atau Upload foto PNG/SVG rasio 1:1.</p>
            </div>

            <div className="space-y-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Urutan
              </label>
              <Input 
                type="number"
                value={formData.order} 
                onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })} 
              />
            </div>
          </div>

          <div className="flex items-center gap-2 mt-4">
            <input 
              type="checkbox" 
              id="isActiveMenu" 
              checked={formData.isActive} 
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="w-4 h-4 text-primary bg-gray-100 border-gray-300 rounded focus:ring-primary dark:focus:ring-primary"
            />
            <label htmlFor="isActiveMenu" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Aktifkan Menu Ini?
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <Button variant="outline" type="button" onClick={() => setIsModalOpen(false)}>Batal</Button>
            <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending}>
              {createMutation.isPending || updateMutation.isPending ? 'Menyimpan...' : 'Simpan Menu'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmSheet
        isOpen={!!deleteTargetId}
        onClose={() => !deleting && setDeleteTargetId(null)}
        onConfirm={confirmDeleteMenu}
        title="Hapus Menu?"
        message="Yakin ingin menghapus menu ini? Submenu di bawahnya mungkin akan ikut terdampak jika belum diatur ulang."
        confirmLabel="Ya, Hapus Menu"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
