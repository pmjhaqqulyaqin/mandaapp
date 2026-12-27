import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  X, User, Phone, Lock, KeyRound, Copy, Trash2, Sparkles,
  NotebookPen, Target, GraduationCap, Compass, CheckSquare,
  Award, Upload, Printer, History, Plus, ShieldAlert, Send,
} from 'lucide-react';
import { apiClient, API_BASE_URL } from '../../lib/api';
import { todayWita, useGuruWali } from './GuruWaliContext';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

type TabKey = 'ringkas' | 'potensi' | 'jurnal' | 'pdp' | 'studi' | 'kesiapan' | 'portofolio';

interface Props {
  studentId: string;
  onClose: () => void;
  onUpdated?: () => void;
}

export const GuruWaliStudent360View: React.FC<Props> = ({ studentId, onClose, onUpdated }) => {
  const { constants } = useGuruWali();
  const [tab, setTab] = useState<TabKey>('ringkas');
  const [data, setData] = useState<any>(null);
  const [kompas, setKompas] = useState<any>(null);
  const [riwayatRencana, setRiwayatRencana] = useState<any[]>([]);
  const [catalogPt, setCatalogPt] = useState<any[]>([]);
  const [catalogJalur, setCatalogJalur] = useState<any[]>([]);
  const [catalogBeasiswa, setCatalogBeasiswa] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [issuedTokenInfo, setIssuedTokenInfo] = useState<{ token: string; expiresAt: string } | null>(null);

  // Forms inside Student 360°
  const [profilForm, setProfilForm] = useState<any>({});
  const [jurnalForm, setJurnalForm] = useState({
    tanggal: todayWita(),
    metodePertemuan: 'tatap_muka',
    topikPembahasan: '',
    halPositif: '',
    kondisiPerkembangan: '',
    kendalaDihadapi: '',
    arahanRekomendasi: '',
    kesepakatanMurid: '',
    rencanaTindakLanjut: '',
    jadwalPertemuanBerikutnya: '',
    statusPenyelesaian: 'selesai',
    perluPerhatianKhusus: false,
    bagikanRingkasanOrtu: false,
    rujukBk: false,
  });
  const [targetForm, setTargetForm] = useState({
    jangka: 'menengah',
    kategori: 'akademik',
    namaTarget: '',
    kondisiAwal: '',
    targetCapai: '',
    langkahKegiatan: '',
    dukunganDiperlukan: '',
    indikatorKeberhasilan: '',
    targetTanggal: '',
  });
  const [progressUpdate, setProgressUpdate] = useState<Record<string, { persentase: number; catatanProgres: string }>>({});
  const [rencanaForm, setRencanaForm] = useState<any>({
    prioritasPilihan: 'utama',
    jalurPascaLulus: 'Belum Menentukan Pilihan',
    kategoriBidangUtama: '',
    kategoriBidangAlternatif: '',
    ptProdiId: '',
    jalurSeleksiId: '',
    namaPtCustom: '',
    namaProdiMinat: '',
    alasanMemilih: '',
    aspirasiKarier: '',
    kemampuanPerluDitingkatkan: '',
    tingkatKeyakinan: 3,
    pertanyaanKonsultasi: '',
    catatanKonsultasiGw: '',
    statusTahap: 'eksplorasi',
    alasanPerubahan: '',
    bagikanKeOrtu: true,
  });
  const [beasiswaPick, setBeasiswaPick] = useState({ beasiswaId: '', catatanPendampingan: '' });
  const [portoForm, setPortoForm] = useState({ kategori: 'karya_proyek', judul: '', penyelenggara: '', tingkat: 'Madrasah/Kabupaten', tahun: '2026', deskripsi: '', file: null as File | null });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [p360, cmp, rwy, pts, jlrs, bsw] = await Promise.all([
        apiClient<any>(`/guru-wali/students/${studentId}/profile-360`),
        apiClient<any>(`/guru-wali/students/${studentId}/eksplorasi-kesesuaian`).catch(() => null),
        apiClient<any[]>(`/guru-wali/rencana-studi/${studentId}/riwayat`).catch(() => []),
        apiClient<any[]>('/guru-wali/master/pt-prodi?activeOnly=true').catch(() => []),
        apiClient<any[]>('/guru-wali/master/jalur-seleksi?activeOnly=true').catch(() => []),
        apiClient<any[]>('/guru-wali/master/beasiswa?activeOnly=true').catch(() => []),
      ]);
      setData(p360);
      setKompas(cmp);
      setRiwayatRencana(rwy || []);
      setCatalogPt(pts || []);
      setCatalogJalur(jlrs || []);
      setCatalogBeasiswa(bsw || []);
      if (p360?.profilMinat) {
        setProfilForm({
          mapelDiminatiText: (p360.profilMinat.mapelDiminati || []).join(', '),
          mapelSulitText: (p360.profilMinat.mapelSulit || []).join(', '),
          bidangAkademikText: (p360.profilMinat.bidangAkademik || []).join(', '),
          keterampilanText: (p360.profilMinat.keterampilan || []).join(', '),
          organisasiText: (p360.profilMinat.pengalamanOrganisasi || []).join(', '),
          hobiAktivitas: p360.profilMinat.hobiAktivitas || '',
          kegiatanSosialKeagamaan: p360.profilMinat.kegiatanSosialKeagamaan || '',
          citaCita: p360.profilMinat.citaCita || '',
          bidangPekerjaanMinat: p360.profilMinat.bidangPekerjaanMinat || '',
          halInginDikembangkan: p360.profilMinat.halInginDikembangkan || '',
          refleksiMurid: p360.profilMinat.refleksiMurid || '',
          catatanObservasiGw: p360.profilMinat.catatanObservasiGw || '',
        });
      }
      const utama = (p360?.rencanaStudi || []).find((r: any) => r.prioritasPilihan === 'utama');
      if (utama) {
        setRencanaForm((prev: any) => ({
          ...prev,
          ...utama,
          ptProdiId: utama.ptProdiId || '',
          jalurSeleksiId: utama.jalurSeleksiId || '',
          namaPtCustom: utama.namaPtCustom || '',
          namaProdiMinat: utama.namaProdiMinat || '',
          alasanMemilih: utama.alasanMemilih || '',
          aspirasiKarier: utama.aspirasiKarier || '',
          kemampuanPerluDitingkatkan: utama.kemampuanPerluDitingkatkan || '',
          pertanyaanKonsultasi: utama.pertanyaanKonsultasi || '',
          catatanKonsultasiGw: utama.catatanKonsultasiGw || '',
          alasanPerubahan: '',
          bagikanKeOrtu: utama.statusPersetujuanOrtu !== 'belum_dibagikan',
        }));
      }
    } catch (e: any) {
      toast.error(e.message || 'Gagal membuka Profil Murid 360°.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const splitCsv = (val?: string) => (val || '').split(',').map((s) => s.trim()).filter(Boolean);

  const handleSaveProfil = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient(`/guru-wali/students/${studentId}/profil-minat`, {
        method: 'PUT',
        data: {
          mapelDiminati: splitCsv(profilForm.mapelDiminatiText),
          mapelSulit: splitCsv(profilForm.mapelSulitText),
          bidangAkademik: splitCsv(profilForm.bidangAkademikText),
          keterampilan: splitCsv(profilForm.keterampilanText),
          pengalamanOrganisasi: splitCsv(profilForm.organisasiText),
          hobiAktivitas: profilForm.hobiAktivitas,
          kegiatanSosialKeagamaan: profilForm.kegiatanSosialKeagamaan,
          citaCita: profilForm.citaCita,
          bidangPekerjaanMinat: profilForm.bidangPekerjaanMinat,
          halInginDikembangkan: profilForm.halInginDikembangkan,
          refleksiMurid: profilForm.refleksiMurid,
          catatanObservasiGw: profilForm.catatanObservasiGw,
        },
      });
      toast.success('Profil potensi & observasi Guru Wali tersimpan.');
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleIssueToken = async () => {
    try {
      const res = await apiClient<any>(`/guru-wali/students/${studentId}/self-token`, { method: 'POST', data: { expiresDays: 7 } });
      setIssuedTokenInfo(res);
      toast.success('Token akses mandiri murid diterbitkan (berlaku 7 hari).');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveJurnal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/guru-wali/jurnal', { method: 'POST', data: { studentId, ...jurnalForm } });
      toast.success(jurnalForm.statusPenyelesaian === 'selesai' ? 'Jurnal tersimpan & otomatis disinkronkan ke Draf LKH.' : 'Jurnal pendampingan tersimpan.');
      setJurnalForm((p) => ({ ...p, topikPembahasan: '', halPositif: '', kondisiPerkembangan: '', kendalaDihadapi: '', kesepakatanMurid: '', rencanaTindakLanjut: '', rujukBk: false }));
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCreateTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient('/guru-wali/targets', { method: 'POST', data: { studentId, ...targetForm } });
      toast.success('Target pengembangan diri (PDP) berhasil dibuat.');
      setTargetForm({ jangka: 'menengah', kategori: 'akademik', namaTarget: '', kondisiAwal: '', targetCapai: '', langkahKegiatan: '', dukunganDiperlukan: '', indikatorKeberhasilan: '', targetTanggal: '' });
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleLogProgress = async (targetId: string, currentPct: number) => {
    const entry = progressUpdate[targetId] || { persentase: Math.min(100, currentPct + 20), catatanProgres: '' };
    if (!entry.catatanProgres.trim()) return toast.error('Tulis catatan progres terlebih dahulu.');
    try {
      await apiClient(`/guru-wali/targets/${targetId}/progress`, { method: 'POST', data: entry });
      toast.success('Progres target diperbarui.');
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSaveRencana = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient(`/guru-wali/rencana-studi/${studentId}`, {
        method: 'PUT',
        data: { ...rencanaForm, ptProdiId: rencanaForm.ptProdiId || null, jalurSeleksiId: rencanaForm.jalurSeleksiId || null },
      });
      toast.success('Rencana studi tersimpan & tercatat pada riwayat perubahan.');
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleInitChecklist = async () => {
    try {
      await apiClient(`/guru-wali/persiapan-studi/${studentId}/init`, { method: 'POST', data: { jalurSeleksiId: rencanaForm.jalurSeleksiId || undefined } });
      toast.success('Checklist persiapan studi Kelas XII dibuat.');
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleToggleChecklist = async (item: any, nextStatus: 'belum' | 'proses' | 'selesai') => {
    try {
      await apiClient(`/guru-wali/persiapan-studi/item/${item.id}`, { method: 'PUT', data: { status: nextStatus } });
      loadAll();
      onUpdated?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleAddBeasiswa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!beasiswaPick.beasiswaId) return toast.error('Pilih program beasiswa.');
    try {
      await apiClient(`/guru-wali/beasiswa/${studentId}`, { method: 'POST', data: beasiswaPick });
      toast.success('Program beasiswa ditambahkan untuk pendampingan.');
      setBeasiswaPick({ beasiswaId: '', catatanPendampingan: '' });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSavePorto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!portoForm.judul.trim()) return toast.error('Judul karya/prestasi wajib diisi.');
    try {
      let attachmentId: string | undefined;
      if (portoForm.file) {
        const fd = new FormData();
        fd.append('file', portoForm.file);
        fd.append('modul', 'gw_portofolio');
        fd.append('studentId', studentId);
        const up = await apiClient<any>('/guru-wali/attachments/private', { method: 'POST', data: fd });
        attachmentId = up.id;
      }
      await apiClient(`/guru-wali/portofolio/${studentId}`, {
        method: 'POST',
        data: { ...portoForm, attachmentId },
      });
      toast.success('Item portofolio ditambahkan.');
      setPortoForm({ kategori: 'karya_proyek', judul: '', penyelenggara: '', tingkat: 'Madrasah/Kabupaten', tahun: '2026', deskripsi: '', file: null });
      loadAll();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const stu = data?.student;

  return (
    <div className="mp-mobile-drawer-overlay fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-4xl h-full bg-white dark:bg-[#111] shadow-2xl border-l border-gray-200 dark:border-[#262626] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-[#222] bg-gradient-to-r from-indigo-600/10 via-teal-600/10 to-emerald-500/5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 overflow-hidden font-bold">
              {stu?.photoUrl ? (
                <img src={stu.photoUrl.startsWith('/') ? `${SERVER_BASE}${stu.photoUrl}` : stu.photoUrl} alt={stu.fullName} className="w-full h-full object-cover" />
              ) : (
                <User size={22} />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-gray-900 dark:text-white truncate">{stu?.fullName || 'Profil Murid 360° Guru Wali'}</h2>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300 text-[10px] font-bold">
                  {stu?.className || '-'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                  <Lock size={10} /> Rahasia BK Terkunci
                </span>
              </div>
              {stu && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  NISN {stu.nisn} • NIS {stu.nis || '-'} • Wali Kelas: {stu.waliKelasNama || '-'}
                </p>
              )}
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-[#222]" aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        {/* 7 Tabs Navigation */}
        <div className="px-4 py-2 border-b border-gray-100 dark:border-[#222] bg-gray-50/70 dark:bg-[#161616] flex gap-1.5 overflow-x-auto">
          {[
            { id: 'ringkas', label: '1. Ringkasan', icon: User },
            { id: 'potensi', label: '2. Potensi & Token', icon: Sparkles },
            { id: 'jurnal', label: '3. Jurnal', icon: NotebookPen },
            { id: 'pdp', label: '4. Target PDP', icon: Target },
            { id: 'studi', label: '5. Rencana Studi & Kompas', icon: Compass },
            { id: 'kesiapan', label: '6. Kesiapan & Ortu', icon: CheckSquare },
            { id: 'portofolio', label: '7. Portofolio', icon: Award },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as TabKey)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                  tab === t.id ? 'bg-teal-700 text-white shadow-xs' : 'bg-white dark:bg-[#222] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-[#303030]'
                }`}
              >
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && <div className="text-center py-12 text-sm text-gray-500">Memuat Profil Murid 360°...</div>}

          {!loading && data && (
            <>
              {/* TAB 1: RINGKASAN */}
              {tab === 'ringkas' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900">
                      <span className="text-[11px] font-semibold text-emerald-700">Kehadiran Aktual</span>
                      <div className="text-xl font-extrabold text-emerald-800 dark:text-emerald-300 mt-0.5">{data.ringkasanKehadiran?.hadirPct ?? 100}%</div>
                    </div>
                    <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/20 border border-teal-200/70 dark:border-teal-900">
                      <span className="text-[11px] font-semibold text-teal-700">Apresiasi Kebaikan</span>
                      <div className="text-xl font-extrabold text-teal-800 dark:text-teal-300 mt-0.5">+{data.apresiasiDanDisiplin?.poinApresiasi ?? 0}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900">
                      <span className="text-[11px] font-semibold text-indigo-700">Target PDP Aktif</span>
                      <div className="text-xl font-extrabold text-indigo-800 dark:text-indigo-300 mt-0.5">{(data.targetsPdp || []).length}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900">
                      <span className="text-[11px] font-semibold text-blue-700">Jurnal Pendampingan</span>
                      <div className="text-xl font-extrabold text-blue-800 dark:text-blue-300 mt-0.5">{(data.jurnalPendampingan || []).length}</div>
                    </div>
                  </div>

                  {/* Contacts */}
                  <div className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525] bg-gray-50/70 dark:bg-[#171717]">
                    <h4 className="text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 mb-2">
                      <Phone size={13} className="text-teal-600" /> Kontak Orang Tua / Wali
                    </h4>
                    {(data.kontakOrtu || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Kontak orang tua belum tercatat.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {data.kontakOrtu.map((c: any, idx: number) => (
                          <div key={idx} className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#222] border border-gray-200 dark:border-[#333] text-xs">
                            <span className="font-semibold capitalize">{c.type}:</span> {c.name} {c.phone ? `• ${c.phone}` : ''}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Public BK Status & Psikotes Summary (Strictly NO confidential BK session texts) */}
                  <div className="p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-2">
                    <h4 className="text-xs font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                      <Lock size={13} /> Status Koordinasi Unit BK &amp; Ringkasan Minat (Non-Raw)
                    </h4>
                    {(data.statusBkPublik || []).length === 0 ? (
                      <p className="text-xs text-gray-500">Tidak ada tiket rujukan BK aktif.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.statusBkPublik.map((b: any) => (
                          <div key={b.id} className="p-2.5 rounded-lg bg-white dark:bg-[#1a1a1a] text-xs flex justify-between gap-2">
                            <div>
                              <span className="font-bold">{b.judulKasusUmum}</span>
                              <p className="text-[11px] text-gray-500">{b.statusKoordinasiPublik || 'Dalam koordinasi Guru BK'}</p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold h-fit uppercase">{b.status}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(data.ringkasanPsikotesNonRaw || []).map((ps: any) => (
                      <div key={ps.id} className="p-2.5 rounded-lg bg-white dark:bg-[#1a1a1a] text-xs">
                        <strong>Hasil Minat BK ({ps.tanggalTes}):</strong> Gaya Belajar: {ps.gayaBelajar || '-'} • RIASEC: {ps.riasecKode || '-'} • Bakat: {ps.bakatUtama || '-'}
                      </div>
                    ))}
                  </div>

                  {/* Ekskul & P5 */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525]">
                      <h4 className="text-xs font-bold mb-2">Ekstrakurikuler ({(data.ekstrakurikuler || []).length})</h4>
                      {(data.ekstrakurikuler || []).slice(0, 5).map((e: any) => (
                        <div key={e.id} className="text-xs py-1 border-b border-gray-100 dark:border-[#222] last:border-none">
                          <strong>{e.activityName}</strong> • {e.predicate || '-'} ({e.academicYear || ''})
                        </div>
                      ))}
                      {(data.ekstrakurikuler || []).length === 0 && <p className="text-xs text-gray-400">Belum tercatat di Buku Induk.</p>}
                    </div>
                    <div className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525]">
                      <h4 className="text-xs font-bold mb-2">Proyek P5 / Kokurikuler ({(data.p5 || []).length})</h4>
                      {(data.p5 || []).slice(0, 5).map((p: any) => (
                        <div key={p.id} className="text-xs py-1 border-b border-gray-100 dark:border-[#222] last:border-none">
                          <strong>{p.theme || p.projectTitle}</strong>
                        </div>
                      ))}
                      {(data.p5 || []).length === 0 && <p className="text-xs text-gray-400">Belum tercatat di Buku Induk.</p>}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: POTENSI & TOKEN OPSI A */}
              {tab === 'potensi' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/60 dark:bg-amber-950/20 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs">
                      <strong>Akses Pengisian Mandiri Murid (Opsi A — Tanpa Login):</strong>
                      <p className="text-gray-600 dark:text-gray-400 mt-0.5">Terbitkan kode token 7 hari agar murid dapat mengisi refleksi potensi &amp; rencana studi di <code>/guru-wali-mandiri</code> dengan NISN + Tanggal Lahir.</p>
                      {issuedTokenInfo && (
                        <div className="mt-2 p-2 rounded-lg bg-white dark:bg-[#1a1a1a] border border-amber-300 flex items-center gap-2 font-mono text-sm font-extrabold text-amber-800 dark:text-amber-300">
                          <KeyRound size={15} /> {issuedTokenInfo.token}
                          <button type="button" onClick={() => { navigator.clipboard?.writeText(issuedTokenInfo.token); toast.success('Token disalin!'); }} className="ml-auto text-xs font-sans underline">Salin</button>
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={handleIssueToken} className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0 hover:bg-amber-700">
                      + Terbitkan Token (7 Hari)
                    </button>
                  </div>

                  <form onSubmit={handleSaveProfil} className="space-y-3 p-4 rounded-xl border border-gray-200 dark:border-[#252525]">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500">Profil Minat, Potensi &amp; Observasi Non-Label</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="font-bold">Mapel Paling Diminati (pisahkan koma)</label>
                        <input value={profilForm.mapelDiminatiText || ''} onChange={(e) => setProfilForm({ ...profilForm, mapelDiminatiText: e.target.value })} placeholder="Matematika, Bahasa Arab, Biologi" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                      <div>
                        <label className="font-bold">Mapel yang Dirasa Menantang</label>
                        <input value={profilForm.mapelSulitText || ''} onChange={(e) => setProfilForm({ ...profilForm, mapelSulitText: e.target.value })} placeholder="Fisika, Ekonomi" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                      <div>
                        <label className="font-bold">Hobi &amp; Minat Kreatif</label>
                        <input value={profilForm.hobiAktivitas || ''} onChange={(e) => setProfilForm({ ...profilForm, hobiAktivitas: e.target.value })} placeholder="Kaligrafi, Desain Grafis, Debat" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                      <div>
                        <label className="font-bold">Keterampilan Dimiliki (pisahkan koma)</label>
                        <input value={profilForm.keterampilanText || ''} onChange={(e) => setProfilForm({ ...profilForm, keterampilanText: e.target.value })} placeholder="Public Speaking, Excel, Tahfiz" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                      <div>
                        <label className="font-bold">Pengalaman Organisasi</label>
                        <input value={profilForm.organisasiText || ''} onChange={(e) => setProfilForm({ ...profilForm, organisasiText: e.target.value })} placeholder="OSIM, Rohis, Pramuka" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                      <div>
                        <label className="font-bold">Cita-Cita / Karier Impian</label>
                        <input value={profilForm.citaCita || ''} onChange={(e) => setProfilForm({ ...profilForm, citaCita: e.target.value })} placeholder="Dokter / Guru PAI / Pengusaha" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      </div>
                    </div>
                    <div className="text-xs">
                      <label className="font-bold">Kegiatan Sosial &amp; Keagamaan (Panca Cinta KBC)</label>
                      <input value={profilForm.kegiatanSosialKeagamaan || ''} onChange={(e) => setProfilForm({ ...profilForm, kegiatanSosialKeagamaan: e.target.value })} placeholder="Remaja masjid, kegiatan bakti sosial madrasah" className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <div className="text-xs">
                      <label className="font-bold">Refleksi / Aspirasi Murid</label>
                      <textarea rows={2} value={profilForm.refleksiMurid || ''} onChange={(e) => setProfilForm({ ...profilForm, refleksiMurid: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <div className="text-xs">
                      <label className="font-bold">Catatan Observasi &amp; Apresiasi Guru Wali (Bebas Label Negatif)</label>
                      <textarea rows={2} value={profilForm.catatanObservasiGw || ''} onChange={(e) => setProfilForm({ ...profilForm, catatanObservasiGw: e.target.value })} className="mt-1 w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
                      Simpan Profil Potensi &amp; Minat
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 3: JURNAL */}
              {tab === 'jurnal' && (
                <div className="space-y-4">
                  <form onSubmit={handleSaveJurnal} className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-3 text-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="font-bold uppercase tracking-wider text-gray-500">Catat Jurnal Pendampingan (Auto-Sync LKH jika Selesai)</h4>
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold text-[11px] inline-flex items-center gap-1">
                        <ShieldAlert size={11} /> Kronologi psikologis/trauma berat wajib dirujuk ke BK
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input type="date" value={jurnalForm.tanggal} onChange={(e) => setJurnalForm({ ...jurnalForm, tanggal: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" required />
                      <select value={jurnalForm.metodePertemuan} onChange={(e) => setJurnalForm({ ...jurnalForm, metodePertemuan: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="tatap_muka">Tatap Muka Individual</option>
                        <option value="kelompok">Diskusi Kelompok Kecil</option>
                        <option value="daring">Daring / Online</option>
                        <option value="koordinasi_ortu">Koordinasi Orang Tua</option>
                      </select>
                      <select value={jurnalForm.statusPenyelesaian} onChange={(e) => setJurnalForm({ ...jurnalForm, statusPenyelesaian: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="selesai">Selesai (+ Auto Draf LKH)</option>
                        <option value="berjalan">Sedang Berjalan</option>
                        <option value="terjadwal">Terjadwal</option>
                      </select>
                    </div>
                    <input value={jurnalForm.topikPembahasan} onChange={(e) => setJurnalForm({ ...jurnalForm, topikPembahasan: e.target.value })} placeholder="Topik pembahasan pendampingan..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" required />
                    <input value={jurnalForm.halPositif} onChange={(e) => setJurnalForm({ ...jurnalForm, halPositif: e.target.value })} placeholder="Hal positif yang ditemukan pada murid (Wajib diisi)..." className="w-full px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/10" required />
                    <textarea rows={2} value={jurnalForm.kondisiPerkembangan} onChange={(e) => setJurnalForm({ ...jurnalForm, kondisiPerkembangan: e.target.value })} placeholder="Kondisi perkembangan, kendala umum & kesepakatan bersama murid..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input value={jurnalForm.rencanaTindakLanjut} onChange={(e) => setJurnalForm({ ...jurnalForm, rencanaTindakLanjut: e.target.value })} placeholder="Rencana tindak lanjut..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      <input type="date" value={jurnalForm.jadwalPertemuanBerikutnya} onChange={(e) => setJurnalForm({ ...jurnalForm, jadwalPertemuanBerikutnya: e.target.value })} title="Jadwal Pertemuan Berikutnya" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <div className="flex flex-wrap gap-4 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={jurnalForm.bagikanRingkasanOrtu} onChange={(e) => setJurnalForm({ ...jurnalForm, bagikanRingkasanOrtu: e.target.checked })} />
                        Bagikan ringkasan aman ke Portal Orang Tua
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-indigo-700 dark:text-indigo-300 font-semibold">
                        <input type="checkbox" checked={jurnalForm.rujukBk} onChange={(e) => setJurnalForm({ ...jurnalForm, rujukBk: e.target.checked })} />
                        Buat tiket rujukan umum ke Guru BK
                      </label>
                    </div>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800 inline-flex items-center gap-1.5">
                      <Send size={13} /> Simpan Jurnal Pendampingan
                    </button>
                  </form>

                  <div className="space-y-2">
                    {(data.jurnalPendampingan || []).map((j: any) => (
                      <div key={j.id} className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525] text-xs space-y-1">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="font-bold text-gray-900 dark:text-white">{j.topikPembahasan}</span>
                          <div className="flex items-center gap-1.5">
                            {j.syncedToLkh && <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">Auto-LKH</span>}
                            {j.referralBkKasusId && <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold">Dirujuk BK</span>}
                            <span className="text-gray-400 font-mono">{j.tanggal}</span>
                          </div>
                        </div>
                        <p className="text-emerald-700 dark:text-emerald-400"><strong>Positif:</strong> {j.halPositif}</p>
                        {j.kondisiPerkembangan && <p className="text-gray-600 dark:text-gray-300">{j.kondisiPerkembangan}</p>}
                        {j.rencanaTindakLanjut && <p className="text-gray-500"><strong>Tindak lanjut:</strong> {j.rencanaTindakLanjut}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: TARGET PDP */}
              {tab === 'pdp' && (
                <div className="space-y-4">
                  <form onSubmit={handleCreateTarget} className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-2.5 text-xs">
                    <h4 className="font-bold uppercase tracking-wider text-gray-500">Tambah Target Pengembangan Diri (PDP)</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select value={targetForm.jangka} onChange={(e) => setTargetForm({ ...targetForm, jangka: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="pendek">Jangka Pendek (2-8 Minggu)</option>
                        <option value="menengah">Jangka Menengah (1 Semester)</option>
                        <option value="panjang">Jangka Panjang (X-XII)</option>
                      </select>
                      <select value={targetForm.kategori} onChange={(e) => setTargetForm({ ...targetForm, kategori: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        {(constants?.pdpKategori || []).map((k) => (
                          <option key={k.key} value={k.key}>{k.label}</option>
                        ))}
                      </select>
                      <input type="date" value={targetForm.targetTanggal} onChange={(e) => setTargetForm({ ...targetForm, targetTanggal: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <input value={targetForm.namaTarget} onChange={(e) => setTargetForm({ ...targetForm, namaTarget: e.target.value })} placeholder="Nama target spesifik (mis. Peningkatan Nilai Matematika Wajib)..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" required />
                    <input value={targetForm.targetCapai} onChange={(e) => setTargetForm({ ...targetForm, targetCapai: e.target.value })} placeholder="Indikator keberhasilan / target capaian..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" required />
                    <button type="submit" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 inline-flex items-center gap-1">
                      <Plus size={13} /> Buat Target PDP
                    </button>
                  </form>

                  <div className="space-y-3">
                    {(data.targetsPdp || []).map((t: any) => (
                      <div key={t.id} className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525] text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase mr-1.5">{t.jangka}</span>
                            <strong className="text-sm text-gray-900 dark:text-white">{t.namaTarget}</strong>
                          </div>
                          <span className="font-extrabold text-emerald-700 dark:text-emerald-400">{t.persentaseProgres}% ({t.status})</span>
                        </div>
                        <p className="text-gray-600 dark:text-gray-300"><strong>Capaian:</strong> {t.targetCapai}</p>
                        <div className="w-full h-2 rounded-full bg-gray-100 dark:bg-[#222] overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${t.persentaseProgres}%` }} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={progressUpdate[t.id]?.persentase ?? t.persentaseProgres}
                            onChange={(e) => setProgressUpdate({ ...progressUpdate, [t.id]: { persentase: Number(e.target.value), catatanProgres: progressUpdate[t.id]?.catatanProgres || '' } })}
                            className="w-20 px-2 py-1 rounded border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]"
                          />
                          <input
                            placeholder="Catat kemajuan terbaru..."
                            value={progressUpdate[t.id]?.catatanProgres || ''}
                            onChange={(e) => setProgressUpdate({ ...progressUpdate, [t.id]: { persentase: progressUpdate[t.id]?.persentase ?? t.persentaseProgres, catatanProgres: e.target.value } })}
                            className="flex-1 min-w-[160px] px-2.5 py-1 rounded border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]"
                          />
                          <button type="button" onClick={() => handleLogProgress(t.id, t.persentaseProgres)} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold">
                            Update Progres
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 5: RENCANA STUDI, KOMPAS KESESUAIAN & RIWAYAT */}
              {tab === 'studi' && (
                <div className="space-y-4">
                  {/* Kompas Eksplorasi */}
                  {kompas && (
                    <div className="p-4 rounded-xl border border-teal-200 dark:border-teal-900/50 bg-teal-50/40 dark:bg-teal-950/20 text-xs space-y-2">
                      <h4 className="font-bold text-teal-900 dark:text-teal-300 flex items-center gap-1.5">
                        <Compass size={14} /> Kompas Eksplorasi Kesesuaian Jurusan
                      </h4>
                      <p className="text-[11px] text-gray-600 dark:text-gray-400 italic">{kompas.disclaimerNonStigma}</p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#181818]">
                          <strong className="text-emerald-700">Kekuatan Saat Ini:</strong>
                          <ul className="mt-1 space-y-1">{(kompas.keselarasanKekuatanSaatIni || []).map((x: string, i: number) => <li key={i}>• {x}</li>)}</ul>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#181818]">
                          <strong className="text-amber-700">Area Penguatan:</strong>
                          <ul className="mt-1 space-y-1">{(kompas.areaPenguatanDisarankan || []).map((x: string, i: number) => <li key={i}>• {x}</li>)}</ul>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white dark:bg-[#181818]">
                          <strong className="text-indigo-700">Bahan Diskusi Konsultasi:</strong>
                          <ul className="mt-1 space-y-1">{(kompas.bahanDiskusiKonsultasi || []).map((x: string, i: number) => <li key={i}>• {x}</li>)}</ul>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Form Rencana Studi */}
                  <form onSubmit={handleSaveRencana} className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-3 text-xs">
                    <h4 className="font-bold uppercase tracking-wider text-gray-500">Perencanaan Studi 11 Jalur &amp; Pemetaan Jurusan</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <select value={rencanaForm.prioritasPilihan} onChange={(e) => setRencanaForm({ ...rencanaForm, prioritasPilihan: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="utama">Rencana Utama</option>
                        <option value="alternatif_1">Alternatif 1</option>
                        <option value="alternatif_2">Alternatif 2</option>
                      </select>
                      <select value={rencanaForm.jalurPascaLulus} onChange={(e) => setRencanaForm({ ...rencanaForm, jalurPascaLulus: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        {(constants?.jalurPascaLulus || []).map((j) => <option key={j} value={j}>{j}</option>)}
                      </select>
                      <select value={rencanaForm.kategoriBidangUtama || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, kategoriBidangUtama: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="">-- Rumpun Bidang Jurusan --</option>
                        {(constants?.bidangJurusan || []).map((b) => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select value={rencanaForm.ptProdiId || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, ptProdiId: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="">-- Pilih dari Katalog PT Terdaftar (Opsional) --</option>
                        {catalogPt.map((pt) => <option key={pt.id} value={pt.id}>{pt.namaPt} — {pt.programStudi}</option>)}
                      </select>
                      <select value={rencanaForm.jalurSeleksiId || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, jalurSeleksiId: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="">-- Jalur Seleksi Aktif (Opsional) --</option>
                        {catalogJalur.map((j) => <option key={j.id} value={j.id}>{j.namaJalur}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input value={rencanaForm.namaPtCustom || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, namaPtCustom: e.target.value })} placeholder="Nama PT / Lembaga Tujuan (Teks kustom / Usaha)" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      <input value={rencanaForm.namaProdiMinat || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, namaProdiMinat: e.target.value })} placeholder="Nama Program Studi / Keahlian Diminati" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <select value={rencanaForm.statusTahap || 'eksplorasi'} onChange={(e) => setRencanaForm({ ...rencanaForm, statusTahap: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="belum_menentukan">Belum Menentukan</option>
                        <option value="eksplorasi">Tahap Eksplorasi</option>
                        <option value="rencana_ditetapkan">Rencana Ditetapkan</option>
                        <option value="persiapan_berkas">Persiapan Berkas</option>
                        <option value="proses_seleksi">Proses Seleksi</option>
                        <option value="final_terkonfirmasi">Final Terkonfirmasi (Sinkron PT XII)</option>
                      </select>
                      <input value={rencanaForm.alasanPerubahan || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, alasanPerubahan: e.target.value })} placeholder="Alasan perubahan (tersimpan di linimasa histori)" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <textarea rows={2} value={rencanaForm.catatanKonsultasiGw || ''} onChange={(e) => setRencanaForm({ ...rencanaForm, catatanKonsultasiGw: e.target.value })} placeholder="Catatan konsultasi Guru Wali..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={rencanaForm.bagikanKeOrtu} onChange={(e) => setRencanaForm({ ...rencanaForm, bagikanKeOrtu: e.target.checked })} />
                      Tampilkan di Portal Orang Tua untuk Konfirmasi Keluarga
                    </label>
                    <div>
                      <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800">
                        Simpan Rencana Studi (Simpan Riwayat)
                      </button>
                    </div>
                  </form>

                  {/* Linimasa Riwayat Immutable */}
                  <div className="p-3.5 rounded-xl border border-gray-200 dark:border-[#252525] text-xs space-y-2">
                    <h4 className="font-bold flex items-center gap-1.5"><History size={13} /> Linimasa Riwayat Perubahan Rencana ({riwayatRencana.length})</h4>
                    {riwayatRencana.map((rw) => (
                      <div key={rw.id} className="p-2.5 rounded-lg bg-gray-50 dark:bg-[#171717] flex justify-between gap-2">
                        <div>
                          <div className="font-bold">{rw.snapshotSesudah?.jalurPascaLulus} — {rw.snapshotSesudah?.namaProdiMinat || rw.snapshotSesudah?.kategoriBidangUtama || '-'}</div>
                          <p className="text-gray-500">{rw.alasanPerubahan || '-'}</p>
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">{new Date(rw.createdAt).toLocaleDateString('id-ID')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 6: KESIAPAN XII, BEASISWA & ORTU */}
              {tab === 'kesiapan' && (
                <div className="space-y-4 text-xs">
                  <div className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-2.5">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="font-bold">Checklist Kesiapan Studi Lanjut Kelas XII</h4>
                      <button type="button" onClick={handleInitChecklist} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold">
                        Inisialisasi / Muat Templat Checklist
                      </button>
                    </div>
                    {(data.persiapanStudi || []).length === 0 ? (
                      <p className="text-gray-400">Belum ada butir checklist kesiapan studi. Klik tombol di atas untuk membuat.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.persiapanStudi.map((item: any) => (
                          <div key={item.id} className="p-2.5 rounded-lg bg-gray-50 dark:bg-[#171717] flex items-center justify-between gap-2">
                            <span className={item.status === 'selesai' ? 'line-through text-gray-400' : 'font-medium'}>{item.namaItem}</span>
                            <select
                              value={item.status}
                              onChange={(e) => handleToggleChecklist(item, e.target.value as any)}
                              className="px-2 py-1 rounded border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a] font-bold"
                            >
                              <option value="belum">Belum</option>
                              <option value="proses">Proses</option>
                              <option value="selesai">Selesai</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Beasiswa */}
                  <div className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-2.5">
                    <h4 className="font-bold">Pendampingan Beasiswa</h4>
                    <form onSubmit={handleAddBeasiswa} className="flex flex-wrap gap-2">
                      <select value={beasiswaPick.beasiswaId} onChange={(e) => setBeasiswaPick({ ...beasiswaPick, beasiswaId: e.target.value })} className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="">-- Pilih Katalog Beasiswa --</option>
                        {catalogBeasiswa.map((b) => <option key={b.id} value={b.id}>{b.namaBeasiswa} ({b.penyelenggara})</option>)}
                      </select>
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-teal-700 text-white font-bold">+ Dampingkan</button>
                    </form>
                    {(data.pendampinganBeasiswa || []).map((bs: any) => (
                      <div key={bs.id} className="p-2.5 rounded-lg bg-gray-50 dark:bg-[#171717] flex justify-between">
                        <div>
                          <strong>{bs.namaBeasiswa}</strong> ({bs.penyelenggara})
                          <p className="text-[11px] text-amber-700">Kelayakan awal: {bs.statusKelayakanAwal} (wajib cek syarat resmi)</p>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold h-fit uppercase">{bs.statusPendaftaran}</span>
                      </div>
                    ))}
                  </div>

                  {/* Respon Ortu */}
                  <div className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-2">
                    <h4 className="font-bold">Respon &amp; Konsultasi Orang Tua</h4>
                    {(data.konsultasiOrtu || []).length === 0 ? (
                      <p className="text-gray-400">Orang tua belum mengirimkan tanggapan melalui Portal Orang Tua.</p>
                    ) : (
                      data.konsultasiOrtu.map((k: any) => (
                        <div key={k.id} className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900">
                          <div className="flex justify-between font-bold">
                            <span>{k.jenisAktivitas} • {k.tanggapanStatus}</span>
                            <span className="text-[11px] text-gray-400">{new Date(k.createdAt).toLocaleDateString('id-ID')}</span>
                          </div>
                          {k.masukanOrangTua && <p className="mt-1">Masukan: {k.masukanOrangTua}</p>}
                          {k.dukunganKeluarga && <p className="text-gray-600">Dukungan: {k.dukunganKeluarga}</p>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 7: PORTOFOLIO X-XII */}
              {tab === 'portofolio' && (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h4 className="font-bold">Portofolio Karya, Sertifikat &amp; Prestasi Murid</h4>
                    <button type="button" onClick={() => window.print()} className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-[#333] font-bold inline-flex items-center gap-1.5">
                      <Printer size={13} /> Cetak Ringkasan
                    </button>
                  </div>
                  <form onSubmit={handleSavePorto} className="p-4 rounded-xl border border-gray-200 dark:border-[#252525] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select value={portoForm.kategori} onChange={(e) => setPortoForm({ ...portoForm, kategori: e.target.value })} className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]">
                        <option value="karya_proyek">Karya / Proyek</option>
                        <option value="sertifikat">Sertifikat Pelatihan</option>
                        <option value="prestasi_akademik">Prestasi Akademik</option>
                        <option value="prestasi_nonakademik">Prestasi Non-Akademik</option>
                        <option value="organisasi">Kepemimpinan / Organisasi</option>
                        <option value="keagamaan_sosial">Sosial / Keagamaan</option>
                      </select>
                      <input value={portoForm.penyelenggara} onChange={(e) => setPortoForm({ ...portoForm, penyelenggara: e.target.value })} placeholder="Penyelenggara..." className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                      <input value={portoForm.tahun} onChange={(e) => setPortoForm({ ...portoForm, tahun: e.target.value })} placeholder="Tahun (2026)" className="px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" />
                    </div>
                    <input value={portoForm.judul} onChange={(e) => setPortoForm({ ...portoForm, judul: e.target.value })} placeholder="Judul prestasi / sertifikat / karya..." className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-[#333] bg-white dark:bg-[#0a0a0a]" required />
                    <label className="flex items-center gap-2 text-[11px] text-gray-500">
                      <Upload size={13} /> Lampiran Sertifikat/Bukti Privat (PDF/JPG/PNG, opsional):
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" onChange={(e) => setPortoForm({ ...portoForm, file: e.target.files?.[0] || null })} />
                    </label>
                    <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white font-bold hover:bg-teal-800">+ Tambah ke Portofolio</button>
                  </form>
                  <div className="space-y-2">
                    {(data.portofolio || []).map((p: any) => (
                      <div key={p.id} className="p-3 rounded-xl border border-gray-200 dark:border-[#252525] flex items-center justify-between gap-2">
                        <div>
                          <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-bold uppercase mr-1.5">{p.kategori}</span>
                          <strong>{p.judul}</strong>
                          <p className="text-[11px] text-gray-500 mt-0.5">{p.penyelenggara || '-'} • {p.tahun || ''}</p>
                        </div>
                        {p.attachmentId && (
                          <a href={`${API_BASE_URL}/guru-wali/attachments/private/${p.attachmentId}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded bg-gray-100 dark:bg-[#222] text-xs font-bold">
                            Lampiran
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
