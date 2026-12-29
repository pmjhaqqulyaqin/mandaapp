import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { studentsService, type StudentListParams } from '../../lib/services/students';

export const useStudents = (options?: StudentListParams) => {
  const homeroomOnly = Boolean(options?.homeroomOnly);
  const academicYearId = options?.academicYearId;
  const semester = options?.semester;
  const includeAll = Boolean(options?.includeAll);
  const includeInactive = Boolean(options?.includeInactive);
  const queryClient = useQueryClient();

  const queryAll = useQuery({
    queryKey: [
      'students',
      homeroomOnly ? 'homeroomOnly' : 'all',
      academicYearId || 'system-active',
      semester || 'system-active',
      includeAll ? 'includeAll' : 'period-only',
      includeInactive ? 'includeInactive' : 'active-only',
    ],
    queryFn: () =>
      studentsService.getAll({
        homeroomOnly,
        academicYearId,
        semester,
        includeAll,
        includeInactive,
      }),
  });

  const queryRevisions = useQuery({
    queryKey: ['students', 'revisions'],
    queryFn: studentsService.getRevisions,
  });

  const useGetById = (id: string | number) => useQuery({
    queryKey: ['students', id],
    queryFn: () => studentsService.getById(id),
    enabled: !!id,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string | number; data: any }) => studentsService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['students', variables.id] });
    },
  });

  const createRevisionMutation = useMutation({
    mutationFn: studentsService.createRevision,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students', 'revisions'] });
    },
  });

  const updateRevisionMutation = useMutation({
    mutationFn: ({ id, data }: { id: string | number; data: any }) => studentsService.updateRevision(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['students', 'revisions'] });
    },
  });

  return {
    queryAll,
    queryRevisions,
    useGetById,
    updateMutation,
    createRevisionMutation,
    updateRevisionMutation,
  };
};
