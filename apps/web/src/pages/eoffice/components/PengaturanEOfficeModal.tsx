import React, { useState, useEffect } from 'react';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { Trash2, Plus, X } from 'lucide-react';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';

interface PengaturanEOfficeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PengaturanEOfficeModal = ({ isOpen, onClose }: PengaturanEOfficeModalProps) => {
  const [activeTab, setActiveTab] = useState<'jenis' | 'kka'>('jenis');

  // Data States
  const [jenisSurats, setJenisSurats] = useState<any[]>([]);
  const [kkas, setKkas] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'jenis' | 'kka'; id: string; label: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form States (Jenis Surat)
  const [newJenis, setNewJenis] = useState({ namaJenis: '', kodeJenis: '', formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{tahun}}', butuhKka: true, butuhDerajat: true });

  // Form States (KKA)
  const [newKka, setNewKka] = useState({ kode: '', keterangan: '' });

  const fetchData = async () => {
    try {
      const resJenis = await apiClient<any>('/eoffice/jenis-surat', { method: 'GET' });
      setJenisSurats(Array.isArray(resJenis) ? resJenis : resJenis.data || []);

      const resKka = await apiClient<any>('/eoffice/kka', { method: 'GET' });
      setKkas(Array.isArray(resKka) ? resKka : resKka.data || []);
    } catch (err: any) {
      console.log('Error fetching settings:', err);
    }
  };

  useEffect(() => {
    if (isOpen) fetchData();
  }, [isOpen]);

  const handleAddJenis = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient('/eoffice/jenis-surat', { method: 'POST', data: newJenis });
      toast.success('Jenis Surat berhasil ditambah');
      setNewJenis({ namaJenis: '', kodeJenis: '', formatPenomoran: '{{nomor_urut}}/{{kode_satker}}/{{tahun}}', butuhKka: true, butuhDerajat: true });
      fetchData();
    } catch (error) {
      toast.error('Gagal menambah jenis surat');
    } finally {
      setLoading(false);
    }
  };

  const handleAddKka = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiClient('/eoffice/kka', { method: 'POST', data: newKka });
      toast.success('KKA berhasil ditambah');
      setNewKka({ kode: '', keterangan: '' });
      fetchData();
    } catch (error) {
      toast.error('Gagal menambah KKA');
    } finally {
      setLoading(false);
    }
  };

  const executeDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      if (deleteTarget.kind === 'jenis') {
        await apiClient(`/eoffice/jenis-surat/${deleteTarget.id}`, { method: 'DELETE' });
        toast.success('Jenis surat dihapus');
      } else {
        await apiClient(`/eoffice/kka/${deleteTarget.id}`, { method: 'DELETE' });
        toast.success('KKA dihapus');
      }
      setDeleteTarget(null);
      fetchData();
    } catch (err: any) {
      toast.error(deleteTarget.kind === 'jenis' ? 'Gagal menghapus jenis surat' : 'Gagal menghapus KKA');
    } finally {
      setDeleting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="mp-mobile-overlay-center fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-[#121D18] rounded-t-3xl sm:rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] flex flex-col max-h-full sm:max-h-[90vh] h-full sm:h-[80vh]">
        <div className="px-5 py-4 border-b border-[#DCE5E0] dark:border-[#273B31] flex justify-between items-center">
          <h3 className="text-base md:text-lg font-bold text-[#0F1F18] dark:text-[#EDF4F0]">Pengaturan E-Office</h3>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-[#4A6156] hover:bg-[#F2F6F4] dark:hover:bg-[#182921] transition-colors"
            aria-label="Tutup"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex border-b border-[#DCE5E0] dark:border-[#273B31] px-5 pt-2 gap-4 overflow-x-auto hide-scrollbar">
          <button
            type="button"
            className={`pb-3 min-h-[44px] font-semibold text-sm whitespace-nowrap transition-colors ${activeTab === 'jenis' ? 'text-[#059669] dark:text-[#34D399] border-b-2 border-[#059669]' : 'text-[#4A6156] dark:text-[#9BB2A7]'}`}
            onClick={() => setActiveTab('jenis')}
          >
            Jenis Surat & Template
          </button>
          <button
            type="button"
            className={`pb-3 min-h-[44px] font-semibold text-sm whitespace-nowrap transition-colors ${activeTab === 'kka' ? 'text-[#059669] dark:text-[#34D399] border-b-2 border-[#059669]' : 'text-[#4A6156] dark:text-[#9BB2A7]'}`}
            onClick={() => setActiveTab('kka')}
          >
            Master KKA (Kode Klasifikasi)
          </button>
        </div>

        <div className="p-4 md:p-5 flex-1 overflow-y-auto bg-[#F2F6F4]/70 dark:bg-[#0A110E]">
          {activeTab === 'jenis' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
                <h4 className="font-semibold text-sm text-[#0F1F18] dark:text-[#EDF4F0] mb-3">Tambah Jenis Surat Baru</h4>
                <form onSubmit={handleAddJenis} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Nama Surat (ex: Surat Edaran)"
                    required
                    value={newJenis.namaJenis}
                    onChange={e => setNewJenis({ ...newJenis, namaJenis: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Kode (ex: SE)"
                    required
                    value={newJenis.kodeJenis}
                    onChange={e => setNewJenis({ ...newJenis, kodeJenis: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Format: {{nomor_urut}}/{{kode_satker}}/{{tahun}}"
                    required
                    value={newJenis.formatPenomoran}
                    onChange={e => setNewJenis({ ...newJenis, formatPenomoran: e.target.value })}
                    className="sm:col-span-2 w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm outline-none focus:border-[#059669]"
                    title="Token: {{nomor_urut}}, {{tahun}}, {{bulan}}, {{kode_satker}}, {{kka_kode}}, {{derajat}}"
                  />
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-sm flex items-center gap-1.5 transition-colors"
                    >
                      <Plus size={16} /> Tambah
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] dark:text-[#9BB2A7] uppercase">
                      <tr><th className="p-3">Nama Jenis</th><th className="p-3">Format Penomoran</th><th className="p-3 text-center">Aksi</th></tr>
                    </thead>
                    <tbody>
                      {jenisSurats.map(j => (
                        <tr key={j.id} className="border-t border-[#DCE5E0] dark:border-[#273B31]">
                          <td className="p-3 font-medium text-[#0F1F18] dark:text-[#EDF4F0]">
                            {j.namaJenis} <span className="text-[#4A6156] dark:text-[#9BB2A7]">({j.kodeJenis})</span>
                          </td>
                          <td className="p-3 text-[#059669] dark:text-[#34D399] font-mono text-xs">{j.formatPenomoran}</td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'jenis', id: j.id, label: j.namaJenis })}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              aria-label="Hapus Jenis Surat"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'kka' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#121D18] p-4 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31]">
                <h4 className="font-semibold text-sm text-[#0F1F18] dark:text-[#EDF4F0] mb-3">Tambah Master KKA</h4>
                <form onSubmit={handleAddKka} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="Kode (ex: KP.01)"
                    required
                    value={newKka.kode}
                    onChange={e => setNewKka({ ...newKka, kode: e.target.value })}
                    className="w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm outline-none focus:border-[#059669]"
                  />
                  <input
                    type="text"
                    placeholder="Keterangan (ex: Kepegawaian)"
                    required
                    value={newKka.keterangan}
                    onChange={e => setNewKka({ ...newKka, keterangan: e.target.value })}
                    className="sm:col-span-2 w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 border border-[#DCE5E0] dark:border-[#273B31] rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] text-base md:text-sm outline-none focus:border-[#059669]"
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="min-h-[44px] sm:min-h-[40px] px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-xl font-semibold text-sm flex items-center gap-1.5 transition-colors"
                    >
                      <Plus size={16} /> Simpan
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-white dark:bg-[#121D18] rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#F2F6F4] dark:bg-[#0A110E] text-xs text-[#4A6156] dark:text-[#9BB2A7] uppercase">
                      <tr><th className="p-3 w-1/4">Kode KKA</th><th className="p-3">Keterangan</th><th className="p-3 w-16 text-center">Aksi</th></tr>
                    </thead>
                    <tbody>
                      {kkas.map(k => (
                        <tr key={k.id} className="border-t border-[#DCE5E0] dark:border-[#273B31]">
                          <td className="p-3 font-semibold font-mono text-[#059669] dark:text-[#34D399]">{k.kode}</td>
                          <td className="p-3 text-[#4A6156] dark:text-[#9BB2A7]">{k.keterangan}</td>
                          <td className="p-3 text-center">
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'kka', id: k.id, label: `${k.kode} — ${k.keterangan}` })}
                              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                              aria-label="Hapus KKA"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmSheet
        isOpen={!!deleteTarget}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={executeDelete}
        title={deleteTarget?.kind === 'jenis' ? 'Hapus Jenis Surat?' : 'Hapus Master KKA?'}
        message={`Yakin ingin menghapus "${deleteTarget?.label || ''}"?`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={deleting}
      />
    </div>
  );
};
