// Jest запускает тесты в CommonJS, поэтому Babel преобразует эти зависимости из ESM.
const markdownModules = [
  "@brojs/cli",
  "react-markdown",
  "remark-.*",
  "unified",
  "vfile.*",
  "mdast-.*",
  "micromark.*",
  "hast-.*",
  "unist-.*",
  "@ungap/structured-clone",
  "bail",
  "ccount",
  "character-.*",
  "comma-separated-tokens",
  "decode-named-character-reference",
  "devlop",
  "escape-string-regexp",
  "estree-util-is-identifier-name",
  "html-url-attributes",
  "is-alphabetical",
  "is-alphanumerical",
  "is-decimal",
  "is-hexadecimal",
  "is-plain-obj",
  "longest-streak",
  "markdown-table",
  "parse-entities",
  "property-information",
  "space-separated-tokens",
  "stringify-entities",
  "trim-lines",
  "trough",
  "zwitch",
].join("|");

const sharedOptions = {
  setupFiles: ["<rootDir>/tests/brojs-setup.ts"],
  transform: { "^.+\\.[jt]sx?$": "babel-jest" },
  transformIgnorePatterns: [`/node_modules/(?!(${markdownModules})/)`],
};

module.exports = {
  maxWorkers: 4,
  projects: [
    {
      ...sharedOptions,
      displayName: "ui",
      testEnvironment: "jsdom",
      testMatch: ["<rootDir>/tests/unit/**/*.test.tsx"],
      moduleNameMapper: {
        "\\.(jpg|jpeg|png|gif|webp|svg)$": "<rootDir>/tests/mocks/fileMock.ts",
      },
    },
    {
      ...sharedOptions,
      displayName: "logic",
      testEnvironment: "node",
      testMatch: ["<rootDir>/tests/unit/**/*.test.ts"],
    },
  ],
  collectCoverageFrom: ["src/**/*.{ts,tsx}", "server/src/**/*.ts", "!**/*.d.ts"],
  coverageDirectory: "<rootDir>/coverage",
  coverageReporters: ["text-summary", "html", "lcov", "json-summary"],
};
