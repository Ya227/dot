/** @jest-environment node */

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../src/services/tokenStorage", () => ({
  getAccessToken: jest.fn(),
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
}));

import { baseQueryWithReauth } from "../../src/services/baseQueryWithReauth";
import * as tokenStorage from "../../src/services/tokenStorage";

import type { BaseQueryApi } from "@reduxjs/toolkit/query";

const context = (): BaseQueryApi => ({
  endpoint: "getDreams",
  type: "query",
  signal: new AbortController().signal,
  abort: jest.fn(),
  getState: () => ({}),
  dispatch: jest.fn() as BaseQueryApi["dispatch"],
  extra: {},
});
const jsonResponse = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("Обновление токена доступа", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(tokenStorage.getAccessToken).mockReturnValue("expired-token");
    jest
      .mocked(tokenStorage.setAccessToken)
      .mockImplementation((token) =>
        jest.mocked(tokenStorage.getAccessToken).mockReturnValue(token),
      );
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("обновляет токен после ответа 401 и повторяет исходный запрос с новым токеном", async () => {
    const requests: Array<{ path: string; method: string; authorization: string | null }> = [];
    jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
      const request = new Request(input, init);
      const entry = {
        path: new URL(request.url).pathname,
        method: request.method,
        authorization: request.headers.get("Authorization"),
      };
      requests.push(entry);
      if (entry.path.endsWith("/auth/refresh")) return jsonResponse({ token: "fresh-token" }, 200);
      return entry.authorization === "Bearer fresh-token"
        ? jsonResponse([{ id: "dream" }], 200)
        : jsonResponse({ message: "Expired" }, 401);
    });
    const result = await baseQueryWithReauth("dreams", context(), {});
    expect(result.data).toEqual([{ id: "dream" }]);
    expect(tokenStorage.setAccessToken).toHaveBeenCalledWith("fresh-token");
    expect(requests.map(({ path, method }) => [path, method])).toEqual([
      ["/api/dreams", "GET"],
      ["/api/auth/refresh", "POST"],
      ["/api/dreams", "GET"],
    ]);
    expect(requests[0].authorization).toBe("Bearer expired-token");
    expect(requests[2].authorization).toBe("Bearer fresh-token");
  });

  it("передаёт ошибку 503 от сервиса ИИ без обновления токена и повторного запроса", async () => {
    const failure = {
      success: false,
      message: "GigaChat недоступен",
      code: "AI_PROVIDER_UNAVAILABLE",
    };
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(jsonResponse(failure, 503));
    const result = await baseQueryWithReauth(
      { url: "dreams/dream/chat/messages", method: "POST", body: { instruction: "Составь план" } },
      { ...context(), endpoint: "sendChatMessage", type: "mutation" },
      {},
    );
    expect(result.error).toEqual({ status: 503, data: failure });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(tokenStorage.setAccessToken).not.toHaveBeenCalled();
  });
});
