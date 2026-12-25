import { BaseQueryFn, FetchArgs } from "@reduxjs/toolkit/query";
import { fetchBaseQuery } from "@reduxjs/toolkit/query/react";

import { API_BASE_URL } from "./apiBaseUrl";
import { clearAccessToken, getAccessToken, setAccessToken } from "./tokenStorage";

interface RefreshResult {
  token: string | null;
  sessionExpired: boolean;
}

let refreshPromise: Promise<RefreshResult> | null = null;

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: "include",
  prepareHeaders: (headers) => {
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

const readToken = (value: unknown): string | null => {
  if (
    typeof value === "object" &&
    value !== null &&
    "token" in value &&
    typeof value.token === "string"
  ) {
    return value.token;
  }
  return null;
};

const refreshAccessToken = async (
  api: Parameters<typeof rawBaseQuery>[1],
  extraOptions: Parameters<typeof rawBaseQuery>[2],
): Promise<RefreshResult> => {
  if (!refreshPromise) {
    refreshPromise = Promise.resolve(
      rawBaseQuery({ url: "auth/refresh", method: "POST" }, api, extraOptions),
    ).then((result) => {
      const token = "data" in result ? readToken(result.data) : null;
      if (token) {
        setAccessToken(token);
        return { token, sessionExpired: false };
      }
      return {
        token: null,
        sessionExpired: "error" in result && result.error?.status === 401,
      };
    });
  }

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
};

const redirectToLogin = () => {
  if (typeof window === "undefined") return;
  if (window.location.pathname !== "/login" && window.location.pathname !== "/registration") {
    window.location.assign("/login");
  }
};

export const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, unknown> = async (
  args,
  api,
  extraOptions,
) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (
    !("error" in result) ||
    result.error?.status !== 401 ||
    !getAccessToken() ||
    api.endpoint === "login" ||
    api.endpoint === "logout" ||
    api.endpoint === "register"
  ) {
    return result;
  }

  const refresh = await refreshAccessToken(api, extraOptions);
  if (refresh.token) {
    return rawBaseQuery(args, api, extraOptions);
  }
  if (refresh.sessionExpired) {
    clearAccessToken();
    redirectToLogin();
  }
  return result;
};
