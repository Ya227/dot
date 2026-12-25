import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";

import { authApi } from "./services/authApi";
import { dreamsApi } from "./services/dreamsApi";
import { habitsApi } from "./services/habitsApi";

export const store = configureStore({
  reducer: {
    [dreamsApi.reducerPath]: dreamsApi.reducer,
    [authApi.reducerPath]: authApi.reducer,
    [habitsApi.reducerPath]: habitsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .concat(dreamsApi.middleware)
      .concat(authApi.middleware)
      .concat(habitsApi.middleware),
});

setupListeners(store.dispatch);
