import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileSpreadsheet, Printer, Trophy, Download } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { apiClient, API_BASE_URL } from '../../lib/api';

export const PortofolioLaporanPage: React.FC<{ mode: 'portofolio' | 'laporan' }> = ({ mode }) => {
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [portoData, setPortoData] = useState<any>(null);
  const [reportData, setReportData] = useState<any>(null);
  const [classLevel, setClassLevel] = useState('ALL');

  const loadPortofolioStudent = useCallback(async (sid: string) => {
    if (!sid) return;
    try {
      const res = await apiClient<any>(`/guru-wali/portofolio/${sid}`);
      setPortoData(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat portofolio murid.');
    }
  }, []);

  const loadReports = useCallback(async () => {
    try {
      const res = await apiClient<any>(`/guru-wali/reports?classLevel=${classLevel}`);
      setReportData(res);
    } catch (e: any) {
      toast.error(e.message || 'Gagal memuat laporan.');
    }
  }, [classLevel]);

  useEffect(() => {
    if (mode === 'portofolio') {
      apiClient<any[]>('/guru-wali/students')
        .then((res) => {
          setStudents(res || []);
          if (res && res.length > 0) {
            setSelectedStudentId(res[0].studentId);
            loadPortofolioStudent(res[0].studentId);
          }
        })
        .catch(() => {});
    } else {
      loadReports();
    }
  }, [mode, loadPortofolioStudent, loadReports]);

  const exportPortofolioPdf = () => {
    if (!portoData?.student) return;
    const doc = new jsPDF();
    const stu = portoData.student;
    doc.setFontSize(13);
    doc.text('MAN 2 LOMBOK TIMUR — PORTOFOLIO PERKEMBANGAN MURID', 14, 18);
    doc.setFontSize(10);
    doc.text(`Nama: ${stu.fullName}   |   NISN: ${stu.nisn}   |   Kelas: ${stu.className || '-'}`, 14, 26);
    let y = 36;
    doc.setFontSize(11);
    doc.text('1. Profil Minat & Cita-Cita', 14, y);
    y += 6;
    doc.setFontSize(9.5);
    doc.text(`Cita-cita: ${portoData.profilMinat?.citaCita || '-'} | Hobi: ${portoData.profilMinat?.hobiAktivitas || '-'}`, 14, y);
    y += 9;
    doc.setFontSize(11);
    doc.text(`2. Target PDP Tercapai (${(portoData.targetTercapai || []).length})`, 14, y);
    y += 6;
    doc.setFontSize(9.5);
    (portoData.targetTercapai || []).slice(0, 6).forEach((t: any) => {
      doc.text(`- [${t.kategori}] ${t.namaTarget}`, 16, y);
      y += 5;
    });
    y += 4;
    doc.setFontSize(11);
    doc.text(`3. Karya, Prestasi & Ekstrakurikuler`, 14, y);
    y += 6;
    doc.setFontSize(9.5);
    (portoData.karyaDanSertifikat || []).slice(0, 8).forEach((k: any) => {
      doc.text(`- (${k.tahun || ''}) ${k.judul} — ${k.penyelenggara || '-'}`, 16, y);
      y += 5;
    });
    y += 5;
    doc.setFontSize(11);
    doc.text('4. Rencana Studi Setelah Lulus', 14, y);
    y += 6;
    doc.setFontSize(9.5);
    doc.text(
      `Jalur: ${portoData.rencanaUtama?.jalurPascaLulus || 'Belum Ditentukan'} | Prodi: ${portoData.rencanaUtama?.namaProdiMinat || '-'}`,
      14,
      y
    );
    doc.save(`Portofolio_${stu.fullName.replace(/\s+/g, '_')}.pdf`);
    toast.success('PDF Portofolio Murid berhasil diunduh.');
  };

  if (mode === 'portofolio') {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Trophy size={18} className="text-amber-500" /> Portofolio Perkembangan &amp; Kelulusan (X–XII)
            </h1>
            <p className="text-xs text-gray-500">Menyatukan profil minat, e-Nilai, ekskul, P5, target PDP tercapai, dan karya terverifikasi tanpa entri ganda.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedStudentId}
              onChange={(e) => {
                setSelectedStudentId(e.target.value);
                loadPortofolioStudent(e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] text-xs font-bold"
            >
              {students.map((s) => <option key={s.studentId} value={s.studentId}>{s.fullName} ({s.className})</option>)}
            </select>
            <button type="button" onClick={exportPortofolioPdf} className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5">
              <Download size={13} /> Unduh PDF
            </button>
            <button type="button" onClick={() => window.print()} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] text-xs font-bold inline-flex items-center gap-1">
              <Printer size={13} /> Cetak
            </button>
          </div>
        </div>

        {portoData && (
          <div className="p-5 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] space-y-4 text-xs">
            <div className="border-b border-gray-100 dark:border-[#222] pb-3 flex justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-extrabold">{portoData.student?.fullName}</h2>
                <p className="text-gray-500">NISN {portoData.student?.nisn} • Kelas {portoData.student?.className}</p>
              </div>
              <div className="text-right">
                <span className="font-bold text-indigo-700 dark:text-indigo-300">Rencana Utama: {portoData.rencanaUtama?.jalurPascaLulus || 'Belum Ditentukan'}</span>
                <div className="text-gray-500">{portoData.rencanaUtama?.namaProdiMinat || '-'}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#171717]">
                <strong>Target PDP Tercapai ({(portoData.targetTercapai || []).length})</strong>
                <ul className="mt-1.5 space-y-1">{(portoData.targetTercapai || []).map((t: any) => <li key={t.id}>• {t.namaTarget}</li>)}</ul>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#171717]">
                <strong>Ekstrakurikuler &amp; P5 ({(portoData.ekstrakurikuler || []).length + (portoData.p5 || []).length})</strong>
                <ul className="mt-1.5 space-y-1">{(portoData.ekstrakurikuler || []).slice(0, 6).map((e: any) => <li key={e.id}>• {e.activityName} ({e.predicate || '-'})</li>)}</ul>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-[#171717]">
                <strong>Karya &amp; Sertifikat ({(portoData.karyaDanSertifikat || []).length})</strong>
                <ul className="mt-1.5 space-y-1">{(portoData.karyaDanSertifikat || []).map((k: any) => <li key={k.id}>• {k.judul} ({k.tahun})</li>)}</ul>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Laporan Guru Wali
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet size={18} className="text-emerald-600" /> Laporan &amp; Rekapitulasi Guru Wali
          </h1>
          <p className="text-xs text-gray-500">Ekspor rekap resmi per angkatan, kelengkapan profil, target PDP, dan sebaran studi lanjut.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)} className="px-3 py-2 rounded-xl border border-gray-200 dark:border-[#333] bg-gray-50 dark:bg-[#0a0a0a] text-xs font-bold">
            <option value="ALL">Semua Kelas</option><option value="X">Kelas X</option><option value="XI">Kelas XI</option><option value="XII">Kelas XII</option>
          </select>
          <a
            href={`${API_BASE_URL}/guru-wali/reports/export-excel?classLevel=${classLevel}`}
            target="_blank"
            rel="noreferrer"
            className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Download size={13} /> Unduh Excel (.xlsx)
          </a>
        </div>
      </div>

      {reportData && (
        <div className="p-4 rounded-2xl bg-white dark:bg-[#111] border border-gray-100 dark:border-[#222] overflow-x-auto text-xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-4">
            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#171717]"><span>Total Dampingan</span><strong className="block text-lg">{reportData.summary?.total ?? 0}</strong></div>
            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#171717]"><span>Profil Terisi</span><strong className="block text-lg text-emerald-700">{reportData.summary?.denganProfil ?? 0}</strong></div>
            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#171717]"><span>Punya Rencana Studi</span><strong className="block text-lg text-indigo-700">{reportData.summary?.denganRencana ?? 0}</strong></div>
            <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-[#171717]"><span>Disetujui Orang Tua</span><strong className="block text-lg text-teal-700">{reportData.summary?.konfirmasiOrtu ?? 0}</strong></div>
          </div>

          <table className="w-full border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-gray-200 dark:border-[#252525] text-left text-gray-500">
                <th className="py-2 pr-3">Murid / Kelas</th>
                <th className="py-2 pr-3">Guru Wali</th>
                <th className="py-2 pr-3">Profil</th>
                <th className="py-2 pr-3">Jurnal</th>
                <th className="py-2 pr-3">PDP</th>
                <th className="py-2 pr-3">Jalur &amp; Prodi</th>
                <th className="py-2">Ortu</th>
              </tr>
            </thead>
            <tbody>
              {(reportData.rows || []).map((r: any) => (
                <tr key={r.studentId} className="border-b border-gray-100 dark:border-[#202020]">
                  <td className="py-2 pr-3"><strong>{r.fullName}</strong> <span className="text-gray-400">({r.className})</span></td>
                  <td className="py-2 pr-3">{r.guruName || '-'}</td>
                  <td className="py-2 pr-3">{r.profilTerisi ? 'Ya' : 'Belum'}</td>
                  <td className="py-2 pr-3">{r.jumlahJurnal}</td>
                  <td className="py-2 pr-3">{r.targetTercapai}/{r.targetTotal}</td>
                  <td className="py-2 pr-3">{r.jalurPascaLulus} — {r.tujuanProdi}</td>
                  <td className="py-2">{r.statusPersetujuanOrtu}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
