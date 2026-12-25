import { createHash, randomBytes } from "crypto";

import bcrypt from "bcryptjs";
import { NextFunction, Request, Response } from "express";

import { AppError } from "../middleware/errorHandler";
import { AuthSessionModel, IUser, UserModel } from "../models";
import { createAccessToken } from "../utils/jwt";

const BCRYPT_ROUNDS = 12;
const MAX_PASSWORD_BYTES = 72;
const MAX_AVATAR_URL_LENGTH = 7 * 1024 * 1024;
const REFRESH_COOKIE_NAME = "dot.refresh";
const REFRESH_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const publicUser = (user: IUser) => ({
  id: user.id,
  email: user.email,
  first_name: user.first_name,
  last_name: user.last_name,
  avatar_url: user.avatar_url,
  created_at: user.created_at,
});

const parseCredentials = (body: unknown) => {
  if (!isRecord(body)) {
    throw new AppError("Тело запроса должно быть JSON-объектом", 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError("Укажите корректный email", 400);
  }
  if (
    Buffer.byteLength(password, "utf8") < 8 ||
    Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES
  ) {
    throw new AppError("Пароль должен содержать от 8 до 72 байт", 400);
  }

  return { email, password, body };
};

const getOptionalProfileField = (
  body: Record<string, unknown>,
  field: "first_name" | "last_name" | "avatar_url",
  maxLength: number,
): string | null => {
  const value = body[field];
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string" || value.length > maxLength) {
    throw new AppError(`Некорректное поле ${field}`, 400);
  }
  return value.trim() || null;
};

const isUniqueViolation = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "23505";

const refreshCookieOptions = () => {
  const isProduction = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? ("none" as const) : ("lax" as const),
    path: "/api/auth",
  };
};

const hashRefreshToken = (token: string) => createHash("sha256").update(token).digest("hex");

const readRefreshToken = (req: Request): string | null => {
  const cookieHeader = req.header("cookie");
  if (!cookieHeader) return null;

  const cookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${REFRESH_COOKIE_NAME}=`));
  const token = cookie?.slice(REFRESH_COOKIE_NAME.length + 1);
  return token || null;
};

const issueSession = async (user: IUser, res: Response, statusCode: number): Promise<void> => {
  const refreshToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + REFRESH_SESSION_TTL_MS);
  await AuthSessionModel.create(user.id, hashRefreshToken(refreshToken), expiresAt);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...refreshCookieOptions(),
    maxAge: REFRESH_SESSION_TTL_MS,
  });
  res.status(statusCode).json({ user: publicUser(user), token: createAccessToken(user) });
};

export class AuthController {
  static async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password, body } = parseCredentials(req.body);
      if (!isRecord(body)) {
        throw new AppError("Тело запроса должно быть JSON-объектом", 400);
      }

      const existing = await UserModel.findByEmail(email);
      if (existing) {
        throw new AppError("Пользователь с таким email уже существует", 409);
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      const user = await UserModel.create(email, passwordHash, {
        first_name: getOptionalProfileField(body, "first_name", 100),
        last_name: getOptionalProfileField(body, "last_name", 100),
        avatar_url: getOptionalProfileField(body, "avatar_url", MAX_AVATAR_URL_LENGTH),
      });

      await issueSession(user, res, 201);
    } catch (error) {
      if (isUniqueViolation(error)) {
        next(new AppError("Пользователь с таким email уже существует", 409));
        return;
      }
      next(error);
    }
  }

  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = parseCredentials(req.body);
      const user = await UserModel.findByEmail(email);
      if (!user || !(await bcrypt.compare(password, user.password_hash))) {
        throw new AppError("Неверный email или пароль", 401);
      }

      await issueSession(user, res, 200);
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = readRefreshToken(req);
      if (token) await AuthSessionModel.revoke(hashRefreshToken(token));
      res.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  }

  static async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const currentToken = readRefreshToken(req);
      if (!currentToken) {
        res.status(401).json({ success: false, message: "Сессия истекла, войдите снова" });
        return;
      }

      const nextToken = randomBytes(32).toString("base64url");
      const expiresAt = new Date(Date.now() + REFRESH_SESSION_TTL_MS);
      const userId = await AuthSessionModel.rotate(
        hashRefreshToken(currentToken),
        hashRefreshToken(nextToken),
        expiresAt,
      );
      const user = userId ? await UserModel.findById(userId) : undefined;
      if (!user) {
        res.status(401).json({ success: false, message: "Сессия истекла, войдите снова" });
        return;
      }

      res.cookie(REFRESH_COOKIE_NAME, nextToken, {
        ...refreshCookieOptions(),
        maxAge: REFRESH_SESSION_TTL_MS,
      });
      res.status(200).json({ user: publicUser(user), token: createAccessToken(user) });
    } catch (error) {
      next(error);
    }
  }
}
