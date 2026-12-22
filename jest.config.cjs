module.exports = {
  testEnvironment: "jsdom",
  testMatch: ["<rootDir>/tests/unit/**/*.test.ts", "<rootDir>/tests/unit/**/*.test.tsx"],
  transform: { "^.+\\.[jt]sx?$": "babel-jest" },
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.d.ts",
    "!src/**/*.styles.ts",
  ],
  coverageReporters: ["html", "lcov", "text"],
};
