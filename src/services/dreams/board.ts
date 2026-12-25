import { dreamCore } from "./core";

import type { DreamBuilder } from "./core";
import type { DreamBoard, DreamBoardItem } from "./types";

export const boardEndpoints = (builder: DreamBuilder) => ({
  saveDreamBoard: builder.mutation<DreamBoard, { dreamId: string; items: DreamBoardItem[] }>({
    query: ({ dreamId, items }) => ({
      url: `dreams/${dreamId}/board`,
      method: "PUT",
      body: { items },
    }),
    async onQueryStarted({ dreamId }, { dispatch, queryFulfilled }) {
      try {
        const { data } = await queryFulfilled;
        dispatch(
          dreamCore.util.upsertQueryEntries([
            { endpointName: "getDreamBoard", arg: dreamId, value: data },
          ]),
        );
      } catch {
        // The editor displays the save error and retains the local draft.
      }
    },
  }),
});
