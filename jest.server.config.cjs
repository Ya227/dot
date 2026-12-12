module.exports = {
  displayName: "server",
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/unit/**/*.test.js"],
  transform: { "^.+\\.[jt]s$": "babel-jest" },
  collectCoverageFrom: ["server/src/**/*.ts", "!server/src/**/*.d.ts"],
  coverageDirectory: "<rootDir>/coverage/server",
  coverageReporters: ["text", "html", "lcovonly", "json-summary"],
};
