const { afterEach, beforeEach, describe, expect, it } = require("@jest/globals");

const {
  assertJwtConfiguration,
  createAccessToken,
  verifyAccessToken,
} = require("../../server/src/utils/jwt");

const user = { id: "user-id", email: "test@example.invalid" };
const { authenticate } = require("../../server/src/middleware/auth");

beforeEach(() => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    JWT_SECRET: "unit-test-secret-at-least-32-bytes-long",
    JWT_EXPIRES_IN: "1h",
  });
});

afterEach(() => jest.restoreAllMocks());

describe("Серверные JWT", () => {
  it("возвращает идентификатор и email пользователя из действующего токена", () => {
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

describe("Защита серверных маршрутов", () => {
  const responseMock = () => {
    const response = { status: jest.fn(), json: jest.fn() };
    response.status.mockReturnValue(response);
    return response;
  };

  it("передаёт идентификатор авторизованного пользователя следующему обработчику", () => {
    const request = { header: () => `Bearer ${createAccessToken(user)}` };
    const response = responseMock();
    const next = jest.fn();
    authenticate(request, response, next);
    expect(request.user).toEqual(user);
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith();
    expect(response.status).not.toHaveBeenCalled();
  });

  it.each([undefined, "Basic token", "Bearer", "Bearer invalid-token", "Bearer token unexpected"])(
    "отклоняет недействительный заголовок авторизации %s",
    (authorization) => {
      const response = responseMock();
      const next = jest.fn();
      authenticate({ header: () => authorization }, response, next);
      expect(response.status).toHaveBeenCalledWith(401);
      expect(next).not.toHaveBeenCalled();
    },
  );
});
