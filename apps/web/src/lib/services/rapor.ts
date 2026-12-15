import { API_BASE_URL } from '../api';
import { downloadOrShareBlob } from '../mobileUtils';

const BASE = '/rapor';

async function downloadRaporBinary(url: string, fallbackName: string) {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    let msg = 'Gagal mengunduh laporan e-Nilai';
    try {
      const err = await response.json();
      if (err?.error) msg = err.error;
    } catch {}
    throw new Error(msg);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  const fileName = disposition?.match(/filename="?([^"]+)"?/)?.[1] || fallbackName;
  await downloadOrShareBlob(blob, fileName);
  return fileName;
}

export const raporService = {
  downloadExcel: (params: { academicYearId: string; semester: string; classId: string; subjectId: string }) => {
    const qs = new URLSearchParams(params).toString();
    return downloadRaporBinary(`${API_BASE_URL}${BASE}/nilai/export-excel?${qs}`, `Nilai_eRapor.xlsx`);
  },
  downloadPdf: (params: { academicYearId: string; semester: string; classId: string; subjectId: string }) => {
    const qs = new URLSearchParams(params).toString();
    return downloadRaporBinary(`${API_BASE_URL}${BASE}/nilai/export-pdf?${qs}`, `Nilai_eRapor.pdf`);
  },
  downloadCsv: (params: { academicYearId: string; semester: string; classId: string; subjectId: string }) => {
    const qs = new URLSearchParams(params).toString();
    return downloadRaporBinary(`${API_BASE_URL}${BASE}/nilai/export?${qs}`, `Ledger_Nilai_eRapor.csv`);
  },
};
