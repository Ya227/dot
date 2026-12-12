import { describe, expect, it } from "@jest/globals";

import { getApiBaseUrl } from "../../src/services/apiBaseUrl";

describe("API base URL", () => {
  it("uses the local backend for localhost development", () => {
    expect(getApiBaseUrl("localhost")).toBe("http://localhost:3001/api/");
    expect(getApiBaseUrl("127.0.0.1")).toBe("http://localhost:3001/api/");
  });

  it("uses the Render backend for the deployed frontend", () => {
    expect(getApiBaseUrl("ift-1.brojs.ru")).toBe("https://dot-euvr.onrender.com/api/");
  });
});
