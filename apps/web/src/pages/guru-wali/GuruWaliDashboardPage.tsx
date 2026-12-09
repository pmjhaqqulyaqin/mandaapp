import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Users, UserCheck, Compass, Sparkles, CalendarClock,
  ArrowRight, NotebookPen, ExternalLink, Copy, AlertCircle,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiClient } from '../../lib/api';
import { useGuruWali } from './GuruWaliContext';

export const GuruWaliDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { access } = useGuruWali();
  const [classLevel, setClassLevel] = useState<string>('ALL');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient<any>(`/guru-wali/dashboard?classLevel=${classLevel}`);
      setData(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat dashboard Guru Wali.');
    } finally {
      setLoading(false);
    }
  }, [classLevel]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const selfPortalUrl = typeof window !== 'undefined' ? `${window.location.origin}/guru-wali-mandiri` : '/guru-wali-mandiri';

  const copySelfLink = () => {
    navigator.clipboard?.writeText(selfPortalUrl);
    toast.success('Tautan portal mandiri murid disalin.');
  };

  return (
    <div className="space-y-4">
      {/* Hero & Quick Actions */}
      <div className="rounded-2xl bg-gradient-to-br from-indigo-700 via-teal-700 to-emerald-700 text-white p-5 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold uppercase tracking-wider">
              <Compass size={12} /> Pendampingan Longitudinal X–XII
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold mt-1.5">
              {access?.employeeName ? `Selamat Bertugas, ${access.employeeName}` : 'Dashboard Modul Guru Wali'}
            </h1>
            <p className="text-xs text-white/85 mt-1 max-w-2xl">
              Pendampingan potensi diri, target pengembangan (PDP), jurnal apresiatif (auto-draf LKH), dan pemetaan studi lanjut MAN 2 Lombok Timur.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white/15 border border-white/25 text-xs font-bold text-white outline-none [&>option]:text-gray-900"
            >
              <option value="ALL">Semua Angkatan</option>
              <option value="X">Kelas X</option>
              <option value="XI">Kelas XI</option>
              <option value="XII">Kelas XII</option>
            </select>
            <button
              type="button"
              onClick={() => navigate('/dashboard/guru-wali/jurnal')}
              className="px-3.5 py-2 rounded-xl bg-white text-teal-800 text-xs font-extrabold hover:bg-emerald-50 inline-flex items-center gap-1.5 shadow-sm"
            >
              <NotebookPen size={14} /> + Catat Jurnal Cepat
            </button>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase">Murid Dampingan</span>
            <Users size={16} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-gray-900 dark:text-white mt-1">
            {loading ? '...' : data?.totalMurid ?? 0}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">
            X: {data?.perTingkat?.X ?? 0} • XI: {data?.perTingkat?.XI ?? 0} • XII: {data?.perTingkat?.XII ?? 0}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase">Belum Profil Minat</span>
            <Sparkles size={16} className="text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-400 mt-1">
            {loading ? '...' : data?.belumProfilMinat ?? 0}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Kirim Token Mandiri Opsi A</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase">Belum Rencana Studi</span>
            <Compass size={16} className="text-teal-600" />
          </div>
          <div className="text-2xl font-extrabold text-teal-700 dark:text-teal-400 mt-1">
            {loading ? '...' : data?.belumRencanaStudi ?? 0}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Prioritaskan kelas XI–XII</p>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-gray-500 uppercase">Kesiapan Studi XII</span>
            <UserCheck size={16} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-1">
            {loading ? '...' : `${data?.kesiapanStudiXiiPct ?? 0}%`}
          </div>
          <p className="text-[11px] text-gray-500 mt-1">Target perhatian: {data?.targetPerluPerhatian ?? 0}</p>
        </div>
      </div>

      {/* Quick Banner Portal Mandiri Opsi A */}
      <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200/70 dark:border-indigo-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs text-indigo-900 dark:text-indigo-200">
          <strong>Portal Pengisian Mandiri Murid (Opsi A):</strong> Murid tidak memerlukan akun login. Terbitkan token sesi dari menu <em>Murid Dampingan</em> dan arahkan murid membuka <code className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-black/30 font-mono text-[11px]">/guru-wali-mandiri</code>.
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={copySelfLink}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1a1a1a] border border-indigo-200 dark:border-indigo-800 text-xs font-bold text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1"
          >
            <Copy size={13} /> Salin Link
          </button>
          <a
            href="/guru-wali-mandiri"
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1 hover:bg-indigo-700"
          >
            Buka <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Empty assignment notice */}
      {!loading && data?.totalMurid === 0 && (
        <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <AlertCircle size={18} className="shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Belum Ada Murid Dampingan Aktif Terpetakan.</strong>
            <p className="mt-1">
              {access?.canManagePenugasan
                ? 'Silakan buka menu Penetapan & Mapping untuk memetakan murid atau gunakan Auto-Distribute Merata.'
                : 'Admin atau Wakamad sedang menyiapkan pembagian kelompok murid dampingan untuk Anda.'}
            </p>
            {access?.canManagePenugasan && (
              <button
                type="button"
                onClick={() => navigate('/dashboard/guru-wali/pengaturan')}
                className="mt-2 px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold inline-flex items-center gap-1"
              >
                Kelola Penetapan Guru Wali <ArrowRight size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Two columns: Priorities + Next Schedules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">Prioritas Tindak Lanjut (Non-Stigma)</h2>
            <button
              type="button"
              onClick={() => navigate('/dashboard/guru-wali/murid')}
              className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline inline-flex items-center gap-1"
            >
              Semua Murid <ArrowRight size={13} />
            </button>
          </div>
          {(data?.prioritasTindakLanjut || []).length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">Semua murid dampingan terpantau berjalan baik.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.prioritasTindakLanjut.map((item: any) => (
                <div
                  key={item.studentId}
                  onClick={() => navigate(`/dashboard/guru-wali/murid?studentId=${item.studentId}`)}
                  className="p-3 rounded-xl border border-gray-100 dark:border-[#252525] hover:border-teal-400 cursor-pointer transition-colors flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-gray-900 dark:text-gray-100">
                      {item.fullName} <span className="text-gray-400 font-normal">• {item.className || '-'}</span>
                    </div>
                    <ul className="mt-1 space-y-0.5 text-[11px] text-gray-600 dark:text-gray-400">
                      {item.alasan.map((a: string, i: number) => (
                        <li key={i}>• {a}</li>
                      ))}
                    </ul>
                  </div>
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400 shrink-0">Buka 360° →</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-1.5">
              <CalendarClock size={15} className="text-indigo-600" /> Jadwal Pendampingan &amp; Konsultasi Ortu
            </h2>
          </div>
          {(data?.jadwalTerdekat || []).length === 0 ? (
            <p className="text-xs text-gray-400 py-6 text-center">Belum ada jadwal pertemuan berikutnya tercatat.</p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {data.jadwalTerdekat.map((j: any) => (
                <div
                  key={j.jurnalId}
                  onClick={() => navigate(`/dashboard/guru-wali/murid?studentId=${j.studentId}`)}
                  className="p-3 rounded-xl bg-gray-50/70 dark:bg-[#171717] border border-gray-100 dark:border-[#252525] hover:border-indigo-400 cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{j.fullName} ({j.className})</div>
                    <div className="text-[11px] text-gray-500 mt-0.5 truncate">{j.topik}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 text-[10px] font-bold">
                      {j.tanggal}
                    </span>
                    <div className="text-[10px] text-gray-400 mt-0.5">
                      {j.jenis === 'konsultasi_ortu' ? 'Konsultasi Ortu' : 'Sesi GW'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Chart: Sebaran 11 Jalur Pasca-MA */}
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">Sebaran Rencana Jalur Pasca-MA (11 Jalur)</h2>
          <button
            type="button"
            onClick={() => navigate('/dashboard/guru-wali/studi-lanjut')}
            className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
          >
            Kelola Peta Studi →
          </button>
        </div>
        {(data?.sebaranJalur || []).length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center">Belum ada data rencana studi.</p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.sebaranJalur} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="jalur" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="jumlah" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
