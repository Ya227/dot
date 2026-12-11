const { afterEach, beforeEach, describe, expect, it } = require("@jest/globals");

const {
  assertJwtConfiguration,
  createAccessToken,
  verifyAccessToken,
} = require("../../server/src/utils/jwt");

const user = { id: "user-id", email: "test@example.invalid" };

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
