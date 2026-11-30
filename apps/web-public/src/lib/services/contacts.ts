import { apiClient } from '../api';

export const contactsService = {
  submit: (data: any) => apiClient<any>('/contacts', { data }),
};
