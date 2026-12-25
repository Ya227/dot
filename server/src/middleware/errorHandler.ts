import { Request, Response, NextFunction } from "express";

/**
 * Кастомный класс ошибки с HTTP-статусом.
 * Позволяет выбрасывать ошибки с нужным кодом ответа.
 */
export class AppError extends Error {
  public statusCode: number;
  public code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = "AppError";
  }
}

/**
 * Глобальный middleware обработки ошибок.
 * Должен быть подключён ПОСЛЕ всех маршрутов.
 */
const errorHandler = (
  err: Error | AppError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if ("type" in err && err.type === "entity.too.large") {
    res.status(413).json({ message: "Размер запроса превышает 8 МБ" });
    return;
  }
  if ("type" in err && err.type === "entity.parse.failed") {
    res.status(400).json({ message: "Некорректный JSON" });
    return;
  }
  // Если это наша кастомная ошибка — используем её статус
  if (err instanceof AppError) {
    const body: { success: false; message: string; code?: string } = {
      success: false,
      message: err.message,
    };
    if (err.code) body.code = err.code;
    res.status(err.statusCode).json(body);
    return;
  }

  // Для неизвестных ошибок — 500 (внутренняя ошибка сервера)
  console.error("Необработанная ошибка:", err);

  res.status(500).json({
    success: false,
    message: "Внутренняя ошибка сервера",
  });
};

export default errorHandler;
