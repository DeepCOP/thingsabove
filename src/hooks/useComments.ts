import {
  addPlanDayComment,
  deletePlanDayComment,
  toggleCommentReaction,
  updatePlanDayComment,
} from '@/src/api/mutations';
import { toggleReactionInList } from '@/src/lib/reactions';
import { PlanDayComment } from '@/src/types/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchPlanDayComments } from '../api/groupQueries';
import { useAuth } from '../state/AuthContext';

export function useComments(planId: string, dayId: string, progressId: string, group_id?: string) {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const queryKey = [
    'day_comments',
    planId,
    dayId,
    progressId,
    group_id,
    session?.user.id ?? 'guest',
  ] as const;

  const fetchComments = useQuery({
    queryKey,
    enabled: !!planId && !!dayId && !!progressId,
    staleTime: 0,
    queryFn: async () => await fetchPlanDayComments({ planId, dayId, progressId, group_id }),
  });

  const addComment = useMutation({
    mutationFn: async (content: string) =>
      await addPlanDayComment({ planId, dayId, progressId, content, group_id }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const updateComment = useMutation({
    mutationFn: async ({ commentId, content }: { commentId: string; content: string }) =>
      await updatePlanDayComment({ commentId, content }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteComment = useMutation({
    mutationFn: async ({ commentId }: { commentId: string }) =>
      await deletePlanDayComment({ commentId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  const toggleReaction = useMutation({
    mutationFn: async ({ commentId, emoji }: { commentId: string; emoji: string }) =>
      await toggleCommentReaction({ commentId, emoji }),
    onMutate: async ({ commentId, emoji }) => {
      await queryClient.cancelQueries({ queryKey });

      const previousComments = queryClient.getQueryData<PlanDayComment[]>(queryKey);

      queryClient.setQueryData<PlanDayComment[]>(queryKey, (current) =>
        current?.map((comment) =>
          comment.id === commentId
            ? { ...comment, reactions: toggleReactionInList(comment.reactions, emoji) }
            : comment,
        ),
      );

      return { previousComments };
    },
    onError: (_error, _variables, context) => {
      queryClient.setQueryData(queryKey, context?.previousComments);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  return {
    commentsQuery: fetchComments,
    addComment,
    updateComment,
    deleteComment,
    toggleReaction,
  };
}
