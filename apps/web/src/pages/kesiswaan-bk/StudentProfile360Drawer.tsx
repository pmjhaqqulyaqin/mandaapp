import React, { useEffect, useState } from 'react';
import { apiClient, API_BASE_URL } from '../../lib/api';
import {
  X, User, Phone, ShieldAlert, HeartHandshake, CalendarCheck,
  Award, GraduationCap, Lock, FileText, Clock, Sparkles,
} from 'lucide-react';

const SERVER_BASE = API_BASE_URL.replace(/\/api$/, '');

interface Props {
  studentId: string | null;
  onClose: () => void;
}

export const StudentProfile360Drawer: React.FC<Props> = ({ studentId, onClose }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'ringkas' | 'disiplin' | 'bk' | 'minat'>('ringkas');

  useEffect(() => {
    if (!studentId) return;
    let alive = true;
    setLoading(true);
    setError('');
    setTab('ringkas');
    apiClient<any>(`/kesiswaan-bk/student/${studentId}/profile-360`)
      .then((res) => {
        if (alive) setData(res);
      })
      .catch((err) => {
        if (alive) setError(err?.message || 'Gagal memuat Profil Siswa 360°.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [studentId]);

  if (!studentId) return null;

  const isPiket = data?.projection === 'guru_piket';
  const stu = data?.student;
  const contacts: any[] = data?.kontakOrtu || data?.kontakDarurat || [];

  return (
    <div className="mp-mobile-drawer-overlay fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={onClose}>
      <div
        className="w-full max-w-2xl h-full bg-white dark:bg-[#111] shadow-2xl border-l border-gray-200 dark:border-[#262626] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-100 dark:border-[#222] bg-gradient-to-r from-emerald-600/10 to-teal-500/5 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 overflow-hidden font-bold text-lg">
              {stu?.photoUrl ? (
                <img
                  src={stu.photoUrl.startsWith('/') ? `${SERVER_BASE}${stu.photoUrl}` : stu.photoUrl}
                  alt={stu.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={22} />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                  {stu?.fullName || 'Memuat Profil Siswa 360°...'}
                </h3>
                {data?.projection && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300">
                    {isPiket ? 'Tampilan Piket' : data.projection === 'guru_bk' ? 'Tampilan Unit BK' : 'Wali Kelas / Pimpinan'}
                  </span>
                )}
              </div>
              {stu && (
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {stu.className || 'Belum masuk kelas'} • NIS {stu.nis || '-'} • NISN {stu.nisn || '-'}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 dark:hover:bg-[#222] shrink-0"
            aria-label="Tutup profil siswa"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {loading && <div className="text-center py-12 text-sm text-gray-500">Memuat data terpadu Profil Siswa 360°...</div>}
          {error && <div className="p-4 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm">{error}</div>}

          {!loading && !error && data && (
            <>
              {/* Score / Quick KPI Cards */}
              {!isPiket && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-900/20 border border-rose-100 dark:border-rose-800/40">
                    <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Poin Pelanggaran</p>
                    <p className="text-xl font-extrabold text-rose-800 dark:text-rose-200 mt-0.5">{data.poinPelanggaran ?? 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800/40">
                    <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">Poin Apresiasi</p>
                    <p className="text-xl font-extrabold text-emerald-800 dark:text-emerald-200 mt-0.5">+{data.poinApresiasi ?? 0}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40">
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">Surat Peringatan</p>
                    <p className="text-xl font-extrabold text-amber-800 dark:text-amber-200 mt-0.5">{(data.suratPeringatan || []).length}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/40">
                    <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">Status BK</p>
                    <p className="text-xl font-extrabold text-indigo-800 dark:text-indigo-200 mt-0.5">{(data.statusReferralBk || []).length}</p>
                  </div>
                </div>
              )}

              {/* Contacts Strip */}
              <div className="p-3.5 rounded-xl border border-gray-100 dark:border-[#222] bg-gray-50/60 dark:bg-[#171717]">
                <p className="text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 mb-2">
                  <Phone size={13} className="text-teal-600" /> Kontak Darurat Orang Tua / Wali
                </p>
                {contacts.length === 0 ? (
                  <p className="text-xs text-gray-400">Nomor kontak orang tua belum terhubung.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {contacts.map((c, idx) => (
                      <div key={idx} className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#1f1f1f] border border-gray-200/70 dark:border-[#2a2a2a] text-xs flex items-center gap-2">
                        <span className="font-semibold text-gray-700 dark:text-gray-200 capitalize">{c.type || 'Wali'}: {c.name || '-'}</span>
                        {c.phone && (
                          <a href={`tel:${c.phone}`} className="text-teal-700 dark:text-teal-400 font-bold underline">
                            {c.phone}
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Navigation Pills inside Drawer */}
              {!isPiket && (
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'ringkas', label: 'Kehadiran & Izin', icon: CalendarCheck },
                    { id: 'disiplin', label: 'Disiplin & SP', icon: ShieldAlert },
                    { id: 'bk', label: 'Pembinaan & Status BK', icon: HeartHandshake },
                    { id: 'minat', label: 'Minat & PT', icon: GraduationCap },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id as any)}
                        className={`px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-all ${
                          tab === item.id
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-gray-100 dark:bg-[#1d1d1d] text-gray-600 dark:text-gray-300 hover:bg-gray-200'
                        }`}
                      >
                        <Icon size={14} /> {item.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tab 1: Ringkas (Also Default View for Piket) */}
              {(tab === 'ringkas' || isPiket) && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                      <Clock size={13} /> Perizinan Terbaru
                    </h4>
                    {(data.perizinan || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada riwayat perizinan.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.perizinan.map((p: any) => (
                          <div key={p.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-2">
                            <div>
                              <span className="font-bold text-gray-800 dark:text-gray-200">{p.jenisIzin}</span>
                              <p className="text-gray-500 mt-0.5">{p.alasan}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="font-mono text-[11px] text-gray-500">{p.tanggal}</span>
                              <div className="mt-0.5 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                                {p.status}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Presensi Gerbang Terbaru</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {(data.kehadiranTerbaru || []).slice(0, 8).map((a: any) => (
                        <div key={a.id} className="px-3 py-2 rounded-lg border border-gray-100 dark:border-[#222] text-xs flex items-center justify-between">
                          <span className="font-mono text-gray-600 dark:text-gray-300">{a.date}</span>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            a.status === 'Hadir' ? 'bg-emerald-100 text-emerald-700' :
                            a.status === 'Terlambat' ? 'bg-amber-100 text-amber-700' :
                            'bg-red-100 text-red-700'
                          }`}>{a.status}{a.checkIn ? ` (${a.checkIn.slice(0, 5)})` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Piket Compact Discipline View */}
              {isPiket && (data.kedisiplinanRingkas || []).length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Catatan Kejadian Terbaru</h4>
                  <div className="space-y-1.5">
                    {data.kedisiplinanRingkas.map((v: any) => (
                      <div key={v.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] text-xs flex justify-between">
                        <span>{v.deskripsiKejadian || '-'}</span>
                        <span className="font-bold text-gray-500">{v.tanggal}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tab 2: Disiplin & SP */}
              {!isPiket && tab === 'disiplin' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                      <Award size={13} /> Riwayat Pelanggaran &amp; Apresiasi (Tahun Ajaran Aktif)
                    </h4>
                    {(data.kedisiplinan || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada catatan pelanggaran maupun poin apresiasi.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.kedisiplinan.map((v: any) => (
                          <div key={v.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] text-xs flex justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  v.tipe === 'apresiasi' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                                }`}>
                                  {v.tipe === 'apresiasi' ? `+${v.poinSnapshot} Apresiasi` : `-${v.poinSnapshot} Poin`}
                                </span>
                                <span className="font-semibold text-gray-800 dark:text-gray-200">{v.kategori || 'Catatan'}</span>
                              </div>
                              <p className="text-gray-500 mt-1">{v.deskripsiKejadian || '-'}</p>
                            </div>
                            <span className="font-mono text-[11px] text-gray-400 shrink-0">{v.tanggal}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                      <FileText size={13} /> Surat Peringatan / Pemanggilan Orang Tua
                    </h4>
                    {(data.suratPeringatan || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada SP atau pemanggilan orang tua.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.suratPeringatan.map((sp: any) => (
                          <div key={sp.id} className="p-3 rounded-xl border border-amber-200/70 dark:border-amber-800/40 bg-amber-50/40 dark:bg-amber-900/10 text-xs">
                            <div className="flex justify-between font-bold text-gray-800 dark:text-gray-100">
                              <span>{sp.jenisSp} • {sp.nomorSurat}</span>
                              <span className="uppercase text-[10px] px-2 py-0.5 rounded bg-white dark:bg-[#222]">{sp.status}</span>
                            </div>
                            <p className="text-gray-600 dark:text-gray-300 mt-1">{sp.ringkasanAlasan}</p>
                            {sp.tanggalPemanggilan && (
                              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                                Pertemuan: {sp.tanggalPemanggilan} ({sp.lokasiPertemuan || 'Ruang BK'})
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Pembinaan & Status BK */}
              {!isPiket && tab === 'bk' && (
                <div className="space-y-4">
                  <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-900/20 border border-teal-200/70 dark:border-teal-800/40 text-xs text-teal-800 dark:text-teal-200 flex items-start gap-2">
                    <Lock size={15} className="shrink-0 mt-0.5" />
                    <span>
                      Privasi Dijaga (UU PDP): Catatan sesi konseling individual dan laporan privat BK terenkripsi hanya dapat diakses oleh Guru BK pengampu. Halaman ini hanya menampilkan status koordinasi dan rujukan.
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Status Pendampingan &amp; Rujukan BK</h4>
                    {(data.statusReferralBk || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada tiket konseling / rujukan BK.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.statusReferralBk.map((c: any) => (
                          <div key={c.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-gray-800 dark:text-gray-100">{c.judulKasusUmum}</span>
                              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase">{c.status}</span>
                            </div>
                            <p className="text-[11px] text-gray-500 mt-1">Sumber: {c.sumberRujukan} {c.jadwalTemu ? `• Jadwal: ${c.jadwalTemu}` : ''}</p>
                            {c.statusKoordinasiPublik && (
                              <p className="text-gray-700 dark:text-gray-300 mt-1.5 bg-gray-50 dark:bg-[#191919] p-2 rounded-lg">
                                {c.statusKoordinasiPublik}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Jurnal Pembinaan Wali Kelas</h4>
                    {(data.jurnalPembinaan || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada jurnal pembinaan wali kelas.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.jurnalPembinaan.map((j: any) => (
                          <div key={j.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] text-xs">
                            <div className="flex justify-between font-semibold text-gray-800 dark:text-gray-200">
                              <span>{j.kategori}: {j.judul}</span>
                              <span className="text-gray-400 font-mono">{j.tanggal}</span>
                            </div>
                            <p className="text-gray-500 mt-1">{j.catatan}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 4: Minat & PT */}
              {!isPiket && tab === 'minat' && (
                <div className="space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                      <Sparkles size={13} /> Ringkasan Gaya Belajar, Minat &amp; Bakat
                    </h4>
                    {(data.psikotes || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada data asesmen minat / akses ditutup oleh kebijakan.</p>
                    ) : (
                      <div className="space-y-2">
                        {data.psikotes.map((p: any) => (
                          <div key={p.id} className="p-3 rounded-xl border border-gray-100 dark:border-[#222] text-xs space-y-1">
                            <div className="font-bold text-gray-800 dark:text-gray-100">Tes {p.tanggalTes}</div>
                            <p>Gaya Belajar: <strong>{p.gayaBelajar || '-'}</strong> • RIASEC: <strong>{p.riasecKode || '-'}</strong></p>
                            <p>Bakat Utama: {p.bakatUtama || '-'}</p>
                            <p>Rekomendasi Jurusan: <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{p.rekomendasiJurusan || '-'}</span></p>
                            {!p.maskedRaw && p.iqSkor && (
                              <p className="text-[11px] text-indigo-700 dark:text-indigo-300 pt-1">
                                Skor IQ: {p.iqSkor} ({p.iqKategori || '-'}) • MBTI: {p.mbtiTipe || '-'}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Penerimaan Perguruan Tinggi</h4>
                    {(data.penerimaanPt || []).length === 0 ? (
                      <p className="text-xs text-gray-400">Belum ada data penerimaan perguruan tinggi.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {data.penerimaanPt.map((pt: any) => (
                          <div key={pt.id} className="p-2.5 rounded-lg border border-gray-100 dark:border-[#222] text-xs flex justify-between items-center">
                            <div>
                              <span className="font-bold text-gray-800 dark:text-gray-100">{pt.namaKampus}</span>
                              <p className="text-gray-500">{pt.programStudi} • {pt.jalurMasuk}</p>
                            </div>
                            {pt.isPilihanFinal && (
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 text-[10px] font-bold">Pilihan Final</span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {data.guruWaliRingkas && (
                    <div className="p-3.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                          Ringkasan Rencana Studi &amp; PDP Guru Wali (Kelas XII / BK)
                        </h4>
                        {data.guruWaliRingkas.guruWaliNama && (
                          <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-400">
                            Guru Wali: {data.guruWaliRingkas.guruWaliNama}
                          </span>
                        )}
                      </div>
                      {(data.guruWaliRingkas.rencanaStudi || []).length === 0 ? (
                        <p className="text-xs text-gray-500">Belum ada rencana studi lanjut tercatat oleh Guru Wali.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {data.guruWaliRingkas.rencanaStudi.map((r: any) => (
                            <div key={r.id} className="p-2.5 rounded-lg bg-white dark:bg-[#141414] border border-indigo-100/70 dark:border-[#262626] text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-gray-800 dark:text-gray-100 uppercase text-[10px]">
                                  {r.prioritasPilihan} • {r.jalurPascaLulus}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-700 text-[10px] font-semibold">
                                  Ortu: {r.statusPersetujuanOrtu}
                                </span>
                              </div>
                              <p className="text-gray-700 dark:text-gray-300 mt-1">
                                {r.namaProdiMinat || r.kategoriBidangUtama || '-'} {r.namaPtCustom ? `• ${r.namaPtCustom}` : ''}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                      {(data.guruWaliRingkas.targetPdp || []).length > 0 && (
                        <div className="pt-1">
                          <p className="text-[11px] font-bold text-gray-600 dark:text-gray-400 mb-1">Target Pengembangan Diri Aktif:</p>
                          <div className="space-y-1">
                            {data.guruWaliRingkas.targetPdp.slice(0, 4).map((t: any) => (
                              <div key={t.id} className="flex items-center justify-between text-[11px] bg-white/80 dark:bg-[#181818] px-2.5 py-1.5 rounded-md">
                                <span className="truncate font-medium text-gray-800 dark:text-gray-200">{t.namaTarget}</span>
                                <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">{t.persentaseProgres}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
