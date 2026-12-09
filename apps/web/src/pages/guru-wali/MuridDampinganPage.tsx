import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Search, Users, Compass, NotebookPen, Eye } from 'lucide-react';
import { apiClient } from '../../lib/api';
import { GuruWaliStudent360View } from './GuruWaliStudent360View';

export const MuridDampinganPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [classLevel, setClassLevel] = useState('ALL');
  const [onlyNeedAttention, setOnlyNeedAttention] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('studentId'));

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (classLevel !== 'ALL') qs.set('classLevel', classLevel);
      const res = await apiClient<any[]>(`/guru-wali/students?${qs.toString()}`);
      setStudents(res || []);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat daftar murid dampingan.');
    } finally {
      setLoading(false);
    }
  }, [search, classLevel]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filtered = students.filter((s) => {
    if (!onlyNeedAttention) return true;
    return !s.profilLengkap || s.pdp?.perluPerhatian > 0 || s.kehadiranPct < 85 || (s.tingkat === 'XII' && !s.rencanaUtama);
  });

  const openStudent = (id: string) => {
    setSelectedId(id);
    setSearchParams({ studentId: id });
  };

  const closeStudent = () => {
    setSelectedId(null);
    setSearchParams({});
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Users size={18} className="text-teal-600" /> Murid Dampingan ({filtered.length})
            </h1>
            <p className="text-xs text-gray-500">Klik murid untuk membuka ruang kerja terpadu 7-tab Profil Murid 360° Guru Wali.</p>
          </div>
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 cursor-pointer">
            <input type="checkbox" checked={onlyNeedAttention} onChange={(e) => setOnlyNeedAttention(e.target.checked)} />
            Prioritas Perlu Pendampingan
          </label>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama murid, NIS, atau NISN..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] text-xs"
            />
          </div>
          <div className="flex gap-1.5">
            {['ALL', 'X', 'XI', 'XII'].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setClassLevel(lvl)}
                className={`px-3 py-2 rounded-xl text-xs font-bold ${
                  classLevel === lvl ? 'bg-teal-700 text-white' : 'bg-gray-100 dark:bg-[#222] text-gray-600 dark:text-gray-300'
                }`}
              >
                {lvl === 'ALL' ? 'Semua' : `Kls ${lvl}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Mobile Cards + Desktop Grid */}
      {loading ? (
        <div className="p-8 text-center text-xs text-gray-500">Memuat murid dampingan...</div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center text-xs text-gray-400 bg-white dark:bg-[#111] rounded-2xl border border-gray-100 dark:border-[#222]">
          Tidak ada murid dampingan sesuai filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((s) => (
            <div
              key={s.studentId}
              className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] shadow-xs hover:border-teal-400 transition-all flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white truncate">{s.fullName}</h3>
                    <p className="text-[11px] text-gray-500">
                      {s.className || '-'} • NISN {s.nisn}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${s.kehadiranPct >= 85 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                    Hadir {s.kehadiranPct}%
                  </span>
                </div>

                <div className="mt-3 space-y-1 text-[11px] text-gray-600 dark:text-gray-400">
                  <div className="flex justify-between">
                    <span>Profil Potensi:</span>
                    <strong className={s.profilLengkap ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}>
                      {s.profilLengkap ? 'Terisi' : 'Belum Diisi'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Target PDP:</span>
                    <strong>{s.pdp?.tercapai ?? 0}/{s.pdp?.total ?? 0} tercapai</strong>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Rencana Utama:</span>
                    <strong className="truncate text-indigo-700 dark:text-indigo-300">
                      {s.rencanaUtama?.jalurPascaLulus || 'Belum ditentukan'}
                    </strong>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openStudent(s.studentId)}
                className="w-full py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Eye size={13} /> Buka Profil 360° <Compass size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedId && (
        <GuruWaliStudent360View
          studentId={selectedId}
          onClose={closeStudent}
          onUpdated={loadStudents}
        />
      )}
    </div>
  );
};
