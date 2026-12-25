import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "./baseQueryWithReauth";
import { clearAccessToken } from "./tokenStorage";
import { appPath } from "../brojs";

export interface User {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  avatar_url?: string | null;
  subscription_status?: string;
  free_ai_dream_id?: string | null;
  created_at?: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface UpdateProfileInput {
  first_name?: string;
  last_name?: string;
  avatar_url?: string | null;
}

export interface ChangeEmailInput {
  email: string;
  current_password: string;
}

export interface ChangePasswordInput {
  current_password: string;
  new_password: string;
}

export { clearAccessToken };
export { getAccessToken, setAccessToken } from "./tokenStorage";

export const clearSessionAndRedirect = () => {
  clearAccessToken();
  window.location.replace(`${appPath.replace(/\/$/, "")}/login`);
};

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Me"],
  endpoints: (builder) => ({
    register: builder.mutation<AuthResponse, RegisterInput>({
      query: (body) => ({ url: "auth/register", method: "POST", body }),
    }),
    login: builder.mutation<AuthResponse, LoginInput>({
      query: (body) => ({ url: "auth/login", method: "POST", body }),
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: "auth/logout", method: "POST", timeout: 10000 }),
    }),
    getMe: builder.query<User, void>({
      query: () => "users/me",
      providesTags: ["Me"],
    }),
    updateProfile: builder.mutation<User, UpdateProfileInput>({
      query: (body) => ({ url: "users/me", method: "PATCH", body }),
      invalidatesTags: ["Me"],
    }),
    changeEmail: builder.mutation<User, ChangeEmailInput>({
      query: (body) => ({ url: "users/me", method: "PATCH", body }),
      invalidatesTags: ["Me"],
    }),
    changePassword: builder.mutation<void, ChangePasswordInput>({
      query: (body) => ({
        url: "users/me/password",
        method: "PATCH",
        body,
      }),
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useGetMeQuery,
  useUpdateProfileMutation,
  useChangeEmailMutation,
  useChangePasswordMutation,
} = authApi;
