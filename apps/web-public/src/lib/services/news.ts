import { apiClient } from '../api';

export const newsService = {
  getAll: () => apiClient<any[]>('/news'),
  getSummary: (limit = 6) => apiClient<any[]>(`/news/summary?limit=${limit}`),
};
