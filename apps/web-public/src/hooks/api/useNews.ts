import { useQuery } from '@tanstack/react-query';
import { newsService } from '../../lib/services/news';

export const useNews = () => {
  const queryAll = useQuery({
    queryKey: ['news'],
    queryFn: newsService.getAll,
  });

  const safeData = Array.isArray(queryAll.data) ? queryAll.data : [];

  return {
    queryAll: { ...queryAll, data: safeData },
  };
};
