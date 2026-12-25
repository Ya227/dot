import { boardEndpoints } from "./dreams/board";
import { chatEndpoints } from "./dreams/chat";
import { dreamCore } from "./dreams/core";
import { planEndpoints } from "./dreams/plan";
import { tasksEndpoints } from "./dreams/tasks";

export { getApiErrorMessage } from "./apiError";
export * from "./dreams/types";

export const dreamsApi = dreamCore.injectEndpoints({
  endpoints: (builder) => ({
    ...boardEndpoints(builder),
    ...chatEndpoints(builder),
    ...planEndpoints(builder),
    ...tasksEndpoints(builder),
  }),
});

export const {
  useGetDreamsQuery,
  useGetDreamQuery,
  useGetDreamBoardQuery,
  useSaveDreamBoardMutation,
  useGetDreamChatQuery,
  useImportChatHistoryMutation,
  useSendChatMessageMutation,
  useConfirmChatPlanMutation,
  useCreateDreamMutation,
  useUpdateDreamMutation,
  useDeleteDreamMutation,
  useGenerateAiPlanMutation,
  useReviseAiPlanMutation,
  useConfirmAiPlanMutation,
  useSaveManualPlanMutation,
  useCreateStageMutation,
  useUpdateStageMutation,
  useDeleteStageMutation,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
} = dreamsApi;
