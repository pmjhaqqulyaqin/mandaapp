import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { GraduationCap, Building2, Compass, Award, Plus, ExternalLink, AlertTriangle, Trash2 } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { useGuruWali } from './GuruWaliContext';

type TabKey = 'peta' | 'pt' | 'jalur' | 'beasiswa';

export const StudiLanjutPage: React.FC = () => {
  const { access, constants } = useGuruWali();
  const canEditCatalog = Boolean(access?.canManageMasterKatalog);
  const [tab, setTab] = useState<TabKey>('peta');
  const [plans, setPlans] = useState<any[]>([]);
  const [pts, setPts] = useState<any[]>([]);
  const [jalurs, setJalurs] = useState<any[]>([]);
  const [beasiswas, setBeasiswas] = useState<any[]>([]);

  const [ptForm, setPtForm] = useState({ namaPt: '', jenisPt: 'PTN', kota: '', programStudi: '', kategoriBidang: 'Studi Islam dan Keagamaan', akreditasi: '', perkiraanUktBiaya: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });
  const [jalurForm, setJalurForm] = useState({ kode: '', namaJalur: '', kategori: 'SNPMB', persyaratanUmum: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });
  const [bswForm, setBswForm] = useState({ namaBeasiswa: '', penyelenggara: '', jenis: 'Nasional', persyaratanRingkas: '', jadwalPendaftaran: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });

  const loadAll = useCallback(async () => {
    try {
      const [pl, ptList, jList, bList] = await Promise.all([
        apiClient<any[]>('/guru-wali/rencana-studi'),
        apiClient<any[]>('/guru-wali/master/pt-prodi?activeOnly=true'),
        apiClient<any[]>('/guru-wali/master/jalur-seleksi?activeOnly=true'),
        apiClient<any[]>('/guru-wali/master/beasiswa?activeOnly=true'),
      ]);
      setPlans(pl || []);
      setPts(ptList || []);
      setJalurs(jList || []);
      setBeasiswas(bList || []);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat pusat studi lanjut.');
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const savePt = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/guru-wali/master/pt-prodi', { method: 'POST', data: ptForm });
      toast.success('Katalog PT & Prodi disimpan.');
      setPtForm({ namaPt: '', jenisPt: 'PTN', kota: '', programStudi: '', kategoriBidang: 'Studi Islam dan Keagamaan', akreditasi: '', perkiraanUktBiaya: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const saveJalur = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/guru-wali/master/jalur-seleksi', { method: 'POST', data: jalurForm });
      toast.success('Jalur seleksi disimpan.');
      setJalurForm({ kode: '', namaJalur: '', kategori: 'SNPMB', persyaratanUmum: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const saveBeasiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/guru-wali/master/beasiswa', { method: 'POST', data: bswForm });
      toast.success('Program beasiswa disimpan.');
      setBswForm({ namaBeasiswa: '', penyelenggara: '', jenis: 'Nasional', persyaratanRingkas: '', jadwalPendaftaran: '', tautanResmi: '', statusVerifikasi: 'perlu_pemeriksaan' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deletePt = async (id: string) => {
    try {
      await apiClient(`/guru-wali/master/pt-prodi/${id}`, { method: 'DELETE' });
      toast.success('Entri PT dinonaktifkan.');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'peta', label: `Peta Rencana Murid (${plans.length})`, icon: Compass },
          { id: 'pt', label: `Katalog PT & Prodi (${pts.length})`, icon: Building2 },
          { id: 'jalur', label: `Jalur Seleksi (${jalurs.length})`, icon: GraduationCap },
          { id: 'beasiswa', label: `Beasiswa (${beasiswas.length})`, icon: Award },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as TabKey)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                tab === t.id ? 'bg-teal-700 text-white' : 'bg-white dark:bg-[#111] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#222]'
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {!canEditCatalog && tab !== 'peta' && (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle size={14} /> Pengelolaan master katalog PT, Jalur Seleksi &amp; Beasiswa dikelola resmi oleh <strong>Guru BK dan Admin/Operator</strong> (Keputusan Madrasah).
        </div>
      )}

      {tab === 'peta' && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs overflow-x-auto">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white mb-3">Rekap Rencana Studi Lanjut Murid</h2>
          <table className="w-full text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-[#252525] text-left text-gray-500">
                <th className="py-2 pr-3">Murid / Kelas</th>
                <th className="py-2 pr-3">Prioritas &amp; Jalur</th>
                <th className="py-2 pr-3">Kampus &amp; Prodi</th>
                <th className="py-2 pr-3">Tahap</th>
                <th className="py-2">Konfirmasi Ortu</th>
              </tr>
            </thead>
            <tbody>
              {plans.length === 0 ? (
                <tr><td colSpan={5} className="py-8 text-center text-gray-400">Belum ada data rencana studi tercatat.</td></tr>
              ) : plans.map((p) => (
                <tr key={p.id} className="border-b border-gray-100 dark:border-[#202020]">
                  <td className="py-2.5 pr-3"><strong>{p.studentName}</strong><div className="text-[11px] text-gray-400">{p.className}</div></td>
                  <td className="py-2.5 pr-3"><span className="uppercase font-bold text-[10px] text-indigo-600 mr-1">{p.prioritasPilihan}</span> {p.jalurPascaLulus}</td>
                  <td className="py-2.5 pr-3">{p.masterPtName || p.namaPtCustom || '-'} — <strong>{p.masterProdiName || p.namaProdiMinat || p.kategoriBidangUtama || '-'}</strong></td>
                  <td className="py-2.5 pr-3 capitalize">{p.statusTahap}</td>
                  <td className="py-2.5"><span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#222] text-[10px] font-bold">{p.statusPersetujuanOrtu}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'pt' && (
        <div className="space-y-4">
          {canEditCatalog && (
            <form onSubmit={savePt} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2.5 text-xs">
              <h3 className="font-bold">Tambah Referensi Kampus &amp; Program Studi (BK / Admin)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={ptForm.namaPt} onChange={(e) => setPtForm({ ...ptForm, namaPt: e.target.value })} placeholder="Nama Perguruan Tinggi..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <select value={ptForm.jenisPt} onChange={(e) => setPtForm({ ...ptForm, jenisPt: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
                  <option value="PTN">PTN</option><option value="PTKIN">PTKIN</option><option value="PTS">PTS</option><option value="PTKIS">PTKIS</option><option value="Politeknik">Politeknik</option><option value="Kedinasan">Kedinasan</option>
                </select>
                <input value={ptForm.programStudi} onChange={(e) => setPtForm({ ...ptForm, programStudi: e.target.value })} placeholder="Program Studi (mis. Pendidikan Agama Islam)..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <select value={ptForm.kategoriBidang} onChange={(e) => setPtForm({ ...ptForm, kategoriBidang: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
                  {(constants?.bidangJurusan || []).map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
                <input value={ptForm.tautanResmi} onChange={(e) => setPtForm({ ...ptForm, tautanResmi: e.target.value })} placeholder="URL Resmi Situs PMB/PT..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
                <select value={ptForm.statusVerifikasi} onChange={(e) => setPtForm({ ...ptForm, statusVerifikasi: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]">
                  <option value="terverifikasi">Terverifikasi Resmi</option>
                  <option value="perlu_pemeriksaan">Perlu Pemeriksaan</option>
                </select>
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold inline-flex items-center gap-1"><Plus size={13} /> Simpan PT &amp; Prodi</button>
            </form>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pts.map((pt) => (
              <div key={pt.id} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] text-xs space-y-1">
                <div className="flex justify-between gap-2">
                  <strong>{pt.namaPt} ({pt.jenisPt})</strong>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${pt.statusVerifikasi === 'terverifikasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{pt.statusVerifikasi}</span>
                </div>
                <div className="font-bold text-teal-700 dark:text-teal-400">{pt.programStudi} • {pt.kategoriBidang}</div>
                <div className="flex items-center justify-between pt-1">
                  {pt.tautanResmi ? <a href={pt.tautanResmi} target="_blank" rel="noreferrer" className="text-indigo-600 underline inline-flex items-center gap-1">Situs Resmi <ExternalLink size={11} /></a> : <span className="text-gray-400">Belum ada tautan</span>}
                  {canEditCatalog && <button type="button" onClick={() => deletePt(pt.id)} className="text-red-500 hover:underline inline-flex items-center gap-1"><Trash2 size={11} /> Hapus</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'jalur' && (
        <div className="space-y-4">
          {canEditCatalog && (
            <form onSubmit={saveJalur} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2.5 text-xs">
              <h3 className="font-bold">Tambah / Perbarui Jalur Seleksi (Dinamis Mengikuti Kebijakan Tahunan)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={jalurForm.kode} onChange={(e) => setJalurForm({ ...jalurForm, kode: e.target.value })} placeholder="Kode (mis. SNBP-2027)" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <input value={jalurForm.namaJalur} onChange={(e) => setJalurForm({ ...jalurForm, namaJalur: e.target.value })} placeholder="Nama Jalur Seleksi..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <input value={jalurForm.tautanResmi} onChange={(e) => setJalurForm({ ...jalurForm, tautanResmi: e.target.value })} placeholder="URL Resmi..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold">+ Tambah Jalur Seleksi</button>
            </form>
          )}
          <div className="space-y-2">
            {jalurs.map((j) => (
              <div key={j.id} className="p-3.5 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-3">
                <div>
                  <strong>[{j.kode}] {j.namaJalur}</strong>
                  <p className="text-gray-500 mt-0.5">{j.persyaratanUmum || 'Periksa pengumuman resmi tahun berjalan.'}</p>
                </div>
                <span className={`px-2 py-0.5 rounded h-fit text-[10px] font-bold ${j.statusVerifikasi === 'terverifikasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>{j.statusVerifikasi}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'beasiswa' && (
        <div className="space-y-4">
          {canEditCatalog && (
            <form onSubmit={saveBeasiswa} className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-2.5 text-xs">
              <h3 className="font-bold">Tambah Program Beasiswa Resmi (BK / Admin)</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input value={bswForm.namaBeasiswa} onChange={(e) => setBswForm({ ...bswForm, namaBeasiswa: e.target.value })} placeholder="Nama Beasiswa..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <input value={bswForm.penyelenggara} onChange={(e) => setBswForm({ ...bswForm, penyelenggara: e.target.value })} placeholder="Penyelenggara (Kemenag/Kemdikbud/Pemda)..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" required />
                <input value={bswForm.tautanResmi} onChange={(e) => setBswForm({ ...bswForm, tautanResmi: e.target.value })} placeholder="URL Informasi Resmi..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a]" />
              </div>
              <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold">+ Tambah Beasiswa</button>
            </form>
          )}
          <div className="space-y-2">
            {beasiswas.map((b) => (
              <div key={b.id} className="p-3.5 rounded-xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-2">
                <div>
                  <strong>{b.namaBeasiswa}</strong> — {b.penyelenggara} ({b.jenis})
                  {b.persyaratanRingkas && <p className="text-gray-500 mt-0.5">{b.persyaratanRingkas}</p>}
                </div>
                {b.tautanResmi && <a href={b.tautanResmi} target="_blank" rel="noreferrer" className="text-indigo-600 underline shrink-0">Situs Resmi</a>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
