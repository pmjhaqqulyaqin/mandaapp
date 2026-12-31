import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileWarning,
  History,
  KeyRound,
  Lock,
  MapPin,
  Navigation,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  base64ToSelfieFile,
  generateUuidV4,
  getPresensiSecurityPlugin,
  isNativeAndroidAttendanceSupported,
  type CaptureSelfieResult,
  type DeviceKeyInfoResult,
  type LocationSignResult,
} from '@/lib/nativePresensiSecurity';
import { ExtApiError, extAttendanceApi } from './api';
import { ServerCountdown } from './ServerCountdown';
import type {
  ExtAttendanceEventItem,
  ExtAttendanceRecordItem,
  ExtEventsListResponse,
  ExtManualRequestItem,
} from './types';

interface Props {
  userId: string;
  userName: string;
  focusEventId?: string | null;
  onFocusConsumed?: () => void;
}

const WINDOW_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  SEDANG_BERLANGSUNG: {
    label: 'Sedang Berlangsung',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
  },
  SEGERA_DIBUKA: {
    label: 'Segera Dibuka',
    cls: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  },
  BELUM_DIBUKA: {
    label: 'Belum Dibuka',
    cls: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700',
  },
  DITUTUP: {
    label: 'Ditutup',
    cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/50',
  },
  SELESAI: {
    label: 'Selesai',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-400 dark:border-slate-700',
  },
};

function formatDateIndo(dateStr: string): string {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    return `${d} ${months[(m || 1) - 1]} ${y}`;
  } catch {
    return dateStr;
  }
}

export const StaffAttendanceView: React.FC<Props> = ({
  userId,
  focusEventId,
  onFocusConsumed,
}) => {
  const isNativeApk = useMemo(() => isNativeAndroidAttendanceSupported(), []);
  const [subTab, setSubTab] = useState<'events' | 'history'>('events');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ExtEventsListResponse | null>(null);
  const [historyData, setHistoryData] = useState<{
    records: ExtAttendanceRecordItem[];
    manualRequests: ExtManualRequestItem[];
  }>({ records: [], manualRequests: [] });

  const [nativeKeyInfo, setNativeKeyInfo] = useState<DeviceKeyInfoResult | null>(null);
  const [registerBusy, setRegisterBusy] = useState(false);

  // Active check-in sheet state
  const [activeEvent, setActiveEvent] = useState<ExtAttendanceEventItem | null>(null);
  const [step, setStep] = useState<'detail' | 'checking_gps' | 'gps_valid' | 'gps_error' | 'selfie_ready' | 'submitted'>('detail');
  const [gpsCheckResult, setGpsCheckResult] = useState<{
    nativeLoc?: LocationSignResult;
    serverValid: boolean;
    outcome: string;
    code: string;
    message: string;
    distanceMeters?: number;
    accuracyMeters?: number;
    canSubmitManualRequest?: boolean;
    submitChallenge?: {
      challengeId: string;
      nonce: string;
      expiresAt: string;
    };
  } | null>(null);
  const [selfieData, setSelfieData] = useState<CaptureSelfieResult | null>(null);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<ExtAttendanceRecordItem | null>(null);

  // Manual request modal state
  const [manualModalEvent, setManualModalEvent] = useState<ExtAttendanceEventItem | null>(null);
  const [manualIssueType, setManualIssueType] = useState<string>('gps_unavailable');
  const [manualReason, setManualReason] = useState('');
  const [manualEvidenceSelfie, setManualEvidenceSelfie] = useState<CaptureSelfieResult | null>(null);
  const [manualBusy, setManualBusy] = useState(false);

  // Photo lightbox
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  const serverOffsetMs = useMemo(() => {
    if (!data?.serverNowIso) return 0;
    return new Date(data.serverNowIso).getTime() - Date.now();
  }, [data?.serverNowIso]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      let keyInfo: DeviceKeyInfoResult | null = null;
      if (isNativeApk) {
        try {
          keyInfo = await getPresensiSecurityPlugin().getDeviceKeyInfo();
          setNativeKeyInfo(keyInfo);
        } catch {
          setNativeKeyInfo(null);
        }
      }

      const [eventsRes, histRes] = await Promise.all([
        extAttendanceApi.listEvents(keyInfo?.deviceKeyId || null),
        extAttendanceApi.getMyHistory(),
      ]);
      setData(eventsRes);
      setHistoryData(histRes);
    } catch (err: any) {
      toast.error(err?.message || 'Gagal memuat daftar kegiatan eksternal.');
    } finally {
      setLoading(false);
    }
  }, [isNativeApk]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onEmployeeLinked = () => {
      loadAll();
    };
    window.addEventListener('mandaapp:employee-linked', onEmployeeLinked);
    return () => window.removeEventListener('mandaapp:employee-linked', onEmployeeLinked);
  }, [loadAll]);

  // Auto-buka lembaran check-in ketika user datang dari pengingat / FCM deep link (?focusEventId=...)
  useEffect(() => {
    if (!focusEventId || loading || !data?.events) return;
    const targetEv = data.events.find((e) => e.id === focusEventId);
    if (targetEv) {
      setSubTab('events');
      const isPresent = targetEv.myAttendance?.status === 'hadir';
      const isPendingManual = targetEv.myManualRequest?.status === 'pending';
      if (targetEv.windowStatus === 'SEDANG_BERLANGSUNG' && !isPresent && !isPendingManual) {
        setActiveEvent(targetEv);
        setStep('detail');
        setGpsCheckResult(null);
        setSelfieData(null);
        setSubmittedRecord(null);
      }
    }
    onFocusConsumed?.();
  }, [focusEventId, loading, data, onFocusConsumed]);

  const handleRegisterDevice = async () => {
    if (data?.needsEmployeeLink) {
      toast.error('Tautkan Data Pegawai (GTK) Anda di menu Profil terlebih dahulu.');
      window.dispatchEvent(
        new CustomEvent('mandaapp:open-profile-modal', { detail: { view: 'link-nip' } })
      );
      return;
    }

    if (!isNativeApk) {
      toast.error('Pendaftaran perangkat hanya dapat dilakukan dari aplikasi Android MANDALOTIM App.');
      return;
    }

    setRegisterBusy(true);
    try {
      const challenge = await extAttendanceApi.requestDeviceChallenge(nativeKeyInfo?.deviceKeyId || null);
      const signed = await getPresensiSecurityPlugin().prepareDeviceRegistration({
        userId,
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
      });

      const res = await extAttendanceApi.registerDevice({
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        deviceKeyId: signed.deviceKeyId,
        publicKeyPem: signed.publicKeyPem,
        signature: signed.signature,
        attestationChain: signed.attestationChain,
        integrityToken: signed.integrityToken,
        deviceMeta: signed.deviceMeta,
      });

      if (res.status === 'active') {
        toast.success('Perangkat berhasil didaftarkan & langsung aktif untuk presensi!');
      } else {
        toast.info(
          'Pendaftaran perangkat dicatat. Menunggu tinjauan Admin karena validasi integritas perangkat belum terverifikasi otomatis.'
        );
      }
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mendaftarkan perangkat.');
      await loadAll();
    } finally {
      setRegisterBusy(false);
    }
  };

  const openCheckInSheet = (ev: ExtAttendanceEventItem) => {
    setActiveEvent(ev);
    setStep('detail');
    setGpsCheckResult(null);
    setSelfieData(null);
    setSubmittedRecord(null);
  };

  const handleCheckLocation = async () => {
    if (!activeEvent) return;
    if (!isNativeApk) {
      toast.error('Gunakan aplikasi Android resmi untuk memeriksa GPS dan melakukan presensi.');
      return;
    }

    setStep('checking_gps');
    setGpsCheckResult(null);

    try {
      const deviceKeyId = nativeKeyInfo?.deviceKeyId || null;
      const challenge = await extAttendanceApi.requestAttendanceChallenge(activeEvent.id, deviceKeyId);
      const locRes = await getPresensiSecurityPlugin().collectLocationAndSign({
        userId,
        eventId: activeEvent.id,
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
      });

      if (!locRes.gpsEnabled || locRes.lat === undefined || locRes.lng === undefined) {
        setGpsCheckResult({
          nativeLoc: locRes,
          serverValid: false,
          outcome: 'TIDAK_DAPAT_DIVERIFIKASI',
          code: locRes.code || 'GPS_UNAVAILABLE',
          message:
            locRes.message ||
            'Tidak dapat membaca koordinat GPS perangkat. Aktifkan Lokasi Presisi dan coba lagi.',
          canSubmitManualRequest: data?.settings?.allowManualVerification ?? true,
        });
        setStep('gps_error');
        return;
      }

      const verifyRes = await extAttendanceApi.validateLocation(activeEvent.id, {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        deviceKeyId: locRes.deviceKeyId!,
        signature: locRes.signature!,
        lat: locRes.lat,
        lng: locRes.lng,
        accuracy: locRes.accuracy || 999,
        locationCapturedAtMs: locRes.locationCapturedAtMs || Date.now(),
        isMock: Boolean(locRes.isMock),
        emulatorSuspected: Boolean(locRes.emulatorSuspected),
        rootSuspected: Boolean(locRes.rootSuspected),
        devMockSettingEnabled: Boolean(locRes.devMockSettingEnabled),
        integrityToken: locRes.integrityToken,
      });

      setGpsCheckResult({
        nativeLoc: locRes,
        serverValid: verifyRes.eligible,
        outcome: verifyRes.outcome,
        code: verifyRes.code,
        message: verifyRes.message,
        distanceMeters: verifyRes.distanceMeters,
        accuracyMeters: verifyRes.accuracyMeters,
        canSubmitManualRequest: verifyRes.canSubmitManualRequest,
        submitChallenge: verifyRes.submitChallenge,
      });

      setStep(verifyRes.eligible ? 'gps_valid' : 'gps_error');
    } catch (err: any) {
      const code = err instanceof ExtApiError ? err.code : 'LOCATION_CHECK_FAILED';
      setGpsCheckResult({
        serverValid: false,
        outcome: code === 'DEVICE_BOUND_TO_OTHER_USER' ? 'DITOLAK' : 'TIDAK_DAPAT_DIVERIFIKASI',
        code,
        message: err?.message || 'Gagal memverifikasi lokasi dan perangkat.',
        canSubmitManualRequest:
          code !== 'DEVICE_BOUND_TO_OTHER_USER' &&
          code !== 'MOCK_LOCATION_DETECTED' &&
          (data?.settings?.allowManualVerification ?? true),
      });
      setStep('gps_error');
    }
  };

  const handleCaptureSelfie = async () => {
    if (!activeEvent || !isNativeApk) return;
    try {
      const res = await getPresensiSecurityPlugin().captureSelfie({
        eventTitle: activeEvent.title,
      });
      setSelfieData(res);
      setStep('selfie_ready');
    } catch (err: any) {
      toast.error(err?.message || 'Pengambilan selfie dibatalkan atau gagal.');
    }
  };

  const handleSubmitFinalAttendance = async () => {
    if (!activeEvent || !gpsCheckResult?.submitChallenge || !selfieData) return;
    setSubmitBusy(true);
    try {
      const idempotencyKey = generateUuidV4();
      const signedSubmit = await getPresensiSecurityPlugin().signAttendanceSubmission({
        userId,
        eventId: activeEvent.id,
        challengeId: gpsCheckResult.submitChallenge.challengeId,
        nonce: gpsCheckResult.submitChallenge.nonce,
        idempotencyKey,
        photoHash: selfieData.photoHash,
      });

      const selfieExt = selfieData.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const selfieFile = base64ToSelfieFile(
        selfieData.photoBase64,
        `selfie_${activeEvent.id.slice(0, 8)}.${selfieExt}`,
        selfieData.mimeType || 'image/jpeg'
      );
      const fd = new FormData();
      fd.append('selfie', selfieFile);
      fd.append(
        'payloadJson',
        JSON.stringify({
          challengeId: gpsCheckResult.submitChallenge.challengeId,
          nonce: gpsCheckResult.submitChallenge.nonce,
          idempotencyKey,
          deviceKeyId: signedSubmit.deviceKeyId,
          signature: signedSubmit.signature,
          lat: signedSubmit.lat,
          lng: signedSubmit.lng,
          accuracy: signedSubmit.accuracy,
          locationCapturedAtMs: signedSubmit.locationCapturedAtMs,
          isMock: signedSubmit.isMock,
          emulatorSuspected: signedSubmit.emulatorSuspected,
          rootSuspected: signedSubmit.rootSuspected,
          devMockSettingEnabled: signedSubmit.devMockSettingEnabled,
          integrityToken: signedSubmit.integrityToken,
          photoHash: selfieData.photoHash,
        })
      );

      const created = await extAttendanceApi.submitAttendance(activeEvent.id, fd);
      setSubmittedRecord(created);
      setStep('submitted');
      toast.success('Presensi kegiatan berhasil dicatat!');
      window.dispatchEvent(new CustomEvent('mandaapp:ext-attendance-changed'));
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim presensi. Silakan periksa lokasi ulang.');
      // If challenge expired or location moved outside radius, allow quick retry
      setStep('gps_error');
      setGpsCheckResult((prev) => ({
        ...(prev || { serverValid: false, outcome: 'DITOLAK', code: 'SUBMIT_FAILED' }),
        serverValid: false,
        outcome: err instanceof ExtApiError && err.code === 'MOCK_LOCATION_DETECTED' ? 'DITOLAK' : 'TIDAK_DAPAT_DIVERIFIKASI',
        code: err instanceof ExtApiError ? err.code : 'SUBMIT_FAILED',
        message: err?.message || 'Gagal mengirim presensi.',
        canSubmitManualRequest: data?.settings?.allowManualVerification ?? true,
      }));
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleOpenManualRequest = (ev: ExtAttendanceEventItem) => {
    setActiveEvent(null);
    setManualModalEvent(ev);
    setManualIssueType('gps_unavailable');
    setManualReason('');
    setManualEvidenceSelfie(null);
  };

  const handleSubmitManualRequest = async () => {
    if (!manualModalEvent) return;
    if (manualReason.trim().length < 10) {
      toast.error('Jelaskan alasan/kendala teknis di lapangan secara singkat (min. 10 karakter).');
      return;
    }
    setManualBusy(true);
    try {
      const fd = new FormData();
      fd.append('technicalIssueType', manualIssueType);
      fd.append('reason', manualReason.trim());
      if (gpsCheckResult?.nativeLoc?.lat !== undefined) {
        fd.append('reportedLat', String(gpsCheckResult.nativeLoc.lat));
      }
      if (gpsCheckResult?.nativeLoc?.lng !== undefined) {
        fd.append('reportedLng', String(gpsCheckResult.nativeLoc.lng));
      }
      if (manualEvidenceSelfie) {
        const evidenceExt = manualEvidenceSelfie.mimeType === 'image/webp' ? 'webp' : 'jpg';
        fd.append(
          'evidencePhoto',
          base64ToSelfieFile(
            manualEvidenceSelfie.photoBase64,
            `manual_evidence.${evidenceExt}`,
            manualEvidenceSelfie.mimeType || 'image/jpeg'
          )
        );
      }
      await extAttendanceApi.submitManualRequest(manualModalEvent.id, fd);
      toast.success('Pengajuan verifikasi manual berhasil dikirim ke Pimpinan/Admin.');
      window.dispatchEvent(new CustomEvent('mandaapp:ext-attendance-changed'));
      setManualModalEvent(null);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Gagal mengirim pengajuan verifikasi manual.');
    } finally {
      setManualBusy(false);
    }
  };

  const renderDeviceBindingCard = () => {
    if (!isNativeApk) {
      return (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 dark:bg-amber-950/30 dark:border-amber-800/50 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Smartphone size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
              Presensi GPS &amp; Selfie Memerlukan MANDALOTIM App Android
            </p>
            <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
              Demi mencegah Fake GPS, unggah galeri, dan titip absen, pengiriman presensi kegiatan
              eksternal dikunci khusus pada aplikasi Android resmi. Melalui browser Anda tetap dapat
              memantau jadwal kegiatan &amp; riwayat kehadiran.
            </p>
          </div>
        </div>
      );
    }

    const st = data?.deviceStatus;
    if (!st) return null;

    if (st.bindingState === 'bound_to_me') {
      return (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-800/60 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Perangkat Terikat &amp; Aktif
              </p>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 truncate">
                {st.myActiveDevice?.deviceModel || nativeKeyInfo?.deviceMeta?.model} •{' '}
                <span className="font-mono">{st.myActiveDevice?.maskedKey}</span>
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shrink-0">
            Terverifikasi
          </span>
        </div>
      );
    }

    if (st.bindingState === 'bound_to_other_user') {
      return (
        <div className="rounded-2xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800/60 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 flex items-center justify-center shrink-0">
            <Lock size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-red-900 dark:text-red-200">
              Perangkat Terikat pada Akun Lain
            </p>
            <p className="text-xs text-red-800 dark:text-red-300 mt-1 leading-relaxed">
              {st.message}
            </p>
          </div>
        </div>
      );
    }

    if (st.bindingState === 'pending_approval') {
      return (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800/50 p-4 flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <Clock size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Menunggu Persetujuan Perangkat Admin
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                {st.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <RefreshCw size={14} />
            <span>Cek Status</span>
          </button>
        </div>
      );
    }

    if (st.bindingState === 'blocked') {
      return (
        <div className="rounded-2xl border border-red-300 bg-red-50 dark:bg-red-950/40 dark:border-red-800/60 p-4 flex items-start gap-3">
          <ShieldAlert size={20} className="text-red-600 shrink-0 mt-0.5" />
          <div className="text-xs text-red-800 dark:text-red-200">
            <p className="font-bold text-sm">Akses Perangkat Diblokir</p>
            <p className="mt-1">{st.message}</p>
          </div>
        </div>
      );
    }

    if (st.bindingState === 'reinstall_or_new_device') {
      return (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/35 dark:border-amber-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Perangkat Sebelumnya Sudah Terdaftar
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                Akun Anda sudah terikat pada perangkat{' '}
                <b>{st.myActiveDevice?.deviceModel || 'terdaftar sebelumnya'}</b>{' '}
                {st.myActiveDevice?.maskedKey && (
                  <span className="font-mono">({st.myActiveDevice.maskedKey})</span>
                )}
                . Jika Anda mereset HP, menghapus data aplikasi, menginstal ulang, atau berganti
                perangkat baru, <b>silakan hubungi Administrator</b> untuk mereset daftar HP Anda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
          >
            <RefreshCw size={14} />
            <span>Cek Status Ulang</span>
          </button>
        </div>
      );
    }

    // First-time registration (or freshly reset by Admin)
    return (
      <div className="rounded-2xl border border-emerald-200 bg-white dark:bg-[#121D18] dark:border-[#273B31] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <KeyRound size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
              Daftarkan Perangkat Anda untuk Presensi
            </p>
            <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-0.5 leading-relaxed">
              Akun GTK Anda sudah terhubung. Pendaftaran HP pertama akan langsung aktif otomatis
              tanpa persetujuan Admin. Satu akun hanya diikat pada satu HP fisik.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRegisterDevice}
          disabled={registerBusy}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0 disabled:opacity-60"
        >
          <KeyRound size={15} />
          <span>{registerBusy ? 'Memproses...' : 'Daftarkan HP Ini'}</span>
        </button>
      </div>
    );
  };

  if (loading && !data) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data?.needsEmployeeLink ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-950/35 dark:border-amber-800/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <ShieldAlert size={20} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200">
                {data.employeeLinkState === 'inactive'
                  ? 'Data Pegawai (GTK) Berstatus Tidak Aktif'
                  : 'Tautkan Data Pegawai (GTK) Terlebih Dahulu'}
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                {data.employeeLinkState === 'inactive'
                  ? 'Akun Anda terhubung ke data pegawai yang tidak aktif di menu Data Pegawai (GTK), sehingga tidak dapat mendaftarkan HP atau melakukan presensi kegiatan. Silakan hubungi Administrator.'
                  : 'Akun Anda belum tertaut dengan data pegawai (GTK), sehingga belum dapat mendaftarkan HP ini. Silakan tautkan data pegawai Anda di menu Profil terlebih dahulu, lalu kembali lagi untuk mendaftarkan HP.'}
              </p>
            </div>
          </div>

          {data.employeeLinkState !== 'inactive' && (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('mandaapp:open-profile-modal', { detail: { view: 'link-nip' } })
                )
              }
              className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-xs"
            >
              <KeyRound size={14} />
              <span>Tautkan di Menu Profil</span>
            </button>
          )}
        </div>
      ) : (
        renderDeviceBindingCard()
      )}

      {/* Segmented Sub-Navigation */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-[#EEF3F0] dark:bg-[#182921] border border-[#DCE5E0] dark:border-[#273B31]">
          <button
            type="button"
            onClick={() => setSubTab('events')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subTab === 'events'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary dark:text-text-darkSecondary'
            }`}
          >
            <Calendar size={14} />
            <span>Daftar Kegiatan ({data?.events?.length || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              subTab === 'history'
                ? 'bg-white dark:bg-[#121D18] text-primary shadow-sm'
                : 'text-text-secondary dark:text-text-darkSecondary'
            }`}
          >
            <History size={14} />
            <span>Riwayat ({historyData.records.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] text-xs font-semibold text-text-primary dark:text-text-darkPrimary flex items-center gap-1.5 hover:bg-[#F2F6F4]"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Muat Ulang</span>
        </button>
      </div>

      {/* EVENTS TAB */}
      {subTab === 'events' && (
        <div className="space-y-3">
          {(!data?.events || data.events.length === 0) ? (
            <div className="rounded-2xl border border-dashed border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-8 text-center">
              <Calendar size={32} className="mx-auto text-emerald-600/50 mb-2" />
              <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                Belum Ada Jadwal Kegiatan Eksternal
              </p>
              <p className="text-xs text-text-secondary dark:text-text-darkSecondary mt-1">
                Kegiatan apel, rapat dinas, atau workshop luar madrasah akan tampil di sini apabila
                Anda ditetapkan sebagai peserta.
              </p>
            </div>
          ) : (
            data.events.map((ev) => {
              const badge = WINDOW_BADGE_MAP[ev.windowStatus] || WINDOW_BADGE_MAP.BELUM_DIBUKA;
              const isPresent = ev.myAttendance?.status === 'hadir';
              const isPendingManual = ev.myManualRequest?.status === 'pending';
              const canStartCheckIn =
                ev.windowStatus === 'SEDANG_BERLANGSUNG' && !isPresent && !isPendingManual;

              return (
                <div
                  key={ev.id}
                  className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-[11px] font-medium text-text-secondary dark:text-text-darkSecondary">
                          {ev.eventType}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary leading-snug">
                        {ev.title}
                      </h3>
                    </div>

                    {isPresent && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shrink-0">
                        <CheckCircle2 size={13} />
                        <span>
                          {ev.myAttendance?.attendanceMode === 'manual_approved'
                            ? 'Hadir (Manual Disetujui)'
                            : 'Hadir (GPS Valid)'}
                        </span>
                      </span>
                    )}
                    {!isPresent && isPendingManual && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                        <Clock size={12} />
                        <span>Menunggu Verifikasi Manual</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-text-secondary dark:text-text-darkSecondary">
                    <div className="flex items-start gap-2">
                      <MapPin size={14} className="text-primary shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-text-primary dark:text-text-darkPrimary">
                          {ev.locationNameSnapshot}
                        </p>
                        {ev.locationAddressSnapshot && (
                          <p className="text-[11px] line-clamp-1">{ev.locationAddressSnapshot}</p>
                        )}
                        <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          Radius Geofence: {ev.snapshotRadiusMeters} m
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Clock size={14} className="text-primary shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-text-primary dark:text-text-darkPrimary">
                          {formatDateIndo(ev.eventDate)}
                        </p>
                        <p className="text-[11px] tabular-nums">
                          Acara: {ev.startTime} - {ev.endTime} WITA
                        </p>
                      </div>
                    </div>
                  </div>

                  <ServerCountdown
                    openIso={ev.checkinOpenAt}
                    closeIso={ev.checkinCloseAt}
                    windowStatus={ev.windowStatus}
                    serverOffsetMs={serverOffsetMs}
                  />

                  <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                    {isPresent && ev.myAttendance?.photoId && (
                      <button
                        type="button"
                        onClick={() => setPreviewPhotoUrl(extAttendanceApi.getPhotoUrl(ev.myAttendance!.photoId!))}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold text-text-primary dark:text-text-darkPrimary hover:bg-[#F2F6F4]"
                      >
                        Lihat Bukti Selfie
                      </button>
                    )}

                    {canStartCheckIn && (
                      <button
                        type="button"
                        onClick={() => openCheckInSheet(ev)}
                        className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                      >
                        <Navigation size={16} />
                        <span>Periksa Lokasi &amp; Presensi</span>
                      </button>
                    )}

                    {!isPresent &&
                      !isPendingManual &&
                      ev.windowStatus === 'SEDANG_BERLANGSUNG' &&
                      !isNativeApk &&
                      data?.settings?.allowManualVerification && (
                        <button
                          type="button"
                          onClick={() => handleOpenManualRequest(ev)}
                          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs font-bold flex items-center gap-1.5"
                        >
                          <FileWarning size={14} />
                          <span>Ajukan Verifikasi Manual</span>
                        </button>
                      )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* HISTORY TAB */}
      {subTab === 'history' && (
        <div className="space-y-3">
          {historyData.records.length === 0 && historyData.manualRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-8 text-center text-xs text-text-secondary">
              Belum ada riwayat presensi kegiatan eksternal.
            </div>
          ) : (
            <>
              {historyData.records.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#121D18] p-4 flex items-start justify-between gap-3 flex-wrap"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          rec.status === 'hadir'
                            ? rec.attendanceMode === 'manual_approved'
                              ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                              : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300'
                        }`}
                      >
                        {rec.status === 'hadir'
                          ? rec.attendanceMode === 'manual_approved'
                            ? 'Hadir (Manual Disetujui)'
                            : 'Hadir (GPS Valid)'
                          : 'Ditolak'}
                      </span>
                      <span className="text-[11px] text-text-secondary tabular-nums">
                        {formatDateIndo(rec.eventDate || '')}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                      {rec.eventTitle}
                    </p>
                    <p className="text-xs text-text-secondary dark:text-text-darkSecondary">
                      {rec.locationName} • Waktu:{' '}
                      {new Date(rec.checkedInAt).toLocaleTimeString('id-ID', {
                        timeZone: 'Asia/Makassar',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      WITA
                      {rec.distanceMeters !== null && rec.distanceMeters !== undefined
                        ? ` • Jarak ${Math.round(rec.distanceMeters)} m`
                        : ''}
                    </p>
                    {rec.rejectionReason && (
                      <p className="text-xs text-red-600 dark:text-red-400">{rec.rejectionReason}</p>
                    )}
                  </div>
                  {rec.photoId && (
                    <button
                      type="button"
                      onClick={() => setPreviewPhotoUrl(extAttendanceApi.getPhotoUrl(rec.photoId!))}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-semibold hover:bg-[#F2F6F4]"
                    >
                      Lihat Selfie
                    </button>
                  )}
                </div>
              ))}

              {historyData.manualRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16231D] p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-text-primary dark:text-text-darkPrimary">
                      Pengajuan Manual: {req.eventTitle}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        req.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : req.status === 'rejected'
                          ? 'bg-red-100 text-red-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Disetujui'
                        : req.status === 'rejected'
                        ? 'Ditolak'
                        : 'Menunggu Review'}
                    </span>
                  </div>
                  <p className="text-text-secondary">Alasan: {req.reason}</p>
                  {req.reviewNotes && (
                    <p className="text-text-primary dark:text-text-darkPrimary font-medium">
                      Catatan Pemeriksa: {req.reviewNotes}
                    </p>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* CHECK-IN STEPPER SHEET (MOBILE FIRST) */}
      {activeEvent && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !submitBusy && setActiveEvent(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            role="dialog"
            aria-modal="true"
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
              <div className="h-1.5 w-11 rounded-full bg-gray-300 dark:bg-gray-700" />
            </div>

            <div className="px-4 sm:px-5 pt-2 sm:pt-4 pb-3 border-b border-[#DCE5E0]/80 dark:border-[#273B31] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-primary uppercase tracking-wide">
                  Alur Presensi Keamanan 3 Langkah
                </p>
                <h3 className="text-base font-bold text-text-primary dark:text-text-darkPrimary truncate">
                  {activeEvent.title}
                </h3>
              </div>
              <button
                type="button"
                disabled={submitBusy}
                onClick={() => setActiveEvent(null)}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-[#182921] shrink-0"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 min-h-0 custom-scrollbar">
              {/* Visual 3-Step Bar */}
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                <div
                  className={`rounded-xl py-2 px-1 border ${
                    step === 'gps_valid' || step === 'selfie_ready' || step === 'submitted'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : step === 'checking_gps'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-[#F2F6F4] text-text-secondary border-[#DCE5E0] dark:bg-[#182921] dark:border-[#273B31]'
                  }`}
                >
                  1. Lokasi GPS
                </div>
                <div
                  className={`rounded-xl py-2 px-1 border ${
                    step === 'selfie_ready' || step === 'submitted'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-[#F2F6F4] text-text-secondary border-[#DCE5E0] dark:bg-[#182921] dark:border-[#273B31]'
                  }`}
                >
                  2. Selfie Langsung
                </div>
                <div
                  className={`rounded-xl py-2 px-1 border ${
                    step === 'submitted'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[#F2F6F4] text-text-secondary border-[#DCE5E0] dark:bg-[#182921] dark:border-[#273B31]'
                  }`}
                >
                  3. Terkirim
                </div>
              </div>

              <ServerCountdown
                openIso={activeEvent.checkinOpenAt}
                closeIso={activeEvent.checkinCloseAt}
                windowStatus={activeEvent.windowStatus}
                serverOffsetMs={serverOffsetMs}
              />

              {/* Location & Security Criteria Summary */}
              {step === 'detail' && (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] bg-[#F8FAF9] dark:bg-[#16231D] p-3.5 text-xs space-y-2">
                    <p className="font-bold text-text-primary dark:text-text-darkPrimary">
                      {activeEvent.locationNameSnapshot}
                    </p>
                    <p className="text-text-secondary">{activeEvent.locationAddressSnapshot || '-'}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
                        Radius: <b>{activeEvent.snapshotRadiusMeters} m</b>
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31]">
                        Maks. Akurasi GPS: <b>{activeEvent.effectiveMaxAccuracyMeters || 50} m</b>
                      </span>
                    </div>
                  </div>

                  {data?.deviceStatus?.bindingState !== 'bound_to_me' && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <b>Catatan Perangkat:</b> {data?.deviceStatus?.message}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleCheckLocation}
                    className="w-full min-h-[48px] rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Navigation size={18} />
                    <span>Periksa Lokasi GPS Sekarang</span>
                  </button>
                </div>
              )}

              {step === 'checking_gps' && (
                <div className="rounded-2xl border border-[#DCE5E0] dark:border-[#273B31] p-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center animate-pulse">
                    <Navigation size={24} />
                  </div>
                  <p className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                    Mencari Lokasi Presisi &amp; Memvalidasi Perangkat...
                  </p>
                  <p className="text-xs text-text-secondary">
                    Memeriksa GPS, jarak geofence di server, anti-mock GPS, Keystore perangkat, dan
                    Play Integrity.
                  </p>
                </div>
              )}

              {step === 'gps_error' && gpsCheckResult && (
                <div className="space-y-3">
                  <div
                    className={`rounded-2xl border p-4 space-y-2 ${
                      gpsCheckResult.outcome === 'DITOLAK'
                        ? 'border-red-300 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200 dark:border-red-800/60'
                        : 'border-amber-300 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-800/60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle size={20} className="shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-sm">
                          {gpsCheckResult.outcome === 'DITOLAK'
                            ? 'Pemeriksaan Keamanan / Lokasi Ditolak'
                            : 'Lokasi Belum Memenuhi Ketentuan'}
                        </p>
                        <p className="leading-relaxed">{gpsCheckResult.message}</p>
                        {gpsCheckResult.distanceMeters !== undefined && (
                          <p className="font-semibold tabular-nums pt-1">
                            Jarak terukur: {Math.round(gpsCheckResult.distanceMeters)} m • Akurasi GPS:{' '}
                            {Math.round(gpsCheckResult.accuracyMeters || 0)} m
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCheckLocation}
                      className="min-h-[46px] px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <RotateCcw size={15} />
                      <span>Periksa Ulang Lokasi</span>
                    </button>

                    {gpsCheckResult.canSubmitManualRequest && (
                      <button
                        type="button"
                        onClick={() => handleOpenManualRequest(activeEvent)}
                        className="min-h-[46px] px-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <FileWarning size={15} />
                        <span>Ajukan Verifikasi Manual</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {step === 'gps_valid' && gpsCheckResult && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800/60 p-4 flex items-start gap-3">
                    <CheckCircle2 size={20} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                      <p className="font-bold text-sm">Lokasi GPS &amp; Integritas Terverifikasi</p>
                      <p>{gpsCheckResult.message}</p>
                      <p className="font-semibold tabular-nums">
                        Jarak: {Math.round(gpsCheckResult.distanceMeters || 0)} m • Akurasi:{' '}
                        {Math.round(gpsCheckResult.accuracyMeters || 0)} m
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCaptureSelfie}
                    className="w-full min-h-[48px] rounded-2xl bg-primary hover:bg-primary/90 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Camera size={18} />
                    <span>Ambil Selfie Kamera Depan</span>
                  </button>
                  <p className="text-[11px] text-center text-text-secondary">
                    Kamera depan akan terbuka langsung di dalam aplikasi (tanpa unggah galeri).
                  </p>
                </div>
              )}

              {step === 'selfie_ready' && selfieData && (
                <div className="space-y-4">
                  <div className="rounded-2xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] bg-black aspect-[4/3] max-h-64 mx-auto">
                    <img
                      src={`data:${selfieData.mimeType || 'image/jpeg'};base64,${selfieData.photoBase64}`}
                      alt="Pratinjau Selfie Presensi"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="text-[11px] text-center text-text-secondary">
                    Foto siap ({Math.round(selfieData.sizeBytes / 1024)} KB) • Hash SHA-256 terikat ke
                    perangkat
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={submitBusy}
                      onClick={handleCaptureSelfie}
                      className="min-h-[46px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Camera size={15} />
                      <span>Foto Ulang</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitBusy}
                      onClick={handleSubmitFinalAttendance}
                      className="min-h-[46px] rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                    >
                      <Send size={15} />
                      <span>{submitBusy ? 'Mengirim...' : 'Kirim Presensi'}</span>
                    </button>
                  </div>
                </div>
              )}

              {step === 'submitted' && submittedRecord && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 dark:bg-emerald-950/40 dark:border-emerald-800/60 p-5 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-emerald-600 text-white mx-auto flex items-center justify-center">
                    <CheckCircle2 size={30} />
                  </div>
                  <h4 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
                    Presensi Berhasil Tercatat!
                  </h4>
                  <p className="text-xs text-emerald-900/90 dark:text-emerald-300">
                    Tercatat pada{' '}
                    <b>
                      {new Date(submittedRecord.checkedInAt).toLocaleTimeString('id-ID', {
                        timeZone: 'Asia/Makassar',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}{' '}
                      WITA
                    </b>{' '}
                    dengan jarak <b>{Math.round(submittedRecord.distanceMeters || 0)} m</b> dari
                    titik kegiatan.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveEvent(null)}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold"
                  >
                    Tutup &amp; Kembali ke Daftar Kegiatan
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MANUAL VERIFICATION REQUEST SHEET */}
      {manualModalEvent && (
        <div
          className="mp-mobile-overlay-sheet fixed inset-0 z-[2100] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !manualBusy && setManualModalEvent(null)}
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md max-h-[85dvh] flex flex-col bg-white dark:bg-[#121D18] border border-[#DCE5E0] dark:border-[#273B31] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-4 pt-4 pb-3 border-b border-[#DCE5E0]/80 dark:border-[#273B31] flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold text-amber-600 uppercase">Jalur Verifikasi Manual</p>
                <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary">
                  {manualModalEvent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setManualModalEvent(null)}
                className="p-2 rounded-lg text-gray-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto flex-1 min-h-0">
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 p-3 text-xs text-amber-900 dark:text-amber-200">
                Status presensi ini akan ditandai terpisah sebagai <b>Menunggu Review</b> hingga
                disetujui oleh Kepala / Wakil Kepala Madrasah / Admin.
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">Jenis Kendala Teknis *</label>
                <select
                  value={manualIssueType}
                  onChange={(e) => setManualIssueType(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 text-xs"
                >
                  <option value="gps_unavailable">Sinyal GPS lemah / berada di dalam gedung</option>
                  <option value="integrity_outage">Layanan Google Play Services / non-GMS bermasalah</option>
                  <option value="device_pending">Perangkat baru sedang menunggu persetujuan Admin</option>
                  <option value="hardware_incompatible">Kendala kamera / perangkat tidak kompatibel</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">Penjelasan &amp; Keterangan Lokasi *</label>
                <textarea
                  rows={3}
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  placeholder="Contoh: Sudah berada di Aula Kemenag namun akurasi GPS di dalam aula > 90 meter."
                  className="w-full rounded-xl border border-[#DCE5E0] dark:border-[#273B31] bg-white dark:bg-[#182921] px-3 py-2 text-xs"
                />
              </div>

              {isNativeApk && (
                <div className="space-y-2">
                  <label className="text-xs font-bold block">Bukti Foto Kamera (Opsional)</label>
                  {manualEvidenceSelfie ? (
                    <div className="flex items-center gap-3">
                      <img
                        src={`data:${manualEvidenceSelfie.mimeType || 'image/jpeg'};base64,${manualEvidenceSelfie.photoBase64}`}
                        alt="Bukti manual"
                        className="w-16 h-16 rounded-xl object-cover border"
                      />
                      <button
                        type="button"
                        onClick={() => setManualEvidenceSelfie(null)}
                        className="text-xs text-red-600 font-bold"
                      >
                        Hapus Foto
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const s = await getPresensiSecurityPlugin().captureSelfie({
                            eventTitle: `Bukti Manual: ${manualModalEvent.title}`,
                          });
                          setManualEvidenceSelfie(s);
                        } catch {
                          // cancelled
                        }
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#DCE5E0] dark:border-[#273B31] text-xs font-bold flex items-center gap-2"
                    >
                      <Camera size={14} />
                      <span>Ambil Foto Bukti Kehadiran</span>
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={manualBusy}
                onClick={handleSubmitManualRequest}
                className="w-full min-h-[46px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {manualBusy ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Verifikasi Manual'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROTECTED PHOTO LIGHTBOX */}
      {previewPhotoUrl && (
        <div
          className="mp-mobile-overlay-center fixed inset-0 z-[2100] flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" aria-hidden="true" />
          <div
            data-mp-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-md rounded-2xl bg-[#0a1410] border border-[#273B31] p-3 space-y-2"
          >
            <div className="flex items-center justify-between text-white text-xs px-1">
              <span className="font-bold">Foto Selfie Terlindungi (RBAC)</span>
              <button
                type="button"
                onClick={() => setPreviewPhotoUrl(null)}
                className="p-1.5 rounded-lg bg-white/10"
              >
                <X size={16} />
              </button>
            </div>
            <img
              src={previewPhotoUrl}
              alt="Foto Presensi"
              className="w-full max-h-[70dvh] object-contain rounded-xl bg-black"
            />
          </div>
        </div>
      )}
    </div>
  );
};
