import { apiClient } from '../api';

export const galleryService = {
  getAll: () => apiClient<any[]>('/gallery'),
};
