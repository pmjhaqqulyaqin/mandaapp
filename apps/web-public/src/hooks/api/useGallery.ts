import { useQuery } from '@tanstack/react-query';
import { galleryService } from '../../lib/services/gallery';

export const useGallery = () => {
  const queryAll = useQuery({
    queryKey: ['gallery'],
    queryFn: galleryService.getAll,
  });

  const safeData = Array.isArray(queryAll.data) ? queryAll.data : [];

  return {
    queryAll: { ...queryAll, data: safeData },
  };
};
