import React, { useCallback, useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { Download, Pencil, Plus, Search, Trash2, UserCheck } from 'lucide-react';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { ArchiveModeBanner } from '../../../components/ArchiveModeBanner';
import { formatDateTime, formatRp, KomiteAccessProfile, sourceLabel, STATUS_BADGE_MAP } from '../types';

interface Props {
  mode: 'tagihan' | 'detail_siswa';
  access: KomiteAccessProfile;
  classes: any[];
  students: any[];
  academicYears: any[];
  selectedStudentId: string;
  onSelectStudent: (id: string) => void;
  onNavigateTab: (tab: string, studentId?: string) => void;
  onOpenReceipt: (txId: string) => void;
}

export const KomiteTagihanDetailView: React.FC<Props> = ({
  mode,
  access,
  classes,
  students,
  academicYears,
  selectedStudentId,
  onSelectStudent,
  onNavigateTab,
  onOpenReceipt,
}) => {
  const { viewingPeriod, isArchiveView, isYearFullyLocked, isYearSystemActive, resetToSystemActive } = useAcademicPeriod();
  const [kategoriTab, setKategoriTab] = useState<'DSPT' | 'SPP' | 'DAFTAR_ULANG'>('DSPT');
  const [bills, setBills] = useState<any[]>([]);
  const [tarifList, setTarifList] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [ayFilter, setAyFilter] = useState(viewingPeriod?.academicYearId || '');

  useEffect(() => {
    if (viewingPeriod?.academicYearId) {
      setAyFilter(viewingPeriod.academicYearId);
    }
  }, [viewingPeriod?.academicYearId]);

  const targetAyId = ayFilter || viewingPeriod?.academicYearId || '';
  const isTargetYearLocked = isYearFullyLocked(targetAyId);
  const isTargetYearArchive = Boolean(targetAyId && !isYearSystemActive(targetAyId));

  // Modal buat tagihan / tarif
  const [showGenModal, setShowGenModal] = useState(false);
  const [stuGenSearch, setStuGenSearch] = useState('');
  const [detailStuSearch, setDetailStuSearch] = useState('');
  const [genForm, setGenForm] = useState({
    academicYearId: academicYears.find((y) => y.isActive)?.id || academicYears[0]?.id || '',
    kategori: 'DSPT' as 'DSPT' | 'SPP' | 'DAFTAR_ULANG',
    jenisSub: 'DSPT',
    periodeKode: 'ANGKATAN-2026',
    periodeUrut: 202607,
    labelTagihan: 'DSPT Angkatan 2026',
    nominalAwal: 1200000,
    classId: '',
    studentId: '',
    tarifId: '',
    angkatanKode: '2026',
    simpanSebagaiTarif: true,
  });

  // Modals Edit Tagihan, Mutasi, & Edit Tarif
  const [editingBill, setEditingBill] = useState<any | null>(null);
  const [editBillForm, setEditBillForm] = useState({ labelTagihan: '', nominalAwal: 0, nominalDiskon: 0 });
  const [mutasiBill, setMutasiBill] = useState<any | null>(null);
  const [mutasiReason, setMutasiReason] = useState('Mutasi keluar / lulus');
  const [editingTarif, setEditingTarif] = useState<any | null>(null);
  const [editTarifForm, setEditTarifForm] = useState({ namaTarif: '', nominalDefault: 0, angkatanKode: '' });

  // Student Detail state
  const [stuDetail, setStuDetail] = useState<any>(null);

  const loadTagihan = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set('kategori', kategoriTab);
      if (ayFilter) p.set('academicYearId', ayFilter);
      if (classFilter !== 'ALL') p.set('classId', classFilter);
      if (statusFilter !== 'ALL') p.set('status', statusFilter);
      if (search.trim()) p.set('search', search.trim());
      const [bData, tData] = await Promise.all([
        apiClient<any[]>(`/komite/tagihan?${p.toString()}`),
        apiClient<any[]>(`/komite/tarif`).catch(() => []),
      ]);
      setBills(bData || []);
      setTarifList(tData || []);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat daftar tagihan');
    } finally {
      setLoading(false);
    }
  }, [kategoriTab, ayFilter, classFilter, statusFilter, search]);

  const loadStudentDetail = useCallback(async () => {
    const sid = selectedStudentId || students[0]?.id;
    if (!sid) return;
    setLoading(true);
    try {
      const res = await apiClient(`/komite/students/${sid}`);
      setStuDetail(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat detail tagihan siswa');
      setStuDetail(null);
    } finally {
      setLoading(false);
    }
  }, [selectedStudentId, students]);

  useEffect(() => {
    if (mode === 'tagihan') loadTagihan();
    else loadStudentDetail();
  }, [mode, loadTagihan, loadStudentDetail]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let createdTarifId: string | null = genForm.tarifId || null;
      if (genForm.simpanSebagaiTarif && genForm.academicYearId && !createdTarifId) {
        try {
          const tRes = await apiClient<any>('/komite/tarif', {
            method: 'POST',
            data: {
              kategori: genForm.kategori,
              namaTarif: genForm.labelTagihan,
              academicYearId: genForm.academicYearId,
              angkatanKode: genForm.kategori === 'DSPT' ? genForm.angkatanKode : null,
              nominalDefault: Number(genForm.nominalAwal),
            },
          });
          if (tRes?.id) createdTarifId = tRes.id;
        } catch (tErr: any) {
          toast.warning(`Tagihan tetap dibuat, namun gagal menyimpan acuan tarif: ${tErr.message || 'error'}`);
        }
      }
      const res = await apiClient<any>('/komite/tagihan/generate', {
        method: 'POST',
        data: {
          ...genForm,
          nominalAwal: Number(genForm.nominalAwal),
          periodeUrut: Number(genForm.periodeUrut),
          classId: genForm.studentId ? null : (genForm.classId || null),
          studentId: genForm.studentId || null,
          tarifId: createdTarifId,
        },
      });
      toast.success(`Berhasil membuat ${res.createdCount} item tagihan baru.`);
      setShowGenModal(false);
      loadTagihan();
    } catch (err: any) {
      toast.error(err.message || 'Gagal membuat tagihan');
    }
  };

  const handleSaveEditBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBill) return;
    try {
      await apiClient(`/komite/tagihan/${editingBill.id}`, {
        method: 'PUT',
        data: {
          labelTagihan: editBillForm.labelTagihan,
          nominalAwal: Number(editBillForm.nominalAwal),
          nominalDiskon: Number(editBillForm.nominalDiskon),
        },
      });
      toast.success('Perubahan tagihan siswa disimpan.');
      setEditingBill(null);
      if (mode === 'tagihan') loadTagihan();
      else loadStudentDetail();
    } catch (err: any) {
      toast.error(err.message || 'Gagal mengubah tagihan');
    }
  };

  const handleConfirmMutasi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mutasiBill) return;
    try {
      await apiClient(`/komite/tagihan/${mutasiBill.id}`, {
        method: 'PUT',
        data: { status: 'nonaktif_mutasi', nonaktifAlasan: mutasiReason.trim() || 'Mutasi keluar / lulus' },
      });
      toast.success('Tagihan dinonaktifkan.');
      setMutasiBill(null);
      if (mode === 'tagihan') loadTagihan();
      else loadStudentDetail();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menonaktifkan tagihan');
    }
  };

  const handleSaveEditTarif = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarif) return;
    try {
      await apiClient(`/komite/tarif/${editingTarif.id}`, {
        method: 'PUT',
        data: {
          namaTarif: editTarifForm.namaTarif,
          nominalDefault: Number(editTarifForm.nominalDefault),
          angkatanKode: editTarifForm.angkatanKode || null,
        },
      });
      toast.success('Acuan tarif master diperbarui.');
      setEditingTarif(null);
      loadTagihan();
    } catch (err: any) {
      toast.error(err.message || 'Gagal memperbarui tarif');
    }
  };

  const handleDeleteTarif = async (tf: any) => {
    if (!window.confirm(`Hapus acuan tarif master "${tf.namaTarif}"? Tagihan siswa yang sudah terbit tetap aman.`)) return;
    try {
      await apiClient(`/komite/tarif/${tf.id}`, { method: 'DELETE' });
      toast.success('Tarif master dihapus.');
      loadTagihan();
    } catch (err: any) {
      toast.error(err.message || 'Gagal menghapus tarif');
    }
  };

  const openModalFromTarif = (tf: any) => {
    setGenForm((f) => ({
      ...f,
      academicYearId: tf.academicYearId || f.academicYearId,
      kategori: tf.kategori,
      jenisSub: tf.kategori === 'SPP' ? 'SPP_BERJALAN' : tf.kategori,
      labelTagihan: tf.namaTarif,
      nominalAwal: tf.nominalDefault,
      angkatanKode: tf.angkatanKode || f.angkatanKode,
      tarifId: tf.id,
      simpanSebagaiTarif: false,
    }));
    setShowGenModal(true);
  };

  const handleExportExcel = () => {
    const rows = bills.map((b) => ({
      NIS: b.nis || '-',
      Nama: b.studentName,
      Kelas: b.className || '-',
      Kategori: b.kategori,
      Label: b.labelTagihan,
      'Tahun Pelajaran': b.tahunAjaran || '-',
      Netto: b.nominalNetto,
      Terbayar: b.nominalTerbayar,
      Sisa: b.sisaTagihan,
      Status: STATUS_BADGE_MAP[b.status]?.label || b.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Tagihan_${kategoriTab}`);
    XLSX.writeFile(wb, `Tagihan_${kategoriTab}_Komite.xlsx`);
    toast.success('File Excel tagihan diunduh.');
  };

  if (mode === 'detail_siswa') {
    const dsptBills = (stuDetail?.bills || []).filter((b: any) => b.kategori === 'DSPT');
    const sppBills = (stuDetail?.bills || []).filter((b: any) => b.kategori === 'SPP');
    const duBills = (stuDetail?.bills || []).filter((b: any) => b.kategori === 'DAFTAR_ULANG');
    const dq = detailStuSearch.trim().toLowerCase();
    const filteredDetailStudents = dq
      ? students.filter(
          (st) =>
            (st.fullName || '').toLowerCase().includes(dq) ||
            (st.nis || '').toLowerCase().includes(dq) ||
            (st.nisn || '').toLowerCase().includes(dq) ||
            (st.className || '').toLowerCase().includes(dq)
        )
      : students;

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Detail Siswa &amp; Tagihan Komite</h2>
            <p className="text-xs text-gray-500">Terhubung ke `student_profiles` &amp; `classes` MandaApp tanpa duplikasi data.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-3 text-gray-400" />
              <input
                type="search"
                value={detailStuSearch}
                onChange={(e) => setDetailStuSearch(e.target.value)}
                placeholder="Cari siswa / NIS..."
                className="min-h-[40px] pl-8 pr-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs"
              />
            </div>
            <select
              value={selectedStudentId || filteredDetailStudents[0]?.id || ''}
              onChange={(e) => onSelectStudent(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-sm font-semibold max-w-full"
            >
              {filteredDetailStudents.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.className || '-'} &bull; NIS {st.nis || st.nisn})
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading || !stuDetail ? (
          <div className="p-6 text-center text-sm text-gray-500">Memuat profil keuangan siswa...</div>
        ) : (
          <>
            <div className="rounded-2xl p-4 bg-gradient-to-br from-emerald-50 to-white dark:from-[#182921] dark:to-[#121D18] border border-emerald-200 dark:border-[#273B31] flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-base">
                  {(stuDetail.student.fullName || 'S').slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-gray-900 dark:text-white">{stuDetail.student.fullName}</h3>
                  <div className="text-xs text-gray-600 dark:text-gray-300">
                    NIS {stuDetail.student.nis || '-'} &bull; NISN {stuDetail.student.nisn} &bull; Kelas <b>{stuDetail.classInfo?.name || stuDetail.student.className || '-'}</b>
                  </div>
                  <div className="text-xs text-gray-500">Wali Kelas: <b>{stuDetail.classInfo?.waliName || '-'}</b></div>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs text-gray-500">Total Sisa Tagihan Aktif</div>
                <div className="text-2xl font-black text-red-600 tabular-nums">{formatRp(stuDetail.summary.totalSisa)}</div>
                <div className="flex flex-wrap gap-2 mt-2 sm:justify-end">
                  {access.canKasir && (
                    <button
                      onClick={() => onNavigateTab('kasir', stuDetail.student.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      Bayar via Kasir
                    </button>
                  )}
                  {access.canWaliPay && (
                    <button
                      onClick={() => onNavigateTab('wali_form', stuDetail.student.id)}
                      className="min-h-[38px] px-3 rounded-xl bg-amber-600 text-white text-xs font-bold"
                    >
                      Catat via Wali Kelas
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {[
                { title: 'A. DSPT (Tetap per Angkatan)', list: dsptBills },
                { title: 'B. SPP & Tunggakan (FIFO)', list: sppBills },
                { title: 'C. Daftar Ulang', list: duBills },
              ].map((grp) => (
                <div key={grp.title} className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-2.5">
                  <strong className="text-xs uppercase tracking-wide text-gray-500 block">{grp.title}</strong>
                  {grp.list.length === 0 ? (
                    <p className="text-xs text-gray-400">Tidak ada item.</p>
                  ) : (
                    grp.list.map((b: any) => {
                      const st = STATUS_BADGE_MAP[b.status] || { label: b.status, cls: 'bg-gray-100 text-gray-700' };
                      return (
                        <div key={b.id} className="p-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.02] border border-gray-100 dark:border-[#273B31] flex justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold">{b.labelTagihan}</div>
                            <div className="text-gray-500">Terbayar: {formatRp(b.nominalTerbayar)}{b.nominalDiskon > 0 ? ` • Diskon ${formatRp(b.nominalDiskon)}` : ''}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className={`font-extrabold tabular-nums ${b.sisaTagihan > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                              {formatRp(b.sisaTagihan)}
                            </div>
                            <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>{st.label}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
            </div>

            <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm">
              <strong className="text-sm block mb-3">Riwayat Transaksi Siswa Ini</strong>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left min-w-[540px]">
                  <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
                    <tr>
                      <th className="py-2 px-3">No. Transaksi</th>
                      <th className="py-2 px-3">Tanggal</th>
                      <th className="py-2 px-3">Jalur &amp; Metode</th>
                      <th className="py-2 px-3 text-right">Nominal</th>
                      <th className="py-2 px-3">Status</th>
                      <th className="py-2 px-3">Kuitansi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
                    {(stuDetail.transactions || []).map((t: any) => (
                      <tr key={t.id}>
                        <td className="py-2 px-3 font-mono font-bold">{t.nomorTransaksi}</td>
                        <td className="py-2 px-3">{formatDateTime(t.tanggalTransaksi)}</td>
                        <td className="py-2 px-3">{sourceLabel(t.sumberPenerimaan)} ({t.metodePembayaran})</td>
                        <td className="py-2 px-3 text-right tabular-nums font-bold">{formatRp(t.totalBayar)}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_BADGE_MAP[t.statusPembayaran]?.cls || 'bg-gray-100'}`}>
                            {STATUS_BADGE_MAP[t.statusPembayaran]?.label || t.statusPembayaran}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          {t.kuitansiActive ? (
                            <button onClick={() => onOpenReceipt(t.id)} className="text-emerald-700 font-bold hover:underline">
                              Cetak ({t.kuitansiNomor})
                            </button>
                          ) : (
                            <span className="text-gray-400">Terkunci</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  const totNetto = bills.filter((b) => b.status !== 'nonaktif_mutasi').reduce((s, b) => s + b.nominalNetto, 0);
  const totTerbayar = bills.filter((b) => b.status !== 'nonaktif_mutasi').reduce((s, b) => s + b.nominalTerbayar, 0);
  const totSisa = bills.filter((b) => b.status !== 'nonaktif_mutasi').reduce((s, b) => s + b.sisaTagihan, 0);

  return (
    <div className="space-y-4">
      {(isTargetYearLocked || isTargetYearArchive || isArchiveView) && (
        <ArchiveModeBanner
          isArchiveView={isTargetYearArchive || isArchiveView}
          isLocked={isTargetYearLocked}
          tahunAjaran={academicYears.find((y) => y.id === targetAyId)?.tahunAjaran || viewingPeriod?.tahunAjaran}
          semesterLabel=""
          customMessage={
            isTargetYearLocked
              ? 'Tahun pelajaran ini telah dikunci penuh. Pembuatan tagihan/tarif baru dan edit tagihan dinonaktifkan, namun pelunasan tunggakan melalui Kasir/Wali tetap diizinkan.'
              : 'Menampilkan daftar tagihan periode non-aktif/arsip. Pembayaran tunggakan siswa melalui menu Kasir atau Wali Kelas tetap berjalan normal.'
          }
          onResetToActive={() => {
            resetToSystemActive();
            setAyFilter('');
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">Tagihan DSPT &amp; SPP</h2>
          <p className="text-xs text-gray-500">
            DSPT tetap per angkatan; SPP terurut kronologis wajib dibayar berurutan dari bulan terlama (FIFO).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {access.canManageTagihan && (
            <button
              onClick={() => {
                setGenForm((f) => ({ ...f, tarifId: '', simpanSebagaiTarif: true }));
                setShowGenModal(true);
              }}
              disabled={isTargetYearLocked}
              className="min-h-[42px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 disabled:pointer-events-none"
            >
              <Plus size={15} /> Buat Tagihan / Tarif
            </button>
          )}
          {access.canExport && (
            <button
              onClick={handleExportExcel}
              className="min-h-[42px] px-3.5 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download size={15} /> Export Excel
            </button>
          )}
        </div>
      </div>

      {/* Tabs Pemisah Mutlak DSPT vs SPP vs Daftar Ulang */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-[#182921]">
        {[
          { k: 'DSPT' as const, lbl: 'DSPT (Angkatan)' },
          { k: 'SPP' as const, lbl: 'SPP & Tunggakan' },
          { k: 'DAFTAR_ULANG' as const, lbl: 'Daftar Ulang' },
        ].map((t) => (
          <button
            key={t.k}
            onClick={() => setKategoriTab(t.k)}
            className={`min-h-[40px] rounded-xl text-xs font-bold transition-all ${
              kategoriTab === t.k ? 'bg-white dark:bg-[#121D18] text-emerald-700 shadow-sm' : 'text-gray-600 dark:text-gray-400'
            }`}
          >
            {t.lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
          <span className="text-xs text-gray-500">Total Tagihan ({kategoriTab})</span>
          <div className="text-lg font-extrabold tabular-nums mt-0.5">{formatRp(totNetto)}</div>
        </div>
        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
          <span className="text-xs text-gray-500">Sudah Terbayar</span>
          <div className="text-lg font-extrabold tabular-nums text-emerald-600 mt-0.5">{formatRp(totTerbayar)}</div>
        </div>
        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
          <span className="text-xs text-gray-500">Sisa Tunggakan Aktif</span>
          <div className="text-lg font-extrabold tabular-nums text-red-600 mt-0.5">{formatRp(totSisa)}</div>
        </div>
      </div>

      <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31] shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-3 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama / NIS / label..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-transparent text-xs"
            />
          </div>
          <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
            {(access.hasGlobalScope || classes.length > 1) && (
              <option value="ALL">{access.hasGlobalScope ? 'Semua Kelas' : 'Semua Kelas Binaan'}</option>
            )}
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
            <option value="ALL">Semua Status</option>
            <option value="belum_lunas">Belum Lunas</option>
            <option value="sebagian">Sebagian</option>
            <option value="lunas">Lunas</option>
            <option value="nonaktif_mutasi">Nonaktif (Mutasi)</option>
          </select>
          <select value={ayFilter} onChange={(e) => setAyFilter(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] text-xs">
            <option value="">Semua Th. Pelajaran</option>
            {academicYears.map((y) => <option key={y.id} value={y.id}>TP {y.tahunAjaran}</option>)}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left min-w-[680px]">
            <thead className="bg-gray-50 dark:bg-[#182921] text-gray-500 uppercase">
              <tr>
                <th className="py-2.5 px-3">Siswa &amp; NIS</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">Label Tagihan</th>
                <th className="py-2.5 px-3 text-right">Netto</th>
                <th className="py-2.5 px-3 text-right">Terbayar</th>
                <th className="py-2.5 px-3 text-right">Sisa</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-[#273B31]">
              {loading ? (
                <tr><td colSpan={8} className="py-6 text-center text-gray-400">Memuat data tagihan...</td></tr>
              ) : bills.length === 0 ? (
                <tr><td colSpan={8} className="py-6 text-center text-gray-400">Belum ada data tagihan pada kategori ini.</td></tr>
              ) : (
                bills.map((b) => {
                  const st = STATUS_BADGE_MAP[b.status] || { label: b.status, cls: 'bg-gray-100' };
                  return (
                    <tr key={b.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-bold">{b.studentName}</div>
                        <div className="text-[11px] text-gray-500">NIS {b.nis || b.nisn}</div>
                      </td>
                      <td className="py-2.5 px-3">{b.className || '-'}</td>
                      <td className="py-2.5 px-3">
                        <div>{b.labelTagihan}</div>
                        <div className="text-[10px] text-gray-400">{b.periodeKode} &bull; {b.tahunAjaran || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{formatRp(b.nominalNetto)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-emerald-600">{formatRp(b.nominalTerbayar)}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums font-bold text-red-600">{formatRp(b.sisaTagihan)}</td>
                      <td className="py-2.5 px-3"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.cls}`}>{st.label}</span></td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => { onSelectStudent(b.studentId); onNavigateTab('detail_siswa', b.studentId); }}
                            className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
                          >
                            <UserCheck size={13} /> Detail
                          </button>
                          {access.canManageTagihan && b.status !== 'nonaktif_mutasi' && !isYearFullyLocked(b.academicYearId) && (
                            <>
                              <button
                                onClick={() => {
                                  setEditingBill(b);
                                  setEditBillForm({
                                    labelTagihan: b.labelTagihan,
                                    nominalAwal: b.nominalAwal,
                                    nominalDiskon: b.nominalDiskon,
                                  });
                                }}
                                className="text-sky-600 hover:underline text-[11px] font-bold inline-flex items-center gap-0.5"
                              >
                                <Pencil size={11} /> Edit
                              </button>
                              {b.sisaTagihan > 0 && (
                                <button
                                  onClick={() => { setMutasiBill(b); setMutasiReason('Mutasi keluar / lulus'); }}
                                  className="text-gray-500 hover:text-red-600 text-[11px]"
                                >
                                  Mutasi
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {tarifList.length > 0 && (
        <div className="rounded-2xl p-4 bg-white dark:bg-[#121D18] border border-gray-200 dark:border-[#273B31]">
          <strong className="text-xs uppercase tracking-wide text-gray-500 block mb-2">Acuan Tarif Master Tersimpan</strong>
          <div className="flex flex-wrap gap-2">
            {tarifList.map((tf) => (
              <div key={tf.id} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#273B31] text-xs bg-gray-50 dark:bg-white/[0.02] flex items-center gap-2">
                <div>
                  <span className="font-bold">[{tf.kategori}] {tf.namaTarif}</span> &mdash; <b className="text-emerald-700">{formatRp(tf.nominalDefault)}</b>
                  {tf.angkatanKode && <span className="ml-1 text-[10px] text-gray-500">(Angkatan {tf.angkatanKode})</span>}
                </div>
                {access.canManageTagihan && !isYearFullyLocked(tf.academicYearId) && (
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      type="button"
                      onClick={() => openModalFromTarif(tf)}
                      className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[10px] hover:bg-emerald-200"
                    >
                      Pakai
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTarif(tf);
                        setEditTarifForm({
                          namaTarif: tf.namaTarif,
                          nominalDefault: tf.nominalDefault,
                          angkatanKode: tf.angkatanKode || '',
                        });
                      }}
                      className="p-1 rounded-lg border text-gray-600 hover:bg-white"
                      title="Edit Tarif"
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTarif(tf)}
                      className="p-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      title="Hapus Tarif"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {showGenModal && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setShowGenModal(false)}>
          <form onSubmit={handleGenerate} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 max-h-[90vh] overflow-y-auto">
            <h3 className="font-extrabold text-base">Terbitkan Tagihan Komite (Massal / Individu)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Kategori</label>
                <select
                  value={genForm.kategori}
                  onChange={(e) => {
                    const k = e.target.value as any;
                    setGenForm((f) => ({
                      ...f,
                      kategori: k,
                      jenisSub: k === 'SPP' ? 'SPP_BERJALAN' : k,
                    }));
                  }}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                >
                  <option value="DSPT">DSPT (Tetap per Angkatan)</option>
                  <option value="SPP">SPP &amp; Tunggakan</option>
                  <option value="DAFTAR_ULANG">Daftar Ulang</option>
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Tahun Pelajaran</label>
                <select
                  value={genForm.academicYearId}
                  onChange={(e) => setGenForm({ ...genForm, academicYearId: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  required
                >
                  {academicYears.map((y) => <option key={y.id} value={y.id}>{y.tahunAjaran}</option>)}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Kode Periode (Unik per Item)</label>
                <input
                  value={genForm.periodeKode}
                  onChange={(e) => setGenForm({ ...genForm, periodeKode: e.target.value })}
                  placeholder="Misal: 2026-12 atau ANGKATAN-2026"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Urutan FIFO SPP (YYYYMM)</label>
                <input
                  type="number"
                  value={genForm.periodeUrut}
                  onChange={(e) => setGenForm({ ...genForm, periodeUrut: Number(e.target.value) })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold block mb-1">Nama / Label Tagihan</label>
                <input
                  value={genForm.labelTagihan}
                  onChange={(e) => setGenForm({ ...genForm, labelTagihan: e.target.value })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Nominal Tagihan (Rp)</label>
                <input
                  type="number"
                  min={1}
                  value={genForm.nominalAwal}
                  onChange={(e) => setGenForm({ ...genForm, nominalAwal: Number(e.target.value) })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Target Kelas (Opsional)</label>
                <select
                  value={genForm.classId}
                  disabled={Boolean(genForm.studentId)}
                  onChange={(e) => setGenForm({ ...genForm, classId: e.target.value, studentId: '' })}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914] disabled:opacity-50"
                >
                  <option value="">Semua Siswa Aktif</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="font-bold block mb-1">Atau Target Siswa Individu (Opsional)</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  <input
                    type="search"
                    value={stuGenSearch}
                    onChange={(e) => setStuGenSearch(e.target.value)}
                    placeholder="Filter nama / NIS siswa..."
                    className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  />
                  <select
                    value={genForm.studentId}
                    onChange={(e) => setGenForm({ ...genForm, studentId: e.target.value, classId: '' })}
                    className="min-h-[40px] px-3 rounded-xl border border-gray-200 dark:border-[#273B31] bg-white dark:bg-[#0F1914]"
                  >
                    <option value="">-- Massal (Sesuai Kelas di Atas) --</option>
                    {students
                      .filter((st) => {
                        const q = stuGenSearch.trim().toLowerCase();
                        return !q || (st.fullName || '').toLowerCase().includes(q) || (st.nis || '').includes(q);
                      })
                      .slice(0, 80)
                      .map((st) => (
                        <option key={st.id} value={st.id}>{st.fullName} ({st.className || '-'})</option>
                      ))}
                  </select>
                </div>
              </div>
              <label className="sm:col-span-2 flex items-center gap-2 p-2 rounded-xl border border-gray-200 dark:border-[#273B31] cursor-pointer">
                <input
                  type="checkbox"
                  checked={genForm.simpanSebagaiTarif}
                  onChange={(e) => setGenForm({ ...genForm, simpanSebagaiTarif: e.target.checked })}
                />
                <span>Simpan juga sebagai Acuan Tarif Master</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowGenModal(false)} className="min-h-[40px] px-4 rounded-xl border text-xs font-bold">Batal</button>
              <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-bold">Generate Tagihan</button>
            </div>
          </form>
        </div>
      )}

      {editingBill && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setEditingBill(null)}>
          <form onSubmit={handleSaveEditBill} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 text-xs">
            <h3 className="font-extrabold text-base">Edit Tagihan — {editingBill.studentName}</h3>
            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-white/[0.02] border">
              Sudah Terbayar: <b className="text-emerald-700">{formatRp(editingBill.nominalTerbayar)}</b> &bull; Netto Baru wajib &ge; Nominal Terbayar.
            </div>
            <div>
              <label className="font-bold block mb-1">Label Tagihan</label>
              <input
                value={editBillForm.labelTagihan}
                onChange={(e) => setEditBillForm({ ...editBillForm, labelTagihan: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold block mb-1">Nominal Awal (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={editBillForm.nominalAwal}
                  onChange={(e) => setEditBillForm({ ...editBillForm, nominalAwal: Number(e.target.value) })}
                  className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Diskon Tagihan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  disabled={!access.canDiscount}
                  value={editBillForm.nominalDiskon}
                  onChange={(e) => setEditBillForm({ ...editBillForm, nominalDiskon: Number(e.target.value) })}
                  className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914] disabled:opacity-50"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingBill(null)} className="min-h-[40px] px-4 rounded-xl border font-bold">Batal</button>
              <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-bold">Simpan Perubahan</button>
            </div>
          </form>
        </div>
      )}

      {mutasiBill && (
        <div className="mp-mobile-overlay-confirm fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setMutasiBill(null)}>
          <form onSubmit={handleConfirmMutasi} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 text-xs">
            <h3 className="font-extrabold text-base text-red-700">Nonaktifkan Tagihan Mutasi / Lulus</h3>
            <p className="text-gray-500">
              Nonaktifkan sisa tagihan <b>{mutasiBill.labelTagihan}</b> an. <b>{mutasiBill.studentName}</b> ({formatRp(mutasiBill.sisaTagihan)})?
            </p>
            <div>
              <label className="font-bold block mb-1">Alasan Penonaktifan</label>
              <input
                value={mutasiReason}
                onChange={(e) => setMutasiReason(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setMutasiBill(null)} className="min-h-[40px] px-4 rounded-xl border font-bold">Batal</button>
              <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-red-600 text-white font-bold">Nonaktifkan</button>
            </div>
          </form>
        </div>
      )}

      {editingTarif && (
        <div className="mp-mobile-overlay-center fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3" onClick={() => setEditingTarif(null)}>
          <form onSubmit={handleSaveEditTarif} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#121D18] rounded-2xl p-5 border border-gray-200 dark:border-[#273B31] space-y-3 text-xs">
            <h3 className="font-extrabold text-base">Edit Acuan Tarif Master</h3>
            <div>
              <label className="font-bold block mb-1">Nama Tarif</label>
              <input
                value={editTarifForm.namaTarif}
                onChange={(e) => setEditTarifForm({ ...editTarifForm, namaTarif: e.target.value })}
                className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-bold block mb-1">Nominal Default (Rp)</label>
                <input
                  type="number"
                  min={0}
                  value={editTarifForm.nominalDefault}
                  onChange={(e) => setEditTarifForm({ ...editTarifForm, nominalDefault: Number(e.target.value) })}
                  className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                  required
                />
              </div>
              <div>
                <label className="font-bold block mb-1">Kode Angkatan (Opsional)</label>
                <input
                  value={editTarifForm.angkatanKode}
                  onChange={(e) => setEditTarifForm({ ...editTarifForm, angkatanKode: e.target.value })}
                  className="w-full min-h-[40px] px-3 rounded-xl border bg-white dark:bg-[#0F1914]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingTarif(null)} className="min-h-[40px] px-4 rounded-xl border font-bold">Batal</button>
              <button type="submit" className="min-h-[40px] px-4 rounded-xl bg-emerald-600 text-white font-bold">Simpan Tarif</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
