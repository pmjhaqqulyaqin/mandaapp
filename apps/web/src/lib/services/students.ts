import { apiClient } from '../api';

export interface StudentListParams {
  homeroomOnly?: boolean;
  academicYearId?: string;
  semester?: string;
  includeAll?: boolean;
  includeInactive?: boolean;
}

export const studentsService = {
  getAll: (params?: StudentListParams) => {
    const sp = new URLSearchParams();
    if (params?.homeroomOnly) sp.set('homeroomOnly', '1');
    if (params?.academicYearId) sp.set('academicYearId', params.academicYearId);
    if (params?.semester) sp.set('semester', params.semester);
    if (params?.includeAll) sp.set('includeAll', '1');
    if (params?.includeInactive) sp.set('includeInactive', '1');
    const qs = sp.toString();
    return apiClient<any[]>(qs ? `/students?${qs}` : '/students');
  },
  getRevisions: () => apiClient<any[]>('/students/revisions'),
  getById: (id: string | number) => apiClient<any>(`/students/${id}`),
  update: (id: string | number, data: any) => apiClient<any>(`/students/${id}`, { method: 'PUT', data }),
  createRevision: (data: any) => apiClient<any>('/students/revisions', { data }),
  updateRevision: (id: string | number, data: any) => apiClient<any>(`/students/revisions/${id}`, { method: 'PUT', data }),
};
