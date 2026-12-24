type ErrorDetails = Record<string, unknown>;

const serializeError = (error: unknown): ErrorDetails => {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
    };
  }

  if (typeof error === "object" && error !== null) {
    const record = error as Record<string, unknown>;
    const result: ErrorDetails = {};

    for (const key of ["status", "message", "data", "originalStatus"]) {
      if (key in record) result[key] = record[key];
    }

    if (Object.keys(result).length > 0) return result;
  }

  return { value: String(error) };
};

export const logAboutDreamError = (
  component: string,
  message: string,
  details: ErrorDetails = {},
  error?: unknown,
) => {
  console.error(`[AboutDream:${component}] ${message}`, {
    ...details,
    ...(error !== undefined ? { error: serializeError(error) } : {}),
  });
};

export const logAboutDreamWarning = (
  component: string,
  message: string,
  details: ErrorDetails = {},
) => {
  console.warn(`[AboutDream:${component}] ${message}`, details);
};

