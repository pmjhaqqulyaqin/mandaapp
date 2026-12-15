import { apiClient, API_BASE_URL } from '../api';
import { downloadOrShareBlob } from '../mobileUtils';

async function downloadBinaryReport(url: string, fallbackName: string) {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    let msg = 'Gagal mengunduh laporan';
    try {
      const errJson = await response.json();
      if (errJson?.error) msg = errJson.error;
    } catch {}
    throw new Error(msg);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  const fileName = disposition?.match(/filename="?([^"]+)"?/)?.[1] || fallbackName;
  await downloadOrShareBlob(blob, fileName);
  return fileName;
}

const BASE = '/jurnal';

export const jurnalService = {
  // Teaching Subjects
  getTeachingSubjects: (params?: Record<string, string>) => apiClient<any[]>(`${BASE}/teaching-subjects${params ? '?' + new URLSearchParams(params).toString() : ''}`),
  getScheduleToday: (employeeId: string, date?: string) => {
    const localDate = date || new Date().toLocaleDateString('sv-SE'); // "YYYY-MM-DD" in client timezone
    return apiClient<{ schedule: any[]; deadlineMode: string; deadlineTime: string }>(`${BASE}/schedule-today?employeeId=${employeeId}&date=${localDate}`);
  },
  createTeachingSubject: (data: any) => apiClient<any>(`${BASE}/teaching-subjects`, { method: 'POST', data }),
  updateTeachingSubject: (id: string, data: any) => apiClient<any>(`${BASE}/teaching-subjects/${id}`, { method: 'PUT', data }),
  deleteTeachingSubject: (id: string) => apiClient<any>(`${BASE}/teaching-subjects/${id}`, { method: 'DELETE' }),
  bulkCreateTeachingSubjects: (records: any[]) => apiClient<any>(`${BASE}/teaching-subjects/bulk`, { method: 'POST', data: { records } }),
  importExcel: (formData: FormData) => apiClient<any>(`${BASE}/teaching-subjects/import`, { method: 'POST', data: formData }),

  // Teacher Codes
  getTeacherCodes: () => apiClient<any[]>(`${BASE}/teacher-codes`),
  updateTeacherCodes: (codes: { employeeId: string; kodeGuru: string }[]) => apiClient<any>(`${BASE}/teacher-codes`, { method: 'PUT', data: { codes } }),

  // Mapel Codes
  getMapelCodes: () => apiClient<any[]>(`${BASE}/mapel-codes`),
  upsertMapelCodes: (codes: { id?: string; kode: string; subjectName: string }[]) => apiClient<any>(`${BASE}/mapel-codes`, { method: 'PUT', data: { codes } }),
  deleteMapelCode: (id: string) => apiClient<any>(`${BASE}/mapel-codes/${id}`, { method: 'DELETE' }),

  // Jurnal Entries
  getEntries: (params?: Record<string, string>) => apiClient<any[]>(`${BASE}/entries${params ? '?' + new URLSearchParams(params).toString() : ''}`),
  getEntryById: (id: string) => apiClient<any>(`${BASE}/entries/${id}`),
  createEntry: (data: any) => apiClient<any>(`${BASE}/entries`, { method: 'POST', data }),
  updateEntry: (id: string, data: any) => apiClient<any>(`${BASE}/entries/${id}`, { method: 'PUT', data }),
  deleteEntry: (id: string) => apiClient<any>(`${BASE}/entries/${id}`, { method: 'DELETE' }),
  submitEntry: (id: string) => apiClient<any>(`${BASE}/entries/${id}/submit`, { method: 'POST' }),
  approveEntry: (id: string) => apiClient<any>(`${BASE}/entries/${id}/approve`, { method: 'POST' }),
  rejectEntry: (id: string, note: string) => apiClient<any>(`${BASE}/entries/${id}/reject`, { method: 'POST', data: { note } }),

  // Student Attendance
  getClassStudents: (classId: string, date?: string) => apiClient<any[]>(`${BASE}/class-students/${classId}${date ? '?date=' + date : ''}`),
  getStudentAttendance: (entryId: string) => apiClient<any[]>(`${BASE}/entries/${entryId}/attendance`),
  saveStudentAttendance: (entryId: string, records: any[]) => apiClient<any>(`${BASE}/entries/${entryId}/attendance`, { method: 'POST', data: { records } }),

  // Attachments
  uploadAttachment: (formData: FormData) => apiClient<any>(`${BASE}/attachments`, { method: 'POST', data: formData }),
  deleteAttachment: (id: string) => apiClient<any>(`${BASE}/attachments/${id}`, { method: 'DELETE' }),

  // Monitoring & Recap
  getMonitoring: (date?: string) => {
    const d = date || new Date().toLocaleDateString('sv-SE'); // "YYYY-MM-DD" in client timezone
    return apiClient<any>(`${BASE}/monitoring?date=${d}`);
  },
  getRecap: (params: Record<string, string>) => apiClient<any>(`${BASE}/recap?${new URLSearchParams(params).toString()}`),

  // Templates
  getTemplates: (teacherId: string) => apiClient<any[]>(`${BASE}/templates?teacherId=${teacherId}`),
  createTemplate: (data: any) => apiClient<any>(`${BASE}/templates`, { method: 'POST', data }),
  useTemplate: (id: string) => apiClient<any>(`${BASE}/templates/${id}/use`, { method: 'POST' }),
  deleteTemplate: (id: string) => apiClient<any>(`${BASE}/templates/${id}`, { method: 'DELETE' }),

  // Time Slots (Kelola Waktu Pelajaran)
  getTimeSlots: (dayOfWeek?: number) => apiClient<any[]>(`${BASE}/time-slots${dayOfWeek ? '?dayOfWeek=' + dayOfWeek : ''}`),
  upsertTimeSlots: (slots: any[]) => apiClient<any>(`${BASE}/time-slots`, { method: 'PUT', data: { slots } }),
  copyTimeSlots: (fromDay: number, toDay: number) => apiClient<any>(`${BASE}/time-slots/copy`, { method: 'POST', data: { fromDay, toDay } }),
  deleteTimeSlot: (id: string) => apiClient<any>(`${BASE}/time-slots/${id}`, { method: 'DELETE' }),

  // Teaching Methods (Shared)
  getMethods: () => apiClient<any[]>(`${BASE}/methods`),
  createMethod: (name: string) => apiClient<any>(`${BASE}/methods`, { method: 'POST', data: { name } }),

  // Reports (Download)
  downloadDailyClassReport: (classId: string, date: string) =>
    downloadBinaryReport(
      `${API_BASE_URL}${BASE}/report/daily-class?classId=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`,
      `Jurnal_Kelas_${date}.xlsx`
    ),
  downloadDailyClassReportPdf: (classId: string, date: string) =>
    downloadBinaryReport(
      `${API_BASE_URL}${BASE}/report/daily-class-pdf?classId=${encodeURIComponent(classId)}&date=${encodeURIComponent(date)}`,
      `Jurnal_Kelas_${date}.pdf`
    ),
  downloadRecapPdf: (params: Record<string, string>) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
    return downloadBinaryReport(
      `${API_BASE_URL}${BASE}/recap/export-pdf?${new URLSearchParams(clean).toString()}`,
      `Laporan_Jurnal_Mengajar_${clean.dateFrom || 'rekap'}.pdf`
    );
  },
  downloadRecapExcel: (params: Record<string, string>) => {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined));
    return downloadBinaryReport(
      `${API_BASE_URL}${BASE}/recap/export-excel?${new URLSearchParams(clean).toString()}`,
      `Laporan_Jurnal_Mengajar_${clean.dateFrom || 'rekap'}.xlsx`
    );
  },
};
