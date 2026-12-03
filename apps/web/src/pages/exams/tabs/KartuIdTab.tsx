import { useState, useEffect } from 'react';
import { CreditCard, Users, UserCheck, Download, Printer, Settings, Save, Image as ImageIcon, LayoutGrid, KeyRound, RefreshCw, FileSpreadsheet, Eye } from 'lucide-react';
import { PhotoUploader } from '@mandaapp/ui';
import { apiClient } from '../../../lib/api';
import { toast } from 'sonner';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import { OnDemandSingleCardModal } from '../components/OnDemandSingleCardModal';

interface Props {
  ujianId: string;
  ujian: any;
}

export const KartuIdTab = ({ ujianId, ujian }: Props) => {
  const [showSettings, setShowSettings] = useState<'id-pegawai' | null>(null);
  const [activePreview, setActivePreview] = useState<string>('kartu-peserta');
  const [showFullPrintIframe, setShowFullPrintIframe] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmRegenOpen, setConfirmRegenOpen] = useState(false);
  const [distribusi, setDistribusi] = useState<any[]>([]);
  const [singleCardModalOpen, setSingleCardModalOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  const [formConfig, setFormConfig] = useState({
    logoKiri: '',
    logoKanan: '',
    tempat: '',
    tanggal: '',
    jabatan: 'Ketua Panitia',
    nama: '',
    nip: '',
    signatureUrl: '',
    templatePanitiaUrl: '',
    templatePengawasUrl: '',
    logoPegawaiUrl: ''
  });

  useEffect(() => {
    if (ujian?.pengaturan) {
      // Prioritas: pengaturan spesifik kartuPesertaTtd -> distribusiTtd -> ttd master
      const ttdMaster = ujian.pengaturan.ttd || {};
      const ttdDist = ujian.pengaturan.distribusiTtd || {};
      const config = ujian.pengaturan.kartuPeserta || {};

      setFormConfig({
        logoKiri: config.logoKiri || '',
        logoKanan: config.logoKanan || '',
        tempat: config.tempat || ttdDist.tempat || ttdMaster.tempat || '',
        tanggal: config.tanggal || ttdDist.tanggal || ttdMaster.tanggal || '',
        jabatan: config.jabatan || ttdDist.jabatan || ttdMaster.jabatan || 'Ketua Panitia',
        nama: config.nama || ttdDist.nama || ttdMaster.nama || '',
        nip: config.nip || ttdDist.nip || ttdMaster.nip || '',
        signatureUrl: config.signatureUrl || '',
        templatePanitiaUrl: config.templatePanitiaUrl || '',
        templatePengawasUrl: config.templatePengawasUrl || '',
        logoPegawaiUrl: config.logoPegawaiUrl || ''
      });
    }
  }, [ujian]);

  const docTypes = [
    { key: 'kartu-peserta', icon: CreditCard, label: 'Kartu Peserta Ujian', desc: 'Generate kartu peserta dari data siswa yang sudah didistribusikan ke ruang ujian', color: 'indigo' as const },
    { key: 'kartu-login', icon: KeyRound, label: 'Kartu Login Peserta', desc: 'Generate kartu login (username & password) CBT untuk peserta ujian', color: 'amber' as const },
    { key: 'id-panitia', icon: Users, label: 'ID Card Panitia', desc: 'Generate ID Card untuk seluruh anggota panitia ujian', color: 'violet' as const },
    { key: 'id-pengawas', icon: UserCheck, label: 'ID Card Pengawas', desc: 'Generate ID Card untuk seluruh pengawas yang sudah ditugaskan', color: 'blue' as const },
    { key: 'denah-duduk', icon: LayoutGrid, label: 'Denah Tempat Duduk', desc: 'Generate denah tempat duduk peserta ujian per ruang lengkap dengan ilustrasi pengawas', color: 'emerald' as const },
  ];

  const colorMap: Record<string, string> = {
    indigo: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 border-indigo-100 dark:border-indigo-800/30',
    amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600 border-amber-100 dark:border-amber-800/30',
    violet: 'bg-violet-50 dark:bg-violet-900/20 text-violet-600 border-violet-100 dark:border-violet-800/30',
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 border-blue-100 dark:border-blue-800/30',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 border-emerald-100 dark:border-emerald-800/30',
  };

  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('ALL');
  const [selectedLoginRoomId, setSelectedLoginRoomId] = useState<string>('ALL');
  const [denahCols, setDenahCols] = useState<number>(4);
  const [generatingLogin, setGeneratingLogin] = useState(false);

  useEffect(() => {
    if (ujianId) {
      apiClient(`/exams/${ujianId}/ruang`).then(res => setRooms(res.data || res)).catch(console.error);
      apiClient<any[]>(`/exams/${ujianId}/distribusi`)
        .then((res) => {
          const arr = Array.isArray(res) ? res : [];
          setDistribusi(arr);
        })
        .catch(() => {});
    }
  }, [ujianId]);

  const handleOpenOnDemandCard = (studentId?: string) => {
    const filteredPool =
      selectedRoomId !== 'ALL' ? distribusi.filter((d) => d.ruangId === selectedRoomId) : distribusi;
    const pool = filteredPool.length > 0 ? filteredPool : distribusi;
    if (pool.length === 0) {
      toast.info('Belum ada peserta terdistribusi ke ruang ujian.');
      return;
    }
    setSelectedStudentId(studentId || pool[0].id);
    setSingleCardModalOpen(true);
  };

  const handleGenerateLogin = async (regenerate: boolean = false) => {
    setGeneratingLogin(true);
    try {
      const res: any = await apiClient(`/exams/${ujianId}/login-cards/generate`, {
        method: 'POST',
        data: { regenerate }
      });
      if (res.alreadyExists && !regenerate) {
        setConfirmRegenOpen(true);
        return;
      } else {
        toast.success(res.message || 'Kartu login berhasil dibuat');
        // Refresh preview if active
        if (activePreview === 'kartu-login') {
          setActivePreview('');
          setTimeout(() => setActivePreview('kartu-login'), 50);
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Gagal generate kartu login');
    } finally {
      setGeneratingLogin(false);
    }
  };

  const handleExportLoginExcel = () => {
    const baseUrl = import.meta.env.VITE_API_URL || (typeof window !== 'undefined' ? `${window.location.origin}/api` : "http://localhost:3001/api");
    const url = `${baseUrl}/exams/${ujianId}/login-cards/export`;
    window.open(url, '_blank');
  };

  const handleCetak = (key: string) => {
    if (key === 'kartu-peserta') {
      let url = `/dashboard/print-kartu-peserta/${ujianId}`;
      if (selectedRoomId !== 'ALL') url += `?ruangId=${selectedRoomId}`;
      window.open(url, '_blank');
    } else if (key === 'kartu-login') {
      let url = `/dashboard/print-kartu-login/${ujianId}`;
      if (selectedLoginRoomId !== 'ALL') url += `?ruangId=${selectedLoginRoomId}`;
      window.open(url, '_blank');
    } else if (key === 'id-panitia') {
      window.open(`/dashboard/print-id-pegawai/${ujianId}?type=panitia`, '_blank');
    } else if (key === 'id-pengawas') {
      window.open(`/dashboard/print-id-pegawai/${ujianId}?type=pengawas`, '_blank');
    } else if (key === 'denah-duduk') {
      let url = `/dashboard/print-denah-duduk/${ujianId}?cols=${denahCols}`;
      if (selectedRoomId !== 'ALL') url += `&ruangId=${selectedRoomId}`;
      window.open(url, '_blank');
    } else {
      toast.info('Fitur cetak ini belum dikonfigurasikan');
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      await apiClient(`/exams/${ujianId}`, {
        method: 'PUT',
        data: { pengaturan: { kartuPeserta: formConfig } }
      });
      toast.success('Pengaturan kartu berhasil disimpan');
      setShowSettings(null);
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "w-full h-8 px-3 text-xs rounded-md border border-gray-300 dark:border-[#333] bg-white dark:bg-[#111] focus:ring-1 focus:ring-violet-500 transition-colors";

  return (
    <>
      {/* Mobile Android Native View (Zero auto-rendered mass cards) */}
      <div className="md:hidden space-y-3 pb-24">
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800/40 bg-[#ECFDF5] dark:bg-emerald-950/30 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-extrabold text-[#065F46] dark:text-emerald-300">
                Kartu Peserta (On-Demand)
              </h4>
              <p className="text-[11px] text-[#047857] dark:text-emerald-400 leading-snug mt-0.5">
                0 kartu dimuat otomatis agar HP tetap cepat. Ketuk Preview untuk melihat tepat 1 kartu peserta.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Filter Ruang Kartu Mobile"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="h-11 px-3 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold flex-1"
            >
              <option value="ALL">Semua Ruang</option>
              {rooms.map((r: any) => (
                <option key={r.id} value={r.id}>{r.namaRuang}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleOpenOnDemandCard()}
              className="min-h-[44px] px-4 rounded-xl bg-[#059669] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shrink-0 shadow-sm active:scale-95"
            >
              <Eye size={15} />
              <span>Preview 1 Kartu</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {docTypes.map((doc) => {
            const Icon = doc.icon;
            return (
              <div
                key={doc.key}
                className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5 space-y-2.5 shadow-sm"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center shrink-0">
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-sm font-extrabold text-text-primary dark:text-text-darkPrimary">
                      {doc.label}
                    </h4>
                    <p className="text-[11px] text-text-secondary leading-snug mt-0.5">
                      {doc.desc}
                    </p>
                  </div>
                </div>

                {doc.key === 'kartu-login' && (
                  <select
                    value={selectedLoginRoomId}
                    onChange={(e) => setSelectedLoginRoomId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl border border-[#DCE5E0] bg-[#F8FAF9] text-xs font-bold"
                  >
                    <option value="ALL">Semua Ruang</option>
                    {rooms.map((r: any) => (
                      <option key={r.id} value={r.id}>{r.namaRuang}</option>
                    ))}
                  </select>
                )}

                <div className="flex flex-wrap gap-2">
                  {doc.key === 'kartu-peserta' && (
                    <button
                      type="button"
                      onClick={() => handleOpenOnDemandCard()}
                      className="min-h-[40px] px-3 rounded-xl bg-[#D1FAE5] text-[#065F46] text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Eye size={14} /> Preview 1 Kartu
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleCetak(doc.key)}
                    className="min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Printer size={14} /> Cetak PDF
                  </button>
                  {doc.key === 'kartu-login' && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportLoginExcel}
                        className="min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <FileSpreadsheet size={14} className="text-emerald-600" /> Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGenerateLogin(false)}
                        disabled={generatingLogin}
                        className="min-h-[40px] px-3 rounded-xl bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <RefreshCw size={14} className={generatingLogin ? 'animate-spin' : ''} />
                        <span>{generatingLogin ? 'Proses...' : 'Generate Akun'}</span>
                      </button>
                    </>
                  )}
                  {doc.key === 'id-panitia' && (
                    <button
                      type="button"
                      onClick={() => setShowSettings(showSettings === 'id-pegawai' ? null : 'id-pegawai')}
                      className="min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] bg-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Settings size={14} /> Atur ID
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Preserved Desktop View */}
      <div className="hidden md:block space-y-4">
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Pilih jenis kartu/ID Card yang ingin di-generate. Pastikan pengaturan kartu sudah disesuaikan.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {docTypes.map(doc => {
          const Icon = doc.icon;
          return (
            <div 
              key={doc.key} 
              onClick={() => setActivePreview(doc.key)}
              className={`rounded-xl border p-4 space-y-3 cursor-pointer transition-all ${
                activePreview === doc.key 
                  ? `${colorMap[doc.color]} ring-2 ring-${doc.color}-500 shadow-sm` 
                  : 'bg-white dark:bg-[#111] border-gray-200 dark:border-[#333] hover:border-gray-300 dark:hover:border-[#444]'
              }`}
            >
              <div className={`flex items-center gap-2 ${activePreview === doc.key ? `text-${doc.color}-700 dark:text-${doc.color}-400` : 'text-gray-700 dark:text-gray-300'}`}>
                <Icon size={20} />
                <h4 className="text-sm font-semibold">{doc.label}</h4>
              </div>
              <p className="text-[11px] opacity-80 text-gray-500">{doc.desc}</p>
              
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {doc.key === 'kartu-peserta' && (
                  <select 
                    value={selectedRoomId}
                    onChange={e => setSelectedRoomId(e.target.value)}
                    onClick={e => e.stopPropagation()}
                    className="h-7 cursor-pointer text-[10px] font-semibold rounded-lg bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary focus:ring-1 focus:ring-violet-500 outline-none"
                  >
                    <option value="ALL">Semua Ruang</option>
                    {rooms.map((r: any) => (
                      <option key={r.id} value={r.id}>{r.namaRuang}</option>
                    ))}
                  </select>
                )}

                {doc.key === 'kartu-login' && (
                  <select 
                    value={selectedLoginRoomId}
                    onChange={e => setSelectedLoginRoomId(e.target.value)}
                    onClick={e => e.stopPropagation()}
                    className="h-7 cursor-pointer text-[10px] font-semibold rounded-lg bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary focus:ring-1 focus:ring-amber-500 outline-none"
                  >
                    <option value="ALL">Semua Ruang</option>
                    {rooms.map((r: any) => (
                      <option key={r.id} value={r.id}>{r.namaRuang}</option>
                    ))}
                  </select>
                )}
                
                <button className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-[10px] font-semibold bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors"
                  onClick={(e) => { e.stopPropagation(); handleCetak(doc.key); }}>
                  <Printer size={12} /> Cetak PDF
                </button>

                {doc.key === 'kartu-login' && (
                  <>
                    <button 
                      className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-[10px] font-semibold bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors"
                      onClick={(e) => { e.stopPropagation(); handleExportLoginExcel(); }}
                      title="Export Data Kartu Login ke Excel"
                    >
                      <FileSpreadsheet size={12} className="text-emerald-600" /> Export Excel
                    </button>
                    <button 
                      className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-[10px] font-semibold bg-amber-600 text-white hover:bg-amber-700 transition-colors disabled:opacity-50"
                      onClick={(e) => { e.stopPropagation(); handleGenerateLogin(false); }}
                      disabled={generatingLogin}
                      title="Generate Username & Password Peserta"
                    >
                      <RefreshCw size={12} className={generatingLogin ? 'animate-spin' : ''} />
                      {generatingLogin ? 'Proses...' : 'Generate Akun'}
                    </button>
                  </>
                )}

                {doc.key === 'denah-duduk' && (
                  <>
                    <select 
                      value={selectedRoomId}
                      onChange={e => setSelectedRoomId(e.target.value)}
                      onClick={e => e.stopPropagation()}
                      className="h-7 cursor-pointer text-[10px] font-semibold rounded-lg bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary focus:ring-1 focus:ring-emerald-500 outline-none"
                    >
                      <option value="ALL">Semua Ruang</option>
                      {rooms.map((r: any) => (
                        <option key={r.id} value={r.id}>{r.namaRuang}</option>
                      ))}
                    </select>
                    <select
                      value={denahCols}
                      onChange={e => setDenahCols(parseInt(e.target.value, 10))}
                      onClick={e => e.stopPropagation()}
                      className="h-7 cursor-pointer text-[10px] font-semibold rounded-lg bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary focus:ring-1 focus:ring-emerald-500 outline-none"
                    >
                      <option value={4}>4 Baris</option>
                      <option value={5}>5 Baris</option>
                    </select>
                  </>
                )}
                {doc.key === 'id-panitia' && (
                  <button className="flex items-center gap-1.5 px-3 h-7 rounded-lg text-[10px] font-medium bg-white dark:bg-[#111] border border-gray-200 dark:border-[#333] text-text-primary dark:text-text-darkPrimary hover:bg-gray-50 dark:hover:bg-[#1a1a1a] transition-colors"
                    onClick={(e) => { e.stopPropagation(); setShowSettings(showSettings === 'id-pegawai' ? null : 'id-pegawai'); }}>
                    <Settings size={12} /> Pengaturan ID Card
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showSettings && (
        <div className="bg-gray-50/80 dark:bg-[#0a0a0a] border border-gray-200 dark:border-[#222] rounded-xl p-4 mt-2 space-y-5 animate-in slide-in-from-top-2 duration-300">
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#222] pb-3">
            <h4 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary flex items-center gap-2">
              <Settings size={16} className="text-violet-500" /> 
              Pengaturan ID Card Panitia & Pengawas
            </h4>
          </div>

          <div className="space-y-6">
            <div className="flex flex-wrap gap-10 justify-start items-start">
              
              <div className="flex flex-col items-center gap-2">
                <label className="text-[10px] font-bold text-gray-500 mb-1.5 block text-center uppercase tracking-wide">
                  Logo Atas
                </label>
                <div className="origin-top w-20 h-20">
                  <PhotoUploader 
                    currentPhotoUrl={formConfig.logoPegawaiUrl} 
                    onPhotoChange={url => setFormConfig({...formConfig, logoPegawaiUrl: url})} 
                  />
                </div>
                <p className="text-[9px] text-gray-400 max-w-[120px] text-center">
                  Digunakan eksklusif untuk Panitia & Pengawas
                </p>
              </div>

              <div className="flex flex-col items-center gap-2">
                <label className="text-[10px] font-bold text-gray-500 mb-1.5 block text-center uppercase tracking-wide">
                  Template Panitia
                </label>
                <div className="origin-top w-24 h-36">
                  <PhotoUploader 
                    currentPhotoUrl={formConfig.templatePanitiaUrl} 
                    onPhotoChange={url => setFormConfig({...formConfig, templatePanitiaUrl: url})} 
                  />
                </div>
              </div>

              <div className="flex flex-col items-center gap-2">
                <label className="text-[10px] font-bold text-gray-500 mb-1.5 block text-center uppercase tracking-wide">
                  Template Pengawas
                </label>
                <div className="origin-top w-24 h-36">
                  <PhotoUploader 
                    currentPhotoUrl={formConfig.templatePengawasUrl} 
                    onPhotoChange={url => setFormConfig({...formConfig, templatePengawasUrl: url})} 
                  />
                </div>
              </div>

            </div>
            <p className="text-[10px] text-gray-400 max-w-[400px]">
              * Pastikan template ID berformat rasio portrait (.PNG/JPG). Jika dikosongkan, desain otomatis menggunakan tata letak bawaan.
            </p>
          </div>

          <div className="flex justify-end pt-2 border-t border-gray-200 dark:border-[#222]">
            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 transition-all">
              <Save size={14} /> {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </div>
      )}

      {/* Preview Section — On-Demand Zero Auto-Render */}
      <div className="mt-6 flex flex-col space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 bg-indigo-500 rounded-full" />
            <h3 className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary">
              Preview {docTypes.find(d => d.key === activePreview)?.label}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {activePreview === 'kartu-peserta' && (
              <button
                type="button"
                onClick={() => handleOpenOnDemandCard()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
              >
                <Eye size={13} /> Preview 1 Kartu (On-Demand)
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowFullPrintIframe((prev) => !prev)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-gray-200 dark:border-[#333] bg-white dark:bg-[#111] hover:bg-gray-50 dark:hover:bg-[#1a1a1a]"
            >
              <Printer size={13} /> {showFullPrintIframe ? 'Tutup Pratinjau Lembar Cetak' : 'Muat Pratinjau Lembar Cetak'}
            </button>
          </div>
        </div>

        {showFullPrintIframe ? (
          <div className="w-full h-[600px] border border-gray-200 dark:border-[#333] rounded-xl overflow-hidden bg-gray-50 dark:bg-[#0a0a0a]">
            {activePreview === 'kartu-peserta' && (
              <iframe
                src={`/dashboard/print-kartu-peserta/${ujianId}?preview=true${selectedRoomId !== 'ALL' ? `&ruangId=${selectedRoomId}` : ''}`}
                className="w-full h-full"
              />
            )}
            {activePreview === 'kartu-login' && (
              <iframe
                src={`/dashboard/print-kartu-login/${ujianId}?preview=true${selectedLoginRoomId !== 'ALL' ? `&ruangId=${selectedLoginRoomId}` : ''}`}
                className="w-full h-full"
              />
            )}
            {activePreview === 'id-panitia' && (
              <iframe
                src={`/dashboard/print-id-pegawai/${ujianId}?type=panitia`}
                className="w-full h-full"
              />
            )}
            {activePreview === 'id-pengawas' && (
              <iframe
                src={`/dashboard/print-id-pegawai/${ujianId}?type=pengawas`}
                className="w-full h-full"
              />
            )}
            {activePreview === 'denah-duduk' && (
              <iframe
                src={`/dashboard/print-denah-duduk/${ujianId}?preview=true&cols=${denahCols}${selectedRoomId !== 'ALL' ? `&ruangId=${selectedRoomId}` : ''}`}
                className="w-full h-full"
              />
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-gray-200 dark:border-[#333] bg-gray-50/70 dark:bg-[#0a0a0a] p-6 text-center space-y-2">
            <p className="text-xs font-semibold text-text-primary dark:text-text-darkPrimary">
              Mode Efisien Aktif — Pratinjau Massal Tidak Dimuat Otomatis
            </p>
            <p className="text-[11px] text-gray-500 max-w-lg mx-auto">
              Untuk menjaga performa browser, sistem tidak langsung merender seluruh kartu atau iframe cetak sekaligus. Klik "Preview 1 Kartu (On-Demand)" untuk memeriksa 1 kartu siswa secara instan atau "Muat Pratinjau Lembar Cetak" untuk tampilan penuh.
            </p>
          </div>
        )}
      </div>
      </div>

      <OnDemandSingleCardModal
        isOpen={singleCardModalOpen}
        onClose={() => setSingleCardModalOpen(false)}
        ujian={ujian}
        students={distribusi}
        selectedStudentId={selectedStudentId}
        onSelectStudentId={setSelectedStudentId}
        onPrintSingleOrRoom={(rId) => {
          let url = `/dashboard/print-kartu-peserta/${ujianId}`;
          if (rId) url += `?ruangId=${rId}`;
          window.open(url, '_blank');
        }}
      />

      <ConfirmSheet
        isOpen={confirmRegenOpen}
        onClose={() => !generatingLogin && setConfirmRegenOpen(false)}
        onConfirm={() => {
          setConfirmRegenOpen(false);
          handleGenerateLogin(true);
        }}
        title="Generate Ulang Kartu Login"
        message="Kartu login untuk ujian ini sudah pernah dibuat. Generate ulang akan menimpa username/password yang ada. Lanjutkan?"
        confirmLabel="Ya, Generate Ulang"
        variant="warning"
        isLoading={generatingLogin}
      />
    </>
  );
};
