import { jest } from "@jest/globals";

export const mockNavigate = jest.fn();

export const mockMe = {
  id: "u1",
  email: "user@example.com",
  first_name: "Иван",
  last_name: "Петров",
  avatar_url: null as string | null,
  created_at: "2024-01-15T10:00:00Z",
};

export const createAuthApiMock = () => ({
  useGetMeQuery: jest.fn(),
  useUpdateProfileMutation: jest.fn(),
  useChangeEmailMutation: jest.fn(),
  useChangePasswordMutation: jest.fn(),
  useLoginMutation: jest.fn(),
  useRegisterMutation: jest.fn(),
  setAccessToken: jest.fn(),
});
