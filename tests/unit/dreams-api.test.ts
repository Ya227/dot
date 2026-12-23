/** @jest-environment node */

import { describe, expect, it } from "@jest/globals";

import { getApiErrorMessage } from "../../src/services/dreamsApi";

describe("getApiErrorMessage", () => {
  it("возвращает сообщение из поля data.message", () => {
    const error = {
      data: {
        message: "Мечта не найдена",
      },
    };

    expect(getApiErrorMessage(error, "Ошибка по умолчанию")).toBe("Мечта не найдена");
  });

  it("возвращает сообщение из поля message", () => {
    const error = new Error("Ошибка сети");

    expect(getApiErrorMessage(error, "Ошибка по умолчанию")).toBe("Ошибка сети");
  });

  it("предпочитает data.message обычному полю message", () => {
    const error = {
      data: {
        message: "Сообщение API",
      },
      message: "Общее сообщение",
    };

    expect(getApiErrorMessage(error, "Ошибка по умолчанию")).toBe("Сообщение API");
  });

  it("возвращает резервный текст для некорректного объекта", () => {
    expect(
      getApiErrorMessage({ status: 500 }, "Ошибка по умолчанию"),
    ).toBe("Ошибка по умолчанию");
  });

  it("возвращает резервный текст для null", () => {
    expect(getApiErrorMessage(null, "Ошибка по умолчанию")).toBe("Ошибка по умолчанию");
  });

  it("возвращает резервный текст для undefined", () => {
    expect(getApiErrorMessage(undefined, "Ошибка по умолчанию")).toBe("Ошибка по умолчанию");
  });

  it("возвращает резервный текст для строки", () => {
    expect(getApiErrorMessage("Произошла ошибка", "Ошибка по умолчанию")).toBe(
      "Ошибка по умолчанию",
    );
  });
});
