const assert = require("node:assert/strict");
const { describe, it } = require("@jest/globals");

const { buildWildberriesSearchUrl } = require("../../server/src/controllers/WildberriesController");

describe("Wildberries search URL", () => {
  it("encodes the search term in the WB catalog search route", () => {
    const term = "лыжи & ботинки";
    const url = new URL(buildWildberriesSearchUrl(`  ${term}  `));

    assert.equal(url.origin, "https://www.wildberries.ru");
    assert.equal(url.pathname, "/catalog/0/search.aspx");
    assert.equal(url.searchParams.get("search"), term);
  });
});
