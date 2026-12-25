/** @jest-environment node */

import { describe, expect, it } from "@jest/globals";

import { getApiErrorMessage } from "../../src/services/apiError";

describe("Сообщения об ошибках сервера", () => {
  it("возвращает текст ошибки сети", () => {
    const error = new Error("Ошибка сети");

    expect(getApiErrorMessage(error, "Ошибка по умолчанию")).toBe("Ошибка сети");
  });

  it("выбирает сообщение сервера, если есть и общее описание ошибки", () => {
    const error = {
      data: {
        message: "Сообщение API",
      },
      message: "Общее сообщение",
    };

    expect(getApiErrorMessage(error, "Ошибка по умолчанию")).toBe("Сообщение API");
  });

  it("возвращает текст по умолчанию, если в ответе нет сообщения", () => {
    expect(getApiErrorMessage({ status: 500 }, "Ошибка по умолчанию")).toBe("Ошибка по умолчанию");
  });
});
