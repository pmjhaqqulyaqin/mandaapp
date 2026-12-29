import { useState, useEffect, useMemo } from 'react';
import { apiClient } from '../../../lib/api';
import { useAcademicPeriod } from '../../../contexts/AcademicPeriodContext';
import { toast } from 'sonner';
import { CreateUjianModal } from '../components/CreateUjianModal';
import { PengaturanUjianModal } from '../components/PengaturanUjianModal';
import { PhotoUploader } from '@mandaapp/ui';
import { ConfirmSheet } from '../../../components/mobile/ConfirmSheet';
import {
  Award,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Clock,
  CreditCard,
  Edit2,
  Image as ImageIcon,
  Printer,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

interface Props {
  ujian: any;
  onRefresh: () => void;
}

function getInitials(name?: string): string {
  const cleaned = String(name || 'P')
    .replace(/(Drs\.|Dr\.|H\.|Hj\.|S\.Pd|M\.Pd|S\.Ag|M\.Ag|S\.Si|S\.Kom|SS|,|\.)/gi, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || 'PT';
}

function formatDateID(dateValue?: string): string {
  if (!dateValue) return '-';
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return dateValue;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getRoleBadgeClass(jabatan?: string): string {
  const j = (jabatan || '').toLowerCase();
  if (j.includes('ketua')) {
    return 'bg-[#D1FAE5] text-[#065F46] dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-500/30';
  }
  if (j.includes('sekretaris') || j.includes('bendahara')) {
    return 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 border-sky-200 dark:border-sky-800/40';
  }
  return 'bg-white dark:bg-[#121D18] text-text-secondary dark:text-text-darkSecondary border-[#DCE5E0] dark:border-[#273B31]';
}

export const MasterUjianTab = ({ ujian, onRefresh }: Props) => {
  const { viewingPeriod } = useAcademicPeriod();
  const [editOpen, setEditOpen] = useState(false);
  const [pengaturanOpen, setPengaturanOpen] = useState(false);
  const [kartuPesertaOpen, setKartuPesertaOpen] = useState(false);
  const [savingKartu, setSavingKartu] = useState(false);
  const [detailsExpanded, setDetailsExpanded] = useState(false);

  const [panitia, setPanitia] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [panitiaSearch, setPanitiaSearch] = useState('');

  const [addPanitiaOpen, setAddPanitiaOpen] = useState(false);
  const [addingPanitia, setAddingPanitia] = useState(false);
  const [panitiaForm, setPanitiaForm] = useState({ pegawaiId: '', jabatan: '', urutan: 0 });
  const [confirmTarget, setConfirmTarget] = useState<{ kind: 'ujian' } | { kind: 'panitia'; id: string; name?: string } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [kartuConfig, setKartuConfig] = useState({
    logoKiri: '',
    logoKanan: '',
    tempat: '',
    tanggal: '',
    jabatan: 'Ketua Panitia',
    nama: '',
    nip: '',
    signatureUrl: '',
    stampUrl: '',
  });

  const fetchPanitia = async () => {
    try {
      const data = await apiClient<any[]>(`/exams/${ujian.id}/panitia`);
      setPanitia(data);
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    if (ujian?.id) {
      fetchPanitia();
      const clsParams = new URLSearchParams();
      const ayId = ujian?.academicYearId || viewingPeriod?.academicYearId;
      const sem = ujian?.semester || viewingPeriod?.semester;
      if (ayId) clsParams.set('academicYearId', ayId);
      if (sem) clsParams.set('semester', String(sem).toLowerCase());
      const clsQs = clsParams.toString() ? `?${clsParams.toString()}` : '';
      apiClient<any[]>('/employees').then(setEmployees).catch(() => {});
      apiClient<any[]>(`/classes${clsQs}`).then(setClasses).catch(() => {});
    }
  }, [ujian?.id, ujian?.academicYearId, ujian?.semester, viewingPeriod?.academicYearId, viewingPeriod?.semester]);

  useEffect(() => {
    if (ujian?.pengaturan) {
      const ttdMaster = ujian.pengaturan.ttd || {};
      const ttdDist = ujian.pengaturan.distribusiTtd || {};
      const config = ujian.pengaturan.kartuPeserta || {};
      setKartuConfig({
        logoKiri: config.logoKiri || '',
        logoKanan: config.logoKanan || '',
        tempat: config.tempat || ttdDist.tempat || ttdMaster.tempat || '',
        tanggal: config.tanggal || ttdDist.tanggal || ttdMaster.tanggal || '',
        jabatan: config.jabatan || ttdDist.jabatan || ttdMaster.jabatan || 'Ketua Panitia',
        nama: config.nama || ttdDist.nama || ttdMaster.nama || '',
        nip: config.nip || ttdDist.nip || ttdMaster.nip || '',
        signatureUrl: config.signatureUrl || '',
        stampUrl: config.stampUrl || '',
      });
    }
  }, [ujian]);

  useEffect(() => {
    if (!kartuPesertaOpen && !addPanitiaOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setKartuPesertaOpen(false);
        setAddPanitiaOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [kartuPesertaOpen, addPanitiaOpen]);

  const handleSaveKartuPeserta = async () => {
    setSavingKartu(true);
    try {
      await apiClient(`/exams/${ujian.id}`, {
        method: 'PUT',
        data: { pengaturan: { kartuPeserta: kartuConfig } },
      });
      toast.success('Pengaturan kartu peserta berhasil disimpan');
      setKartuPesertaOpen(false);
      onRefresh();
    } catch (err: any) {
      toast.error('Gagal menyimpan: ' + err.message);
    } finally {
      setSavingKartu(false);
    }
  };

  const handleDeleteUjian = () => {
    setConfirmTarget({ kind: 'ujian' });
  };

  const handleAddPanitia = async () => {
    if (!panitiaForm.pegawaiId || !panitiaForm.jabatan) {
      toast.error('Pilih pegawai dan jabatan terlebih dahulu');
      return;
    }
    setAddingPanitia(true);
    try {
      await apiClient(`/exams/${ujian.id}/panitia`, {
        data: { ...panitiaForm, urutan: panitia.length },
      });
      toast.success('Anggota panitia berhasil ditambahkan');
      await fetchPanitia();
      setAddPanitiaOpen(false);
      setPanitiaForm({ pegawaiId: '', jabatan: '', urutan: panitia.length + 1 });
    } catch (err: any) {
      toast.error('Gagal: ' + err.message);
    } finally {
      setAddingPanitia(false);
    }
  };

  const handleDeletePanitia = (id: string, name?: string) => {
    setConfirmTarget({ kind: 'panitia', id, name });
  };

  const executeConfirm = async () => {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    try {
      if (confirmTarget.kind === 'ujian') {
        await apiClient(`/exams/${ujian.id}`, { method: 'DELETE' });
        toast.success('Ujian berhasil dihapus');
        setConfirmTarget(null);
        onRefresh();
      } else {
        await apiClient(`/exams/panitia/${confirmTarget.id}`, { method: 'DELETE' });
        toast.success('Anggota panitia dihapus');
        setConfirmTarget(null);
        fetchPanitia();
      }
    } catch (err: any) {
      toast.error('Gagal menghapus: ' + (err.message || 'Error'));
    } finally {
      setConfirmBusy(false);
    }
  };

  const filteredPanitia = useMemo(() => {
    const q = panitiaSearch.trim().toLowerCase();
    if (!q) return panitia;
    return panitia.filter((p) => {
      const name = (p.pegawai?.name || '').toLowerCase();
      const role = (p.jabatan || '').toLowerCase();
      return name.includes(q) || role.includes(q);
    });
  }, [panitia, panitiaSearch]);

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const kelasPesertaIds: string[] = ujian.pengaturan?.kelasPeserta || [];
  const kelasPesertaLabels = kelasPesertaIds.map((id) => classMap.get(id) || id);
  const sesiGroups: any[] = ujian.pengaturan?.waktuSesi?.groups || [];
  const kop = ujian.pengaturan?.kop || {};

  const inputClass =
    'w-full min-h-[42px] px-3.5 py-2 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-sm text-text-primary dark:text-text-darkPrimary outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20 transition-all';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
      {/* LEFT CARD: Ringkasan Ujian & Thumb-Zone Actions */}
      <section className="bg-white dark:bg-[#121D18] rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ClipboardCheck size={18} />
            </div>
            <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary truncate">
              Ringkasan &amp; Pengelolaan
            </h2>
          </div>
          <span className="shrink-0 px-2.5 py-1 rounded-full bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 text-[11px] font-bold">
            {kelasPesertaIds.length > 0 ? `${kelasPesertaIds.length} Rombel` : 'Semua Kelas'}
          </span>
        </div>

        {/* Tier 1 Priority 2x2 Summary Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-text-secondary dark:text-text-darkSecondary mb-1">
              <CalendarDays size={13} className="text-[#059669] shrink-0" />
              <span>Periode</span>
            </div>
            <p className="text-xs sm:text-[13px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words tabular-nums">
              {formatDateID(ujian.tanggalMulai)} – {formatDateID(ujian.tanggalSelesai)}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-text-secondary dark:text-text-darkSecondary mb-1">
              <Clock size={13} className="text-[#059669] shrink-0" />
              <span>Tahun / Smst</span>
            </div>
            <p className="text-xs sm:text-[13px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
              {ujian.tahunAjaran} • {ujian.semester}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-text-secondary dark:text-text-darkSecondary mb-1">
              <Users size={13} className="text-[#059669] shrink-0" />
              <span>Ketua Panitia</span>
            </div>
            <p className="text-xs sm:text-[13px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
              {ujian.ketuaPanitia?.name || '-'}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-text-secondary dark:text-text-darkSecondary mb-1">
              <Award size={13} className="text-[#059669] shrink-0" />
              <span>Jenis Ujian</span>
            </div>
            <p className="text-xs sm:text-[13px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
              {ujian.jenis}
            </p>
          </div>
        </div>

        {/* Tier 2 Collapsible Additional Exam Info */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setDetailsExpanded((v) => !v)}
            aria-expanded={detailsExpanded}
            className="w-full min-h-[42px] px-3.5 py-2 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold text-text-secondary dark:text-text-darkSecondary flex items-center justify-between gap-2 hover:border-[#059669]/50 transition-colors"
          >
            <span className="truncate">
              Detail Lengkap, Kop Surat &amp; Sesi ({sesiGroups.length} Kelompok)
            </span>
            <ChevronDown
              size={16}
              className={`shrink-0 transition-transform duration-200 ${detailsExpanded ? 'rotate-180' : ''}`}
            />
          </button>

          {detailsExpanded && (
            <div className="p-3.5 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] space-y-2.5 text-xs animate-in fade-in duration-150">
              <div className="flex justify-between gap-3 pb-2 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
                <span className="text-text-secondary dark:text-text-darkSecondary shrink-0">Nama Lengkap</span>
                <span className="font-bold text-text-primary dark:text-text-darkPrimary text-right break-words">{ujian.namaUjian}</span>
              </div>
              <div className="flex justify-between gap-3 pb-2 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
                <span className="text-text-secondary dark:text-text-darkSecondary shrink-0">Status</span>
                <span className="font-bold uppercase text-[#059669] dark:text-emerald-400">{ujian.status}</span>
              </div>
              <div className="flex justify-between gap-3 pb-2 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
                <span className="text-text-secondary dark:text-text-darkSecondary shrink-0">Kop Panitia</span>
                <span className="font-semibold text-text-primary dark:text-text-darkPrimary text-right break-words">{kop.panitia || 'Belum diatur'}</span>
              </div>
              <div className="flex justify-between gap-3 pb-2 border-b border-[#DCE5E0]/70 dark:border-[#273B31]">
                <span className="text-text-secondary dark:text-text-darkSecondary shrink-0">Kelompok Sesi</span>
                <span className="font-semibold text-text-primary dark:text-text-darkPrimary text-right">
                  {sesiGroups.length > 0
                    ? sesiGroups.map((g: any) => `${g.label} (${g.sessions?.length || 0} sesi)`).join('; ')
                    : 'Default sesi'}
                </span>
              </div>
              <div className="flex justify-between gap-3 items-start">
                <span className="text-text-secondary dark:text-text-darkSecondary shrink-0">Kelas Peserta</span>
                <span className="font-semibold text-text-primary dark:text-text-darkPrimary text-right break-words">
                  {kelasPesertaLabels.length > 0 ? kelasPesertaLabels.join(', ') : 'Semua kelas madrasah'}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Thumb-Zone Action Hierarchy */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#065F46] to-[#059669] hover:brightness-105 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 active:scale-[0.99] transition-all"
          >
            <Edit2 size={16} />
            <span>Edit Informasi Ujian</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setPengaturanOpen(true)}
              className="min-h-[64px] p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669] hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/30 text-left flex flex-col justify-center gap-0.5 active:scale-[0.98] transition-all"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-emerald-400">
                <Printer size={15} />
                <span>Cetak &amp; Waktu</span>
              </span>
              <span className="text-[11px] text-text-secondary dark:text-text-darkSecondary leading-tight">
                Kop surat, TTD &amp; jam sesi
              </span>
            </button>

            <button
              type="button"
              onClick={() => setKartuPesertaOpen(true)}
              className="min-h-[64px] p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] hover:border-[#059669] hover:bg-[#ECFDF5] dark:hover:bg-emerald-950/30 text-left flex flex-col justify-center gap-0.5 active:scale-[0.98] transition-all"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#059669] dark:text-emerald-400">
                <CreditCard size={15} />
                <span>Kartu Peserta</span>
              </span>
              <span className="text-[11px] text-text-secondary dark:text-text-darkSecondary leading-tight">
                TTD ketua &amp; stempel resmi
              </span>
            </button>
          </div>

          <div className="pt-1 border-t border-[#DCE5E0]/70 dark:border-[#273B31]">
            <button
              type="button"
              onClick={handleDeleteUjian}
              className="w-full min-h-[42px] px-4 py-2 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/40 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
            >
              <Trash2 size={15} />
              <span>Hapus Ujian Ini</span>
            </button>
          </div>
        </div>
      </section>

      {/* RIGHT CARD: Susunan Panitia */}
      <section className="bg-white dark:bg-[#121D18] rounded-3xl border border-[#DCE5E0] dark:border-[#273B31] p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Users size={18} />
            </div>
            <h2 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary truncate">
              Susunan Panitia ({panitia.length})
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setPanitiaForm({ pegawaiId: '', jabatan: '', urutan: panitia.length });
              setAddPanitiaOpen(true);
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm shadow-emerald-600/20 active:scale-95 transition-all shrink-0"
          >
            <UserPlus size={14} />
            <span>Tambah</span>
          </button>
        </div>

        {/* Search Panitia */}
        <div className="relative">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
          <input
            type="search"
            value={panitiaSearch}
            onChange={(e) => setPanitiaSearch(e.target.value)}
            placeholder="Cari anggota atau jabatan panitia..."
            className="w-full min-h-[42px] pl-10 pr-9 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] text-sm outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/20"
          />
          {panitiaSearch && (
            <button
              type="button"
              onClick={() => setPanitiaSearch('')}
              aria-label="Hapus pencarian panitia"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-text-secondary"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Panitia List / Native Cards */}
        {panitia.length === 0 ? (
          <div className="rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-dashed border-[#DCE5E0] dark:border-[#273B31] p-7 text-center">
            <Users size={28} className="mx-auto text-emerald-500/40 mb-2" />
            <p className="text-sm font-semibold text-text-primary dark:text-text-darkPrimary">Belum ada panitia terdaftar</p>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-1">
              Ketuk tombol Tambah di kanan atas untuk menyusun panitia ujian.
            </p>
          </div>
        ) : filteredPanitia.length === 0 ? (
          <div className="rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] p-6 text-center text-xs text-text-secondary dark:text-text-darkSecondary">
            Tidak ada anggota panitia yang cocok dengan pencarian &ldquo;{panitiaSearch}&rdquo;.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredPanitia.map((p: any, i: number) => {
              const memberName = p.pegawai?.name || '-';
              return (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative w-10 h-10 rounded-2xl bg-gradient-to-br from-[#059669] to-[#10B981] text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                      <span>{getInitials(memberName)}</span>
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0F172A] text-white text-[9.5px] font-bold flex items-center justify-center border-2 border-white dark:border-[#121D18] tabular-nums">
                        {i + 1}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-text-primary dark:text-text-darkPrimary leading-snug break-words">
                        {memberName}
                      </p>
                      <span className={`mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${getRoleBadgeClass(p.jabatan)}`}>
                        {p.jabatan}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePanitia(p.id, memberName)}
                    className="w-10 h-10 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-200 flex items-center justify-center shrink-0 active:scale-95 transition-all"
                    aria-label={`Hapus ${memberName} dari panitia`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* BOTTOM SHEET: Pengaturan Kartu Peserta */}
      {kartuPesertaOpen && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => setKartuPesertaOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pengaturan Kartu Peserta"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 sm:px-5 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-[#059669] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CreditCard size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary truncate">
                    Pengaturan Kartu Peserta
                  </h3>
                  <p className="text-xs text-text-secondary dark:text-text-darkSecondary truncate">
                    Penandatangan, tanda tangan &amp; stempel kartu
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKartuPesertaOpen(false)}
                aria-label="Tutup pengaturan kartu"
                className="w-10 h-10 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
              <div className="p-3 rounded-2xl bg-[#ECFDF5] dark:bg-emerald-950/40 border border-[#A7F3D0] dark:border-emerald-800/40 text-xs text-[#065F46] dark:text-emerald-200 leading-relaxed">
                <strong>Info Logo Kop Terpusat:</strong> Logo Kemenag (kiri) dan Logo Sekolah (kanan) disinkronkan otomatis dari <strong>Pengaturan Sistem → Logo &amp; Kop Dokumen</strong>.
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1.5">
                  <Users size={13} className="text-[#059669]" /> Data Tanda Tangan Kartu
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">Tempat Cetak</label>
                    <input className={inputClass} placeholder="Contoh: Wanasaba" value={kartuConfig.tempat} onChange={(e) => setKartuConfig({ ...kartuConfig, tempat: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">Tanggal Cetak</label>
                    <input type="date" className={inputClass} value={kartuConfig.tanggal} onChange={(e) => setKartuConfig({ ...kartuConfig, tanggal: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">Jabatan Penandatangan</label>
                    <input className={inputClass} placeholder="Contoh: Ketua Panitia" value={kartuConfig.jabatan} onChange={(e) => setKartuConfig({ ...kartuConfig, jabatan: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">Nama Penandatangan</label>
                    <input className={inputClass} placeholder="Nama Lengkap & Gelar" value={kartuConfig.nama} onChange={(e) => setKartuConfig({ ...kartuConfig, nama: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">NIP (Opsional)</label>
                    <input className={inputClass} placeholder="Contoh: 198304212009011004" value={kartuConfig.nip} onChange={(e) => setKartuConfig({ ...kartuConfig, nip: e.target.value })} />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary dark:text-text-darkSecondary flex items-center gap-1.5">
                  <ImageIcon size={13} className="text-[#059669]" /> Unggah Tanda Tangan &amp; Stempel
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] flex flex-col items-center">
                    <span className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-2">Tanda Tangan Panitia</span>
                    <PhotoUploader
                      currentPhotoUrl={kartuConfig.signatureUrl}
                      onPhotoChange={(url) => setKartuConfig({ ...kartuConfig, signatureUrl: url })}
                    />
                  </div>
                  <div className="p-3 rounded-2xl bg-[#F6FAF8] dark:bg-[#14221B] border border-[#DCE5E0] dark:border-[#273B31] flex flex-col items-center">
                    <span className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-2">Stempel Sekolah</span>
                    <PhotoUploader
                      currentPhotoUrl={kartuConfig.stampUrl}
                      onPhotoChange={(url) => setKartuConfig({ ...kartuConfig, stampUrl: url })}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] flex items-center justify-end gap-2.5 shrink-0 pb-safe">
              <button
                type="button"
                onClick={() => setKartuPesertaOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold text-text-secondary"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveKartuPeserta}
                disabled={savingKartu}
                className="min-h-[42px] px-5 py-2 rounded-2xl bg-gradient-to-r from-[#065F46] to-[#059669] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 shadow-sm active:scale-95 transition-all"
              >
                <Save size={15} />
                <span>{savingKartu ? 'Menyimpan...' : 'Simpan Kartu'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM SHEET: Tambah Anggota Panitia */}
      {addPanitiaOpen && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4 print:hidden"
          onClick={() => !addingPanitia && setAddPanitiaOpen(false)}
        >
          <div className="fixed inset-0 bg-black/55 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tambah Anggota Panitia"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center" aria-hidden="true">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-text-primary dark:text-text-darkPrimary">
                Tambah Anggota Panitia
              </h3>
              <button
                type="button"
                onClick={() => !addingPanitia && setAddPanitiaOpen(false)}
                aria-label="Tutup form panitia"
                className="w-10 h-10 rounded-xl bg-[#F2F6F4] dark:bg-[#182921] text-text-secondary flex items-center justify-center"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              <div>
                <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">
                  Pilih Pegawai / Guru *
                </label>
                <select
                  className={inputClass}
                  value={panitiaForm.pegawaiId}
                  onChange={(e) => setPanitiaForm({ ...panitiaForm, pegawaiId: e.target.value })}
                >
                  <option value="">— Pilih Pegawai —</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-text-secondary dark:text-text-darkSecondary mb-1 block">
                  Jabatan Kepanitiaan *
                </label>
                <select
                  className={inputClass}
                  value={panitiaForm.jabatan}
                  onChange={(e) => setPanitiaForm({ ...panitiaForm, jabatan: e.target.value })}
                >
                  <option value="">— Pilih Jabatan —</option>
                  {['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Anggota'].map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 border-t border-[#DCE5E0] dark:border-[#273B31] bg-[#F6FAF8] dark:bg-[#14221B] flex items-center justify-end gap-2.5 pb-safe">
              <button
                type="button"
                disabled={addingPanitia}
                onClick={() => setAddPanitiaOpen(false)}
                className="min-h-[42px] px-4 py-2 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-bold text-text-secondary"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={addingPanitia}
                onClick={handleAddPanitia}
                className="min-h-[42px] px-5 py-2 rounded-2xl bg-gradient-to-r from-[#065F46] to-[#059669] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <UserPlus size={15} />
                <span>{addingPanitia ? 'Menambahkan...' : 'Tambahkan ke Panitia'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateUjianModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSuccess={() => {
          setEditOpen(false);
          onRefresh();
          toast.success('Ujian diperbarui');
        }}
        editData={ujian}
      />

      <PengaturanUjianModal
        isOpen={pengaturanOpen}
        onClose={() => setPengaturanOpen(false)}
        ujianId={ujian.id}
        ujian={ujian}
        onSuccess={() => {
          setPengaturanOpen(false);
          onRefresh();
        }}
      />

      <ConfirmSheet
        isOpen={!!confirmTarget}
        onClose={() => !confirmBusy && setConfirmTarget(null)}
        onConfirm={executeConfirm}
        title={confirmTarget?.kind === 'ujian' ? 'Hapus Data Ujian?' : 'Hapus Anggota Panitia?'}
        message={
          confirmTarget?.kind === 'ujian'
            ? `Yakin hapus "${ujian.namaUjian}" beserta seluruh datanya (jadwal, ruang, distribusi, dll)?`
            : `Hapus ${confirmTarget?.name || 'anggota panitia ini'} dari kepanitiaan ujian?`
        }
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        isLoading={confirmBusy}
      />
    </div>
  );
};
