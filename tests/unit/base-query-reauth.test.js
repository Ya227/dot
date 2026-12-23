/** @jest-environment node */

const { afterEach, beforeEach, describe, expect, it } = require("@jest/globals");

jest.mock("../../src/services/tokenStorage", () => ({
  getAccessToken: jest.fn(),
  setAccessToken: jest.fn(),
  clearAccessToken: jest.fn(),
}));

const tokenStorage = require("../../src/services/tokenStorage");
const { baseQueryWithReauth } = require("../../src/services/baseQueryWithReauth");

const context = () => ({
  endpoint: "getDreams",
  type: "query",
  signal: new AbortController().signal,
  getState: () => ({}),
  dispatch: jest.fn(),
});
const jsonResponse = (body, status) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("Обновление токена при запросах фронтенда", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    tokenStorage.getAccessToken.mockReturnValue("expired-token");
    tokenStorage.setAccessToken.mockImplementation((token) =>
      tokenStorage.getAccessToken.mockReturnValue(token),
    );
  });
  afterEach(() => jest.restoreAllMocks());

  it("после HTTP 401 обновляет токен и повторяет исходный запрос с новым Bearer", async () => {
    const requests = [];
    jest.spyOn(global, "fetch").mockImplementation(async (request) => {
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

  it("передаёт ошибку ИИ HTTP 503 без обновления токена и повторного запроса", async () => {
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
