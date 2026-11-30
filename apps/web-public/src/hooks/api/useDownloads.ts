import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../lib/api';

export interface DownloadItem {
  id: string;
  title: string;
  description: string | null;
  fileName: string;
  filePath: string;
  fileSize: number;
  fileType: string;
  category: string;
  downloadCount: number;
  isPublished: boolean;
  uploadedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useDownloads() {
  const queryPublic = useQuery<DownloadItem[]>({
    queryKey: ['downloads', 'public'],
    queryFn: () => apiClient('/downloads'),
  });

  return { queryPublic };
}
