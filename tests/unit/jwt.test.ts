import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

import { authenticate } from "../../server/src/middleware/auth";
import {
  assertJwtConfiguration,
  createAccessToken,
  verifyAccessToken,
} from "../../server/src/utils/jwt";

import type { AuthRequest } from "../../server/src/middleware/auth";
import type { Response } from "express";

const user = { id: "user-id", email: "test@example.invalid" };

beforeEach(() => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    JWT_SECRET: "unit-test-secret-at-least-32-bytes-long",
    JWT_EXPIRES_IN: "1h",
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Проверка токенов доступа", () => {
  it("возвращает идентификатор и почту пользователя из действующего токена", () => {
    expect(verifyAccessToken(createAccessToken(user))).toEqual(user);
  });

  it("отклоняет просроченный токен", () => {
    process.env.JWT_EXPIRES_IN = "-1s";

    expect(() => verifyAccessToken(createAccessToken(user))).toThrow("jwt expired");
  });

  it("отклоняет токен, подписанный другим секретом", () => {
    const token = createAccessToken(user);
    process.env.JWT_SECRET = "different-unit-test-secret-at-least-32-bytes";

    expect(() => verifyAccessToken(token)).toThrow("invalid signature");
  });

  it("проверяет минимальную длину секрета при запуске", () => {
    process.env.JWT_SECRET = "short";

    expect(assertJwtConfiguration).toThrow("JWT_SECRET must be configured with at least 32 bytes");
  });
});

describe("Доступ к защищённым маршрутам", () => {
  const responseMock = () => {
    const response = { status: jest.fn(), json: jest.fn() };
    response.status.mockReturnValue(response);
    return response;
  };

  it("передаёт идентификатор авторизованного пользователя следующему обработчику", () => {
    const request = {
      header: () => `Bearer ${createAccessToken(user)}`,
    } as unknown as AuthRequest;
    const response = responseMock();
    const next = jest.fn();
    authenticate(request, response as unknown as Response, next);
    expect(request.user).toEqual(user);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(response.status).not.toHaveBeenCalled();
  });

  it.each([
    ["заголовок авторизации отсутствует", undefined],
    ["использована неподдерживаемая схема авторизации", "Basic token"],
    ["после схемы авторизации отсутствует токен", "Bearer"],
    ["токен недействителен", "Bearer invalid-token"],
    ["после токена есть лишние данные", "Bearer token unexpected"],
  ])("возвращает ошибку 401, если %s", (_, authorization) => {
    const response = responseMock();
    const next = jest.fn();
    authenticate(
      { header: () => authorization } as unknown as AuthRequest,
      response as unknown as Response,
      next,
    );
    expect(response.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });
});
