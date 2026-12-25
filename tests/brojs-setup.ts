// При импорте BroJS модуль переводов читает localStorage, который недоступен в Node.js.
import { jest } from "@jest/globals";

jest.mock("@brojs/i18nextreactconfig", () => ({}));
