import React, { useState, useEffect, useRef, useMemo } from 'react';
import QRCode from 'qrcode';
import { toast } from 'sonner';
import {
  X,
  Printer,
  QrCode,
  Stamp,
  AlertTriangle,
  FileText,
  GitCommitHorizontal,
  Eye,
  ScanSearch,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiClient } from '../../../lib/api';
import { useSiteSettings } from '../../../hooks/api/useSettings';
import {
  DERAJAT_OPTIONS,
  MANDAT_OPTIONS,
  SATUAN_LAMPIRAN_OPTIONS,
  SIFAT_OPTIONS,
  stripAcademicTitlesClient,
} from '../utils';
import {
  buildDefaultSampleNomor,
  buildInitialParafLogs,
  computeMockSha256Hex,
  DRAFT_TYPE_LIST,
  DRAFT_TYPE_META_MAP,
  getPresetContentForType,
  inferDraftTypeFromSurat,
} from './mockup/MockupDraftTemplates';
import { MockupA4Preview } from './mockup/MockupA4Preview';
import { MockupParafPanel } from './mockup/MockupParafPanel';
import { MockupQrInspectorModal } from './mockup/MockupQrInspectorModal';
import {
  DerajatCode,
  KodeJabatanOption,
  MandatJenis,
  MockDraftType,
  MockupDraftState,
  ParafLogItem,
  ParafStatus,
  QrSimulationPayload,
} from './mockup/types';

interface MockupGeneratorSuratModalProps {
  isOpen: boolean;
  onClose: () => void;
  surat?: any | null;
  eofficeSettings?: any | null;
  canPersistParaf?: boolean;
  onSuccess?: () => void;
}

type ControlTab = 'naskah' | 'paraf' | 'tte';
type MobileSection = 'editor' | 'paraf' | 'preview';

export const MockupGeneratorSuratModal: React.FC<MockupGeneratorSuratModalProps> = ({
  isOpen,
  onClose,
  surat,
  eofficeSettings,
  canPersistParaf = false,
  onSuccess,
}) => {
  const { get } = useSiteSettings();
  const paperRef = useRef<HTMLDivElement>(null);

  const [kodeJabatans, setKodeJabatans] = useState<KodeJabatanOption[]>([]);
  const [controlTab, setControlTab] = useState<ControlTab>('naskah');
  const [mobileSection, setMobileSection] = useState<MobileSection>('editor');
  const [zoomScale, setZoomScale] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 0.42 : 0.72
  );

  const [draft, setDraft] = useState<MockupDraftState>({
    draftType: 'SD',
    nomorSurat: '',
    derajatKode: 'B',
    nomorSalinan: '',
    sifat: 'Biasa',
    tanggalNaskah: new Date().toISOString().slice(0, 10),
    tempatTerbit: 'Selong',
    lampiranCount: 1,
    satuanLampiran: 'berkas',
    perihal: '',
    tujuan: '',
    dariNota: 'Kepala Urusan Tata Usaha',
    dasarNaskah: '',
    petugasList: '',
    isiDraft: '',
    tembusanList: '',
    mandatJenis: 'langsung',
    pemberiMandatJabatan: 'Kepala Madrasah',
    pelaksanaJabatan: 'Kepala Urusan Tata Usaha',
    penandatanganNama: '',
    penandatanganNip: '',
    useQrTte: true,
    showParafOnPaper: false,
    showPageNumberPreview: false,
  });

  const [parafLogs, setParafLogs] = useState<ParafLogItem[]>([]);
  const [savingParaf, setSavingParaf] = useState(false);
  const [sha256Digest, setSha256Digest] = useState('e0ff1ce51m0000000000pma122026');
  const [qrSvgDataUrl, setQrSvgDataUrl] = useState('');
  const [qrInspectorOpen, setQrInspectorOpen] = useState(false);

  const defaultKamadNama =
    eofficeSettings?.namaKamadTanpaGelar ||
    stripAcademicTitlesClient(get('principal_name')) ||
    'Nama Kepala Madrasah Tanpa Gelar';
  const defaultKamadNip = eofficeSettings?.nipKamad || get('principal_nip') || '19xxxxxxxxxxxxxx';
  const defaultKaurTuNama = eofficeSettings?.namaKaurTuTanpaGelar || 'Kepala Urusan Tata Usaha';
  const defaultKaurTuNip = eofficeSettings?.nipKaurTu || '-';

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    apiClient<KodeJabatanOption[]>('/eoffice/kode-jabatan', { method: 'GET' })
      .then((res) => {
        if (active && Array.isArray(res)) {
          setKodeJabatans(res.filter((k) => k.aktif !== false));
        }
      })
      .catch(() => {
        if (active) setKodeJabatans([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const inferredType = inferDraftTypeFromSurat(surat);
    const derajatRaw = String(surat?.derajatKode || 'B').toUpperCase();
    const derajat: DerajatCode =
      derajatRaw === 'SR' || derajatRaw === 'R' || derajatRaw === 'T' ? derajatRaw : 'B';
    const mandatRaw = String(surat?.mandatJenis || 'langsung').toLowerCase();
    const mandat: MandatJenis =
      mandatRaw === 'an' || mandatRaw === 'ub' || mandatRaw === 'plt' || mandatRaw === 'plh'
        ? mandatRaw
        : 'langsung';

    const preset = getPresetContentForType(inferredType, surat?.perihal, surat?.tujuan);
    const isTuMandat =
      mandat !== 'langsung' &&
      String(surat?.kodeJabatanMandat || '').toUpperCase().includes('TU');

    const dateIso = surat?.tanggalGenerate
      ? new Date(surat.tanggalGenerate).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    setDraft({
      draftType: inferredType,
      nomorSurat:
        surat?.nomorLengkap ||
        buildDefaultSampleNomor(
          inferredType,
          eofficeSettings?.kodeJabatanDefault || 'MA.18.07',
          derajat
        ),
      derajatKode: derajat,
      nomorSalinan: surat?.nomorSalinan || (derajat === 'R' || derajat === 'SR' ? 'SALINAN 1' : ''),
      sifat: surat?.sifat || 'Biasa',
      tanggalNaskah: dateIso,
      tempatTerbit: 'Selong',
      lampiranCount: Number(surat?.jumlahLampiran ?? 1),
      satuanLampiran: surat?.satuanLampiran || 'berkas',
      ...preset,
      mandatJenis: mandat,
      pemberiMandatJabatan: 'Kepala Madrasah',
      pelaksanaJabatan: isTuMandat ? 'Kepala Urusan Tata Usaha' : 'Kepala Madrasah',
      penandatanganNama: stripAcademicTitlesClient(
        isTuMandat ? defaultKaurTuNama : defaultKamadNama
      ),
      penandatanganNip: isTuMandat ? defaultKaurTuNip : defaultKamadNip,
      useQrTte: true,
      showParafOnPaper: false,
      showPageNumberPreview: false,
    });

    setParafLogs(buildInitialParafLogs(surat, eofficeSettings));
    setControlTab('naskah');
    setMobileSection(typeof window !== 'undefined' && window.innerWidth < 768 ? 'editor' : 'preview');
    setZoomScale(typeof window !== 'undefined' && window.innerWidth < 768 ? 0.42 : 0.72);
  }, [isOpen, surat?.id, eofficeSettings?.kodeJabatanDefault, defaultKamadNama, defaultKamadNip, defaultKaurTuNama, defaultKaurTuNip]);

  const handleChangeDraftType = (nextType: MockDraftType) => {
    const preset = getPresetContentForType(nextType, surat?.perihal, surat?.tujuan);
    setDraft((prev) => ({
      ...prev,
      draftType: nextType,
      nomorSurat:
        surat?.nomorLengkap ||
        buildDefaultSampleNomor(
          nextType,
          eofficeSettings?.kodeJabatanDefault || 'MA.18.07',
          prev.derajatKode
        ),
      ...preset,
    }));
  };

  const handleChangeMandat = (nextMandat: MandatJenis) => {
    const isMandatPelaksanaTu = nextMandat === 'an' || nextMandat === 'ub';
    setDraft((prev) => ({
      ...prev,
      mandatJenis: nextMandat,
      pelaksanaJabatan: isMandatPelaksanaTu ? 'Kepala Urusan Tata Usaha' : prev.pelaksanaJabatan,
      penandatanganNama: stripAcademicTitlesClient(
        isMandatPelaksanaTu ? defaultKaurTuNama : defaultKamadNama
      ),
      penandatanganNip: isMandatPelaksanaTu ? defaultKaurTuNip : defaultKamadNip,
    }));
  };

  const handleSelectKodeJabatanMandat = (kode: string) => {
    const found = kodeJabatans.find((k) => k.kode === kode);
    if (!found) return;
    const isTu = found.kode.toUpperCase().includes('TU');
    setDraft((prev) => ({
      ...prev,
      pelaksanaJabatan: found.jabatanTampil || found.namaJabatan,
      penandatanganNama: stripAcademicTitlesClient(isTu ? defaultKaurTuNama : defaultKamadNama),
      penandatanganNip: isTu ? defaultKaurTuNip : defaultKamadNip,
    }));
  };

  const handleUpdateParafStatus = (id: string, status: ParafStatus) => {
    const nowLabel = new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    setParafLogs((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              timestamp: status === 'menunggu' ? undefined : nowLabel,
            }
          : item
      )
    );
  };

  const handleUpdateParafNote = (id: string, catatan: string) => {
    setParafLogs((prev) => prev.map((item) => (item.id === id ? { ...item, catatan } : item)));
  };

  const handlePersistParaf = async () => {
    if (!surat?.id || !canPersistParaf) return;
    setSavingParaf(true);
    try {
      await apiClient(`/eoffice/surat-keluar/${surat.id}`, {
        method: 'PUT',
        data: {
          parafLogsJson: parafLogs.map((l) => ({
            id: l.id,
            jabatan: l.jabatan,
            nama: l.nama,
            status: l.status,
            timestamp: l.timestamp,
            catatan: l.catatan,
          })),
        },
      });
      toast.success('Simulasi log paraf berhasil disimpan ke arsip surat (nomor surat tetap aman).');
      onSuccess?.();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menyimpan simulasi log paraf');
    } finally {
      setSavingParaf(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const rawFingerprint = [
      draft.nomorSurat,
      draft.draftType,
      draft.derajatKode,
      draft.perihal,
      draft.isiDraft,
      draft.penandatanganNama,
      draft.mandatJenis,
    ].join('|');

    computeMockSha256Hex(rawFingerprint).then(setSha256Digest);
  }, [
    isOpen,
    draft.nomorSurat,
    draft.draftType,
    draft.derajatKode,
    draft.perihal,
    draft.isiDraft,
    draft.penandatanganNama,
    draft.mandatJenis,
  ]);

  const approvedCount = parafLogs.filter((l) => l.status === 'disetujui').length;
  const activeTypeMeta = DRAFT_TYPE_META_MAP[draft.draftType];

  const qrPayload = useMemo<QrSimulationPayload>(() => {
    const cleanName = stripAcademicTitlesClient(draft.penandatanganNama) || 'Penandatangan';
    const jab =
      draft.mandatJenis === 'langsung'
        ? draft.pemberiMandatJabatan
        : `${draft.mandatJenis === 'an' ? 'a.n.' : draft.mandatJenis === 'ub' ? 'u.b.' : draft.mandatJenis === 'plt' ? 'Plt.' : 'Plh.'} ${draft.pelaksanaJabatan}`;
    return {
      mode: 'MOCKUP_TTE_PMA_12_2026',
      bsreLiveConnected: false,
      nomor: draft.nomorSurat,
      jenisNaskah: activeTypeMeta.label,
      derajat: draft.derajatKode,
      perihal: draft.perihal,
      penandatanganTanpaGelar: cleanName,
      nip: draft.penandatanganNip || '-',
      jabatanPenandatangan: jab,
      mandat: draft.mandatJenis,
      parafSummary: `${approvedCount}/${parafLogs.length} Tahap Disetujui`,
      instansi: eofficeSettings?.namaMadrasahResmi || 'MAN 2 LOMBOK TIMUR',
      documentSha256Sim: sha256Digest,
      signedAtIso: new Date().toISOString(),
    };
  }, [
    draft.nomorSurat,
    draft.derajatKode,
    draft.perihal,
    draft.penandatanganNama,
    draft.penandatanganNip,
    draft.mandatJenis,
    draft.pemberiMandatJabatan,
    draft.pelaksanaJabatan,
    activeTypeMeta.label,
    approvedCount,
    parafLogs.length,
    eofficeSettings?.namaMadrasahResmi,
    sha256Digest,
  ]);

  useEffect(() => {
    if (!isOpen || !draft.useQrTte) return;
    QRCode.toDataURL(JSON.stringify(qrPayload), { width: 140, margin: 1 })
      .then(setQrSvgDataUrl)
      .catch(() => setQrSvgDataUrl(''));
  }, [isOpen, draft.useQrTte, qrPayload]);

  if (!isOpen) return null;

  const handlePrintMockup = () => {
    if (!paperRef.current) return;
    const win = window.open('', '_blank', 'width=920,height=1080');
    if (!win) {
      toast.error('Popup cetak diblokir browser. Izinkan popup untuk mencetak pratinjau.');
      return;
    }
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Mockup Draf PMA 12/2026 — ${draft.nomorSurat}</title>
        <style>
          @page { size: A4; margin: 20mm 20mm 25mm 30mm; }
          body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 12pt; line-height: 1.45; margin: 0; }
          .watermark { border: 1px dashed #b45309; background: #fffbeb; color: #92400e; padding: 6px 10px; font-size: 9pt; text-align: center; margin-bottom: 12px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="watermark">DOKUMEN MOCKUP TAHAP LANJUT — SIMULASI TATA NASKAH &amp; QR TTE PMA 12/2026 (BELUM TERHUBUNG BSrE LIVE)</div>
        ${paperRef.current.innerHTML}
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  const renderNaskahControls = () => (
    <div className="space-y-3">
      <div>
        <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
          Jenis Naskah Dinas (PMA 12/2026)
        </label>
        <select
          value={draft.draftType}
          onChange={(e) => handleChangeDraftType(e.target.value as MockDraftType)}
          className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-sm font-medium outline-none focus:border-[#059669]"
        >
          {DRAFT_TYPE_LIST.map((item) => (
            <option key={item.code} value={item.code}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Nomor Naskah
          </label>
          <input
            type="text"
            value={draft.nomorSurat}
            readOnly={Boolean(surat?.nomorLengkap)}
            onChange={(e) => setDraft((p) => ({ ...p, nomorSurat: e.target.value }))}
            className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-mono outline-none ${
              surat?.nomorLengkap
                ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-800 dark:text-emerald-300'
                : 'bg-white dark:bg-[#121D18] border-[#DCE5E0] dark:border-[#273B31]'
            }`}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Tanggal &amp; Tempat
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={draft.tempatTerbit}
              onChange={(e) => setDraft((p) => ({ ...p, tempatTerbit: e.target.value }))}
              placeholder="Kota"
              className="w-24 min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
            />
            <input
              type="date"
              value={draft.tanggalNaskah}
              onChange={(e) => setDraft((p) => ({ ...p, tanggalNaskah: e.target.value }))}
              className="flex-1 min-w-0 min-h-[40px] px-2 py-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
            />
          </div>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
          Perihal / Judul Naskah
        </label>
        <input
          type="text"
          value={draft.perihal}
          onChange={(e) => setDraft((p) => ({ ...p, perihal: e.target.value }))}
          className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none focus:border-[#059669]"
        />
      </div>

      {draft.draftType === 'ND' && (
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Dari (Pengirim Internal Nota Dinas)
          </label>
          <input
            type="text"
            value={draft.dariNota}
            onChange={(e) => setDraft((p) => ({ ...p, dariNota: e.target.value }))}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          />
        </div>
      )}

      <div>
        <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
          {activeTypeMeta.tujuanLabel}
        </label>
        <textarea
          rows={2}
          value={draft.tujuan}
          onChange={(e) => setDraft((p) => ({ ...p, tujuan: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none focus:border-[#059669]"
        />
      </div>

      {activeTypeMeta.dasarLabel && (
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            {activeTypeMeta.dasarLabel}
          </label>
          <textarea
            rows={2}
            value={draft.dasarNaskah}
            onChange={(e) => setDraft((p) => ({ ...p, dasarNaskah: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          />
        </div>
      )}

      {activeTypeMeta.petugasLabel && (
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            {activeTypeMeta.petugasLabel}
          </label>
          <textarea
            rows={3}
            value={draft.petugasList}
            onChange={(e) => setDraft((p) => ({ ...p, petugasList: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          />
        </div>
      )}

      <div>
        <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
          {activeTypeMeta.isiLabel}
        </label>
        <textarea
          rows={5}
          value={draft.isiDraft}
          onChange={(e) => setDraft((p) => ({ ...p, isiDraft: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none focus:border-[#059669]"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Sifat
          </label>
          <select
            value={draft.sifat}
            onChange={(e) => setDraft((p) => ({ ...p, sifat: e.target.value }))}
            className="w-full min-h-[38px] px-2 py-1 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          >
            {SIFAT_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Jml Lamp.
          </label>
          <input
            type="number"
            min={0}
            value={draft.lampiranCount}
            onChange={(e) =>
              setDraft((p) => ({ ...p, lampiranCount: Math.max(0, Number(e.target.value) || 0) }))
            }
            className="w-full min-h-[38px] px-2.5 py-1 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Satuan
          </label>
          <select
            value={draft.satuanLampiran}
            onChange={(e) => setDraft((p) => ({ ...p, satuanLampiran: e.target.value }))}
            className="w-full min-h-[38px] px-2 py-1 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          >
            {SATUAN_LAMPIRAN_OPTIONS.map((sat) => (
              <option key={sat} value={sat}>
                {sat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
          Tembusan (1 baris per penerima)
        </label>
        <textarea
          rows={2}
          value={draft.tembusanList}
          onChange={(e) => setDraft((p) => ({ ...p, tembusanList: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
        />
      </div>
    </div>
  );

  const renderParafAndMandatControls = () => (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] space-y-2.5">
        <span className="text-[11px] font-bold uppercase text-[#059669] block">
          Mandat &amp; Penandatangan (Tanpa Gelar)
        </span>
        <div>
          <label className="block text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
            Skema Kewenangan Tanda Tangan
          </label>
          <select
            value={draft.mandatJenis}
            onChange={(e) => handleChangeMandat(e.target.value as MandatJenis)}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
          >
            {MANDAT_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {draft.mandatJenis !== 'langsung' && kodeJabatans.length > 0 && (
          <div>
            <label className="block text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
              Ambil dari Master Kode Jabatan
            </label>
            <select
              onChange={(e) => handleSelectKodeJabatanMandat(e.target.value)}
              defaultValue=""
              className="w-full min-h-[38px] px-3 py-1 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
            >
              <option value="" disabled>
                -- Pilih Kode Jabatan Pelaksana --
              </option>
              {kodeJabatans.map((kj) => (
                <option key={kj.id || kj.kode} value={kj.kode}>
                  {kj.kode} — {kj.namaJabatan}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
              {draft.mandatJenis === 'langsung' ? 'Jabatan Penandatangan' : 'Jabatan Pelaksana'}
            </label>
            <input
              type="text"
              value={draft.mandatJenis === 'langsung' ? draft.pemberiMandatJabatan : draft.pelaksanaJabatan}
              onChange={(e) =>
                setDraft((p) =>
                  p.mandatJenis === 'langsung'
                    ? { ...p, pemberiMandatJabatan: e.target.value }
                    : { ...p, pelaksanaJabatan: e.target.value }
                )
              }
              className="w-full min-h-[38px] px-2.5 py-1 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase text-[#4A6156] dark:text-[#9BB2A7] mb-1">
              Nama Pejabat (Otomatis Tanpa Gelar)
            </label>
            <input
              type="text"
              value={draft.penandatanganNama}
              onChange={(e) => setDraft((p) => ({ ...p, penandatanganNama: e.target.value }))}
              className="w-full min-h-[38px] px-2.5 py-1 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-xs outline-none"
            />
          </div>
        </div>
      </div>

      <MockupParafPanel
        parafLogs={parafLogs}
        onUpdateParafStatus={handleUpdateParafStatus}
        onUpdateParafNote={handleUpdateParafNote}
        showParafOnPaper={draft.showParafOnPaper}
        onToggleShowParafOnPaper={(val) => setDraft((p) => ({ ...p, showParafOnPaper: val }))}
        canPersistParaf={Boolean(surat?.id && canPersistParaf)}
        savingParaf={savingParaf}
        onPersistParaf={handlePersistParaf}
      />
    </div>
  );

  const renderSecurityAndTteControls = () => (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] space-y-2.5">
        <span className="text-[11px] font-bold uppercase text-[#059669] block">
          Klasifikasi Keamanan &amp; Nomor Salinan (Bab IV)
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {DERAJAT_OPTIONS.map((opt) => {
            const active = draft.derajatKode === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() =>
                  setDraft((p) => ({
                    ...p,
                    derajatKode: opt.code as DerajatCode,
                    nomorSalinan:
                      (opt.code === 'R' || opt.code === 'SR') && !p.nomorSalinan
                        ? 'SALINAN 1'
                        : p.nomorSalinan,
                  }))
                }
                className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-left transition-all ${
                  active
                    ? 'border-[#059669] bg-emerald-50/70 dark:bg-emerald-950/50 ring-1 ring-[#059669]/40'
                    : 'border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/60 dark:bg-[#0A110E]'
                }`}
              >
                <div className="text-xs font-bold text-[#0F1F18] dark:text-[#EDF4F0]">{opt.label}</div>
                <div className="text-[10px] text-[#4A6156] dark:text-[#9BB2A7]">{opt.ink}</div>
              </button>
            );
          })}
        </div>

        {(draft.derajatKode === 'R' || draft.derajatKode === 'SR') && (
          <div>
            <label className="block text-[11px] font-semibold text-[#4A6156] dark:text-[#9BB2A7] mb-1">
              Label Salinan Halaman 1 (Wajib R/SR)
            </label>
            <input
              type="text"
              value={draft.nomorSalinan}
              onChange={(e) => setDraft((p) => ({ ...p, nomorSalinan: e.target.value }))}
              placeholder="SALINAN atau SALINAN 1"
              className="w-full min-h-[38px] px-3 py-1 rounded-xl bg-[#F2F6F4] dark:bg-[#0A110E] border border-[#DCE5E0] dark:border-[#273B31] text-xs font-semibold outline-none"
            />
          </div>
        )}
      </div>

      <div className="p-3 rounded-xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] space-y-2.5">
        <span className="text-[11px] font-bold uppercase text-[#059669] block">
          Opsi Pengesahan &amp; QR TTE (Simulasi)
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDraft((p) => ({ ...p, useQrTte: true }))}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
              draft.useQrTte
                ? 'bg-[#059669] text-white border-[#059669]'
                : 'bg-[#F2F6F4] dark:bg-[#0A110E] border-[#DCE5E0] dark:border-[#273B31]'
            }`}
          >
            <QrCode size={15} /> QR TTE (Mockup)
          </button>
          <button
            type="button"
            onClick={() => setDraft((p) => ({ ...p, useQrTte: false }))}
            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${
              !draft.useQrTte
                ? 'bg-[#059669] text-white border-[#059669]'
                : 'bg-[#F2F6F4] dark:bg-[#0A110E] border-[#DCE5E0] dark:border-[#273B31]'
            }`}
          >
            <Stamp size={15} /> TTD Basah + Cap
          </button>
        </div>

        {draft.useQrTte && (
          <button
            type="button"
            onClick={() => setQrInspectorOpen(true)}
            className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 border border-amber-300/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <ScanSearch size={15} /> Uji Verifikasi QR TTE (Simulasi Lokal)
          </button>
        )}

        <label className="flex items-center gap-2 text-xs text-[#4A6156] dark:text-[#9BB2A7] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={draft.showPageNumberPreview}
            onChange={(e) => setDraft((p) => ({ ...p, showPageNumberPreview: e.target.checked }))}
            className="accent-[#059669]"
          />
          <span>Simulasikan penomoran halaman ke-2 (<code>- 2 -</code> simetris atas)</span>
        </label>
      </div>
    </div>
  );

  return (
    <div
      className="mp-mobile-overlay-center fixed inset-0 z-[2060] flex items-center justify-center p-2 sm:p-4 print:hidden"
      onClick={onClose}
    >
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mockup Tahap Lanjut Generator Surat & QR TTE"
        data-mp-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-6xl max-h-[92dvh] bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Banner Mockup Notice */}
        <div className="px-4 sm:px-5 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200 font-semibold min-w-0">
            <AlertTriangle size={15} className="shrink-0 text-amber-600" />
            <span className="line-clamp-2 sm:line-clamp-1">
              <strong>MOCKUP TAHAP LANJUT:</strong> Simulasi Pratinjau Draf Naskah, Log Paraf &amp; QR TTE (PMA 12/2026). Belum terhubung BSrE live.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Mockup"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        {/* Mobile Section Switcher (< lg) */}
        <div className="lg:hidden px-3 py-2 bg-[#F2F6F4] dark:bg-[#0A110E] border-b border-[#DCE5E0] dark:border-[#273B31] grid grid-cols-3 gap-1.5 shrink-0">
          {[
            { id: 'editor' as const, label: 'Isi Draf', icon: <FileText size={14} /> },
            { id: 'paraf' as const, label: 'Paraf & TTE', icon: <GitCommitHorizontal size={14} /> },
            { id: 'preview' as const, label: 'Pratinjau A4', icon: <Eye size={14} /> },
          ].map((tab) => {
            const active = mobileSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMobileSection(tab.id)}
                className={`min-h-[42px] px-2 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  active
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'bg-white dark:bg-[#121D18] text-[#4A6156] dark:text-[#9BB2A7] border border-[#DCE5E0] dark:border-[#273B31]'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Split Workspace */}
        <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12 overflow-hidden">
          {/* Left Controls Panel */}
          <div
            className={`${
              mobileSection === 'preview' ? 'hidden lg:flex' : 'flex'
            } lg:col-span-5 flex-col min-h-0 flex-1 border-b lg:border-b-0 lg:border-r border-[#DCE5E0] dark:border-[#273B31] bg-[#F2F6F4]/70 dark:bg-[#0A110E]`}
          >
            {/* Desktop Sub-Tabs */}
            <div className="hidden lg:grid grid-cols-3 gap-1.5 p-3 border-b border-[#DCE5E0] dark:border-[#273B31] bg-white/70 dark:bg-[#121D18] shrink-0">
              {[
                { id: 'naskah' as const, label: '1. Draf Naskah' },
                { id: 'paraf' as const, label: `2. Paraf (${approvedCount}/${parafLogs.length})` },
                { id: 'tte' as const, label: '3. QR TTE & Akses' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setControlTab(t.id)}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    controlTab === t.id
                      ? 'bg-[#059669] text-white shadow-sm'
                      : 'bg-[#F2F6F4] dark:bg-[#0A110E] text-[#4A6156] dark:text-[#9BB2A7] hover:bg-[#EAF4EF]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Scrollable Controls Body */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-3.5 sm:p-4 space-y-4">
              {/* Desktop switches cleanly via controlTab; Mobile splits editor vs paraf+tte */}
              <div className="hidden lg:block">
                {controlTab === 'naskah' && renderNaskahControls()}
                {controlTab === 'paraf' && renderParafAndMandatControls()}
                {controlTab === 'tte' && renderSecurityAndTteControls()}
              </div>

              <div className="lg:hidden space-y-4">
                {mobileSection === 'editor' && renderNaskahControls()}
                {mobileSection === 'paraf' && (
                  <>
                    {renderSecurityAndTteControls()}
                    {renderParafAndMandatControls()}
                  </>
                )}
              </div>
            </div>

            {/* Action Footer */}
            <div className="p-3 border-t border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] flex items-center gap-2 shrink-0">
              {draft.useQrTte && (
                <button
                  type="button"
                  onClick={() => setQrInspectorOpen(true)}
                  className="lg:hidden min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ScanSearch size={15} /> Uji QR
                </button>
              )}
              <button
                type="button"
                onClick={handlePrintMockup}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#0F1F18] dark:bg-[#34D399] text-white dark:text-[#0F1F18] font-bold text-xs flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
              >
                <Printer size={15} /> Cetak Pratinjau A4 (Mockup)
              </button>
            </div>
          </div>

          {/* Right A4 Canvas Preview */}
          <div
            className={`${
              mobileSection === 'preview' ? 'flex' : 'hidden lg:flex'
            } lg:col-span-7 flex-col min-h-0 flex-1 bg-gray-200/80 dark:bg-[#080E0B]`}
          >
            {/* Preview Toolbar */}
            <div className="px-3 sm:px-4 py-2 bg-white/90 dark:bg-[#121D18] border-b border-[#DCE5E0] dark:border-[#273B31] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#4A6156] dark:text-[#9BB2A7] font-semibold">
                <span>Pratinjau A4 • {activeTypeMeta.formalTitle}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
                  aria-label="Perkecil pratinjau"
                  className="w-8 h-8 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-[#182921]"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="text-xs font-mono font-bold w-11 text-center tabular-nums">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomScale((z) => Math.min(1.05, Number((z + 0.1).toFixed(2))))}
                  aria-label="Perbesar pratinjau"
                  className="w-8 h-8 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-[#182921]"
                >
                  <ZoomIn size={14} />
                </button>
                {draft.useQrTte && (
                  <button
                    type="button"
                    onClick={() => setQrInspectorOpen(true)}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-300/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[11px] font-bold flex items-center gap-1"
                  >
                    <ScanSearch size={13} /> Uji QR
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrintMockup}
                  className="lg:hidden min-h-[32px] px-2.5 py-1 rounded-lg bg-[#059669] text-white text-[11px] font-bold flex items-center gap-1"
                >
                  <Printer size={13} /> Cetak
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-3 sm:p-5 custom-scrollbar">
              <MockupA4Preview
                paperRef={paperRef}
                draft={draft}
                eofficeSettings={eofficeSettings}
                parafLogs={parafLogs}
                qrSvgDataUrl={qrSvgDataUrl}
                sha256Digest={sha256Digest}
                zoomScale={zoomScale}
              />
            </div>
          </div>
        </div>
      </div>

      <MockupQrInspectorModal
        isOpen={qrInspectorOpen}
        onClose={() => setQrInspectorOpen(false)}
        qrSvgDataUrl={qrSvgDataUrl}
        payload={qrPayload}
      />
    </div>
  );
};
