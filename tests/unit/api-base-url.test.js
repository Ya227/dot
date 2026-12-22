const { describe, expect, it } = require("@jest/globals");

const { getApiBaseUrl } = require("../../src/services/apiBaseUrl");

describe("API base URL", () => {
  it.each(["localhost", "127.0.0.1", "::1", "[::1]"])(
    "uses the local backend for %s",
    (hostname) => {
      expect(getApiBaseUrl(hostname)).toBe("http://localhost:3001/api/");
    },
  );

  it("uses the Render backend for the deployed frontend", () => {
    expect(getApiBaseUrl("ift-1.brojs.ru")).toBe("https://dot-euvr.onrender.com/api/");
    expect(getApiBaseUrl("localhost.example.invalid")).toBe("https://dot-euvr.onrender.com/api/");
  });
});
