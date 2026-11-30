import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';

export function useMenus() {
  const queryAll = useQuery({
    queryKey: ['menus'],
    queryFn: async () => {
      const data = await apiClient<any[]>('/menus');
      return data || [];
    },
  });

  return { queryAll };
}
