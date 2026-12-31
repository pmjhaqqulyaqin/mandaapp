import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileCheck,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { extAttendanceApi } from './api';
import type {
  ExtAttendanceEventItem,
  ExtManualRequestItem,
  ExtMonitoringEventDetail,
} from './types';

interface Props {
  initialEventId?: string | null;
}

type MonitorFilterTab = 'present' | 'absent' | 'manual' | 'rejected';

export const PimpinanMonitoringTab: React.FC<Props> = ({ initialEventId }) => {
  const [events, setEvents] = useState<ExtAttendanceEventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>(initialEventId || '');
  const [detail, setDetail] = useState<ExtMonitoringEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterTab, setFilterTab] = useState<MonitorFilterTab>('present');

  // PDF options
  const [includePhotosPdf, setIncludePhotosPdf] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // Lightbox photo modal
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; caption: string } | null>(null);

  // Manual request review modal
  const [reviewReq, setReviewReq] = useState<ExtManualRequestItem | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);

  // Photo archive deletion confirmation modal (per event or per individual)
  const [purgeConfirm, setPurgeConfirm] = useState<
    | { mode: 'event'; eventId: string; eventTitle: string; photoCount: number }
    | { mode: 'single'; photoId: string; employeeName: string; label: string }
    | null
  >(null);
  const [purgeBusy, setPurgeBusy] = useState(false);

  useEffect(() => {
    if (initialEventId) setSelectedEventId(initialEventId);
  }, [initialEventId]);

  const loadEventsList = useCallback(async () => {
    try {
      const res = await extAttendanceApi.listAdminEvents();
      setEvents(res.events);
      if (!selectedEventId && res.events.length > 0) {
        setSelectedEventId(res.events[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat daftar kegiatan monitoring.');
    }
  }, [selectedEventId]);

  const loadMonitoringDetail = useCallback(async (evId: string) => {
    if (!evId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await extAttendanceApi.getMonitoringEventDetail(evId);
      setDetail(res);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat rincian monitoring.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEventsList();
  }, [loadEventsList]);

  useEffect(() => {
    if (selectedEventId) {
      loadMonitoringDetail(selectedEventId);
    } else {
      setLoading(false);
    }
  }, [selectedEventId, loadMonitoringDetail]);

  const handleExportPdf = async () => {
    if (!detail) return;
    setDownloadingPdf(true);
    try {
      const fname = await extAttendanceApi.downloadEventPdf(detail.event.id, {
        includePhotos: includePhotosPdf,
        title: detail.event.title,
      });
      toast.success(`PDF Daftar Hadir berhasil disiapkan (${fname}).`);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengekspor PDF Daftar Hadir.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleProcessManual = async (decision: 'approved' | 'rejected') => {
    if (!reviewReq) return;
    if (decision === 'rejected' && reviewNotes.trim().length < 3) {
      toast.error('Isi alasan penolakan verifikasi manual terlebih dahulu.');
      return;
    }
    setReviewBusy(true);
    try {
      await extAttendanceApi.reviewManualRequest(reviewReq.id, decision, reviewNotes.trim());
      toast.success(
        decision === 'approved'
          ? `Verifikasi manual ${reviewReq.employeeName} disetujui.`
          : `Pengajuan ${reviewReq.employeeName} ditolak.`
      );
      setReviewReq(null);
      setReviewNotes('');
      await loadMonitoringDetail(selectedEventId);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memproses verifikasi manual.');
    } finally {
      setReviewBusy(false);
    }
  };

  const formatBytesShort = (bytes: number) => {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleConfirmPurgePhotos = async () => {
    if (!purgeConfirm) return;
    setPurgeBusy(true);
    try {
      if (purgeConfirm.mode === 'event') {
        const res = await extAttendanceApi.purgeEventPhotos(purgeConfirm.eventId);
        toast.success(
          `${res.deletedPhotos || 0} foto arsip kegiatan "${purgeConfirm.eventTitle}" dihapus (${formatBytesShort(res.freedBytes)} dibebaskan). Data hadir tetap utuh.`
        );
      } else {
        const res = await extAttendanceApi.purgeSinglePhoto(purgeConfirm.photoId);
        toast.success(
          `Foto ${purgeConfirm.employeeName} dihapus dari arsip (${formatBytesShort(res.freedBytes)} dibebaskan). Status presensi tetap utuh.`
        );
      }
      setPurgeConfirm(null);
      if (selectedEventId) await loadMonitoringDetail(selectedEventId);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal menghapus arsip foto presensi.');
    } finally {
      setPurgeBusy(false);
    }
  };

  const activePhotoCount = detail
    ? detail.presentList.filter((r) => Boolean(r.photoId)).length +
      detail.manualQueue.filter((m) => Boolean(m.evidencePhotoId)).length
    : 0;

  return (
    <div className="space-y-4">
      {/* Top Event Selector + PDF Export Bar */}
      <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-sm">
        <div className="flex-1 min-w-0 space-y-1">
          <label className="text-[11px] font-bold uppercase text-text-secondary">
            Pilih Kegiatan untuk Monitoring &amp; Laporan
          </label>
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#182921] px-3 text-sm font-bold text-text-primary dark:text-text-darkPrimary"
          >
            {events.length === 0 ? (
              <option value="">Belum ada kegiatan tersedia</option>
            ) : (
              events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  [{ev.eventDate}] {ev.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <label className="flex items-center gap-1.5 text-xs font-medium text-text-secondary cursor-pointer px-2">
            <input
              type="checkbox"
              checked={includePhotosPdf}
              onChange={(e) => setIncludePhotosPdf(e.target.checked)}
            />
            <span>Lampiran Foto Selfie di PDF</span>
          </label>

          <button
            type="button"
            onClick={() => selectedEventId && loadMonitoringDetail(selectedEventId)}
            className="min-h-[40px] px-3 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Segarkan</span>
          </button>

          <button
            type="button"
            disabled={!detail || downloadingPdf}
            onClick={handleExportPdf}
            className="min-h-[40px] px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
          >
            <Download size={15} />
            <span>{downloadingPdf ? 'Menyusun PDF...' : 'Cetak / Unduh PDF Resmi'}</span>
          </button>
        </div>
      </div>

      {loading || !detail ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] animate-pulse" />
      ) : (
        <>
          {/* Clickable Interactive KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => setFilterTab('present')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                filterTab === 'present'
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-950/40'
                  : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 font-bold">
                <span>Sudah Presensi</span>
                <CheckCircle2 size={16} />
              </div>
              <p className="text-2xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {detail.summary.presentCount}
                <span className="text-xs font-semibold text-text-secondary ml-1.5">
                  ({detail.summary.attendancePercentage}%)
                </span>
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                {detail.summary.presentGpsCount} GPS • {detail.summary.presentManualCount} Manual
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('absent')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                filterTab === 'absent'
                  ? 'border-slate-500 ring-2 ring-slate-500/20 bg-slate-50 dark:bg-slate-900/50'
                  : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-text-secondary font-bold">
                <span>Belum Presensi</span>
                <Users size={16} />
              </div>
              <p className="text-2xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {detail.summary.absentCount}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Dari {detail.summary.totalParticipants} peserta
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('manual')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                filterTab === 'manual'
                  ? 'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/70 dark:bg-amber-950/40'
                  : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-300 font-bold">
                <span>Verifikasi Manual</span>
                <FileCheck size={16} />
              </div>
              <p className="text-2xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {detail.summary.pendingManualCount}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">Menunggu persetujuan</p>
            </button>

            <button
              type="button"
              onClick={() => setFilterTab('rejected')}
              className={`rounded-2xl border p-3.5 text-left transition-all ${
                filterTab === 'rejected'
                  ? 'border-red-500 ring-2 ring-red-500/20 bg-red-50/70 dark:bg-red-950/40'
                  : 'border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18]'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-red-700 dark:text-red-300 font-bold">
                <span>Ditolak / Anomali</span>
                <ShieldAlert size={16} />
              </div>
              <p className="text-2xl font-extrabold text-text-primary dark:text-text-darkPrimary mt-1 tabular-nums">
                {detail.summary.rejectedCount}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">Log keamanan &amp; blokir</p>
            </button>

            <div className="col-span-2 md:col-span-1 rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-3.5">
              <div className="flex items-center justify-between text-xs text-primary font-bold">
                <span>Titik Geofence</span>
                <MapPin size={16} />
              </div>
              <p className="text-xs font-bold text-text-primary dark:text-text-darkPrimary mt-1.5 line-clamp-1">
                {detail.event.locationNameSnapshot}
              </p>
              <p className="text-[11px] text-text-secondary mt-0.5">
                Radius {detail.event.snapshotRadiusMeters} m
              </p>
            </div>
          </div>

          {/* Drilldown Lists (Responsive Mobile Cards + Desktop Table) */}
          {filterTab === 'present' && (
            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] overflow-hidden shadow-sm">
              <div className="px-4 py-3 border-b border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-sm font-bold">Daftar Pegawai Sudah Presensi</h4>
                  <span className="text-xs text-text-secondary">
                    {detail.presentList.length} orang
                    {activePhotoCount > 0 ? ` • ${activePhotoCount} arsip foto` : ''}
                  </span>
                </div>
                {activePhotoCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPurgeConfirm({
                        mode: 'event',
                        eventId: detail.event.id,
                        eventTitle: detail.event.title,
                        photoCount: activePhotoCount,
                      })
                    }
                    className="min-h-[34px] px-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Trash2 size={13} />
                    <span>Hapus Semua Foto ({activePhotoCount})</span>
                  </button>
                )}
              </div>

              {detail.presentList.length === 0 ? (
                <div className="p-8 text-center text-xs text-text-secondary">
                  Belum ada peserta yang mencatat kehadiran pada kegiatan ini.
                </div>
              ) : (
                <>
                  {/* Mobile Cards */}
                  <div className="divide-y divide-[#DCE5E0] dark:divide-[#273B31] md:hidden">
                    {detail.presentList.map((r) => (
                      <div key={r.id} className="p-3.5 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-sm text-text-primary dark:text-text-darkPrimary">
                              {r.employeeName}
                            </p>
                            <p className="text-[11px] text-text-secondary">
                              {r.employeeNip || '-'} • {r.employeePosition || '-'}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              r.attendanceMode === 'manual_approved'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {r.attendanceMode === 'manual_approved'
                              ? 'Manual Disetujui'
                              : 'GPS Valid'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-text-secondary">
                          <span>
                            Pukul <b>{r.checkedInTimeWita}</b> •{' '}
                            {r.distanceMeters !== null && r.distanceMeters !== undefined
                              ? `${Math.round(r.distanceMeters)} m`
                              : 'Verifikasi Manual'}
                          </span>
                          {r.photoId && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setZoomPhoto({
                                    url: extAttendanceApi.getPhotoUrl(r.photoId!),
                                    caption: `${r.employeeName} (${r.checkedInTimeWita})`,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-emerald-800 font-bold flex items-center gap-1"
                              >
                                <Camera size={12} />
                                <span>Foto</span>
                              </button>
                              <button
                                type="button"
                                title="Hapus arsip foto individu"
                                onClick={() =>
                                  setPurgeConfirm({
                                    mode: 'single',
                                    photoId: r.photoId!,
                                    employeeName: r.employeeName,
                                    label: `Selfie presensi (${r.checkedInTimeWita})`,
                                  })
                                }
                                className="px-2 py-1 rounded-lg border border-red-200 bg-red-50 text-red-700 font-bold flex items-center gap-1"
                              >
                                <Trash2 size={12} />
                                <span>Hapus</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8FAF9] dark:bg-[#16231D] text-text-secondary uppercase text-[11px]">
                        <tr>
                          <th className="px-4 py-2.5">Pegawai</th>
                          <th className="px-3 py-2.5">Waktu (WITA)</th>
                          <th className="px-3 py-2.5">Metode &amp; Validasi</th>
                          <th className="px-3 py-2.5">Jarak / Akurasi</th>
                          <th className="px-3 py-2.5">Perangkat</th>
                          <th className="px-4 py-2.5 text-right">Bukti Selfie</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DCE5E0] dark:divide-[#273B31]">
                        {detail.presentList.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F8FAF9]/60 dark:hover:bg-[#182921]/50">
                            <td className="px-4 py-2.5">
                              <p className="font-bold text-text-primary dark:text-text-darkPrimary">
                                {r.employeeName}
                              </p>
                              <p className="text-[11px] text-text-secondary">
                                {r.employeeNip || '-'} • {r.employeePosition || '-'}
                              </p>
                            </td>
                            <td className="px-3 py-2.5 font-semibold tabular-nums">
                              {r.checkedInTimeWita}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  r.attendanceMode === 'manual_approved'
                                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                }`}
                              >
                                {r.attendanceMode === 'manual_approved'
                                  ? 'Hadir (Manual Disetujui)'
                                  : 'Hadir (GPS Valid)'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              {r.distanceMeters !== null && r.distanceMeters !== undefined
                                ? `${Math.round(r.distanceMeters)} m (±${Math.round(r.gpsAccuracyMeters || 0)} m)`
                                : 'Manual'}
                            </td>
                            <td className="px-3 py-2.5">
                              <p>{r.deviceModel || '-'}</p>
                              <p className="text-[10px] font-mono text-text-secondary">
                                {r.maskedDeviceKey}
                              </p>
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              {r.photoId ? (
                                <div className="inline-flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setZoomPhoto({
                                        url: extAttendanceApi.getPhotoUrl(r.photoId!),
                                        caption: `${r.employeeName} • ${r.checkedInTimeWita}`,
                                      })
                                    }
                                    className="px-3 py-1 rounded-lg bg-[#ECFDF5] text-emerald-800 font-bold inline-flex items-center gap-1 hover:bg-emerald-100"
                                  >
                                    <Camera size={13} />
                                    <span>Lihat Foto</span>
                                  </button>
                                  <button
                                    type="button"
                                    title="Hapus arsip foto individu (data hadir tetap utuh)"
                                    onClick={() =>
                                      setPurgeConfirm({
                                        mode: 'single',
                                        photoId: r.photoId!,
                                        employeeName: r.employeeName,
                                        label: `Selfie presensi (${r.checkedInTimeWita})`,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold inline-flex items-center gap-1"
                                  >
                                    <Trash2 size={13} />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-text-secondary">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {filterTab === 'absent' && (
            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 space-y-2">
              <h4 className="text-sm font-bold mb-2">
                Peserta Belum Melakukan Presensi ({detail.absentList.length})
              </h4>
              {detail.absentList.length === 0 ? (
                <p className="text-xs text-emerald-600 font-semibold">
                  Seluruh peserta telah mencatat presensi.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {detail.absentList.map((a) => (
                    <div
                      key={a.employeeId}
                      className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] p-3 text-xs"
                    >
                      <p className="font-bold text-text-primary dark:text-text-darkPrimary">
                        {a.name}
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        {a.nip || '-'} • {a.position || a.type || '-'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {filterTab === 'manual' && (
            <div className="space-y-3">
              {detail.manualQueue.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-8 text-center text-xs text-text-secondary">
                  Tidak ada pengajuan verifikasi manual pada kegiatan ini.
                </div>
              ) : (
                detail.manualQueue.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            m.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : m.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {m.status === 'pending'
                            ? 'Menunggu Verifikasi'
                            : m.status === 'approved'
                            ? 'Disetujui'
                            : 'Ditolak'}
                        </span>
                        <span className="text-text-secondary font-mono">
                          {m.technicalIssueType}
                        </span>
                      </div>
                      <p className="text-sm font-bold">{m.employeeName}</p>
                      <p className="text-text-secondary">{m.reason}</p>
                      {m.reviewNotes && (
                        <p className="text-xs font-semibold text-primary">
                          Catatan Pemeriksa: {m.reviewNotes}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {m.evidencePhotoId && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setZoomPhoto({
                                url: extAttendanceApi.getPhotoUrl(m.evidencePhotoId!),
                                caption: `Bukti Manual: ${m.employeeName}`,
                              })
                            }
                            className="min-h-[38px] px-3 rounded-xl border border-[#DCE5E0] text-xs font-bold"
                          >
                            Foto Bukti
                          </button>
                          <button
                            type="button"
                            title="Hapus foto bukti"
                            onClick={() =>
                              setPurgeConfirm({
                                mode: 'single',
                                photoId: m.evidencePhotoId!,
                                employeeName: m.employeeName,
                                label: 'Foto bukti verifikasi manual',
                              })
                            }
                            className="min-h-[38px] px-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Trash2 size={13} />
                            <span>Hapus Foto</span>
                          </button>
                        </>
                      )}
                      {m.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewReq(m);
                            setReviewNotes('');
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Clock size={14} />
                          <span>Proses Verifikasi</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {filterTab === 'rejected' && (
            <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 space-y-2.5">
              <h4 className="text-sm font-bold flex items-center gap-1.5 text-red-700 dark:text-red-400">
                <AlertOctagon size={16} />
                <span>Log Percobaan Ditolak &amp; Anomali Keamanan</span>
              </h4>
              {detail.securityLogs.length === 0 ? (
                <p className="text-xs text-text-secondary">
                  Tidak ada anomali atau penolakan tercatat pada kegiatan ini.
                </p>
              ) : (
                <div className="space-y-2">
                  {detail.securityLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-[#DCE5E0] dark:border-[#273B31] p-3 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold">
                          {log.employeeName || log.userId || 'Pengguna'} —{' '}
                          <span className="font-mono text-red-600">{log.eventCode}</span>
                        </p>
                        <p className="text-[11px] text-text-secondary mt-0.5">
                          Outcome: <b>{log.outcome}</b> • Severity: {log.severity}
                        </p>
                      </div>
                      <span className="text-[11px] text-text-secondary tabular-nums shrink-0">
                        {new Date(log.createdAt).toLocaleTimeString('id-ID', {
                          timeZone: 'Asia/Makassar',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* PHOTO ARCHIVE DELETE CONFIRMATION DIALOG */}
      {purgeConfirm && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => !purgeBusy && setPurgeConfirm(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary">
                  {purgeConfirm.mode === 'event'
                    ? 'Hapus Semua Arsip Foto Kegiatan?'
                    : 'Hapus Foto Presensi Individu?'}
                </h3>
                <p className="text-xs text-text-secondary mt-1">
                  {purgeConfirm.mode === 'event' ? (
                    <>
                      Sebanyak <b>{purgeConfirm.photoCount} foto selfie</b> pada kegiatan{' '}
                      <b>“{purgeConfirm.eventTitle}”</b> akan dihapus permanen dari penyimpanan VPS.
                    </>
                  ) : (
                    <>
                      {purgeConfirm.label} milik <b>{purgeConfirm.employeeName}</b> akan dihapus
                      permanen dari penyimpanan VPS.
                    </>
                  )}
                </p>
              </div>
              <button
                type="button"
                disabled={purgeBusy}
                onClick={() => setPurgeConfirm(null)}
                className="p-1.5 text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/50 p-3 text-[11px] text-emerald-900 dark:text-emerald-200">
              Catatan: Data kehadiran (status <b>Hadir</b>, waktu WITA, jarak GPS, dan cetak PDF
              Daftar Hadir) <b>tidak akan terhapus</b>. Penghapusan tercatat di Audit Log.
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={purgeBusy}
                onClick={() => setPurgeConfirm(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[#DCE5E0] text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={purgeBusy}
                onClick={handleConfirmPurgePhotos}
                className="min-h-[40px] px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <Trash2 size={14} />
                <span>{purgeBusy ? 'Menghapus...' : 'Ya, Hapus Foto'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL REVIEW DIALOG */}
      {reviewReq && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => !reviewBusy && setReviewReq(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold">Keputusan Verifikasi Manual</h3>
                <p className="text-xs text-text-secondary">{reviewReq.employeeName}</p>
              </div>
              <button type="button" onClick={() => setReviewReq(null)} className="p-1.5 text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div className="rounded-xl bg-[#F8FAF9] dark:bg-[#182921] p-3 text-xs space-y-1">
              <p className="font-bold">Kendala: {reviewReq.technicalIssueType}</p>
              <p className="text-text-secondary">{reviewReq.reason}</p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold">Catatan Verifikator / Alasan Keputusan</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Misal: Kehadiran dikonfirmasi langsung oleh panitia/pimpinan di lokasi."
                className="w-full rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => handleProcessManual('rejected')}
                className="min-h-[42px] rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-bold"
              >
                Tolak Pengajuan
              </button>
              <button
                type="button"
                disabled={reviewBusy}
                onClick={() => handleProcessManual('approved')}
                className="min-h-[42px] rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1"
              >
                <Check size={15} />
                <span>Setujui Hadir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHOTO ZOOM MODAL */}
      {zoomPhoto && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-[#0a1410] border border-[#273B31] p-3 space-y-2"
          >
            <div className="flex items-center justify-between text-white text-xs px-1">
              <span className="font-bold truncate">{zoomPhoto.caption}</span>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                className="p-1.5 rounded-lg bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <img
              src={zoomPhoto.url}
              alt={zoomPhoto.caption}
              className="w-full max-h-[70dvh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
