const assert = require("node:assert/strict");
const http = require("node:http");
const { after, before, describe, it } = require("node:test");

process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-bytes-long";
process.env.JWT_EXPIRES_IN = "1h";

const app = require("../../server/dist/app").default;
const pool = require("../../server/dist/models/database").default;
const { createAccessToken } = require("../../server/dist/utils/jwt");

const DREAM_ID = "00000000-0000-4000-8000-000000000101";
const USER_ID = "00000000-0000-4000-8000-000000000102";

let server;
let baseUrl;
const originalQuery = pool.query;
const originalProvider = process.env.AI_PROVIDER;
const originalAuthKey = process.env.GIGACHAT_AUTH_KEY;

const request = async (path, { method = "POST", token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return {
    status: response.status,
    body: await response.json(),
  };
};

describe("AI plan API configuration errors", () => {
  before(async () => {
    pool.query = async (sql, values = []) => {
      if (sql.replace(/\s+/g, " ").trim().startsWith("SELECT d.*")) {
        assert.equal(values[0], DREAM_ID);
        assert.equal(values[1], USER_ID);
        return {
          rows: [
            {
              id: DREAM_ID,
              user_id: USER_ID,
              title: "Learn pottery",
              description: null,
              target_date: null,
              stages: [],
            },
          ],
        };
      }
      throw new Error(`Unexpected SQL in AI API test: ${sql}`);
    };

    process.env.AI_PROVIDER = "gigachat";
    delete process.env.GIGACHAT_AUTH_KEY;
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    pool.query = originalQuery;
    if (originalProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = originalProvider;
    if (originalAuthKey === undefined) delete process.env.GIGACHAT_AUTH_KEY;
    else process.env.GIGACHAT_AUTH_KEY = originalAuthKey;
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  });

  it("returns a controlled error when the Authorization Key is missing", async () => {
    const token = createAccessToken({ id: USER_ID, email: "ai-test@example.com" });
    const response = await request(`/api/dreams/${DREAM_ID}/plan/generate`, { token });

    assert.equal(response.status, 503);
    assert.deepEqual(response.body, {
      success: false,
      message: "Не настроен ключ авторизации GigaChat",
      code: "AI_PROVIDER_NOT_CONFIGURED",
    });
  });

  it("requires authentication before the AI endpoint is reached", async () => {
    const response = await request(`/api/dreams/${DREAM_ID}/plan/generate`);
    assert.equal(response.status, 401);
  });

  it("requires authentication before a proposal can be confirmed", async () => {
    const response = await request(
      `/api/dreams/${DREAM_ID}/plan/proposals/00000000-0000-4000-8000-000000000103/confirm`,
    );
    assert.equal(response.status, 401);
  });

  it("rejects an invalid proposal ID before calling the service", async () => {
    const token = createAccessToken({ id: USER_ID, email: "ai-test@example.com" });
    const response = await request(`/api/dreams/${DREAM_ID}/plan/revise`, {
      token,
      body: { instruction: "Уточни план", proposalId: "not-a-uuid" },
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.code, "INVALID_PROPOSAL_ID");
  });
});
