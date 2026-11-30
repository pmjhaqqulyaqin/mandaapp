import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';

export function usePages() {
  const queryBySlug = (slug: string) =>
    useQuery({
      queryKey: ['pages', slug],
      queryFn: async () => {
        const data = await apiClient<any>(`/pages/slug/${slug}`);
        return data;
      },
      enabled: !!slug,
    });

  return { queryBySlug };
}
