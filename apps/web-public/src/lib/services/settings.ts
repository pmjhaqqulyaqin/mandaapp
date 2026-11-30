import { apiClient } from '../api';

export interface SettingItem {
  id?: string;
  key: string;
  value: string | null;
  group: string;
  updatedAt?: string;
}

export const settingsService = {
  getPublic: () => apiClient<SettingItem[]>('/settings/public'),
};
