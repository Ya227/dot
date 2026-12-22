import { NextFunction, Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { dreamChatService } from "../services/dreamChat";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function dreamId(req: AuthRequest): string {
  const id = req.params.dreamId as string;
  if (!UUID_PATTERN.test(id)) throw new AppError("Некорректный идентификатор мечты", 400);
  return id;
}

export class DreamChatController {
  static async history(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      res.json(await dreamChatService.history(dreamId(req), req.user!.id));
    } catch (error) {
      next(error);
    }
  }

  static async importHistory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const messages: unknown = req.body?.messages;
      if (!Array.isArray(messages) || messages.length > 1000) {
        throw new AppError("Некорректная история чата", 400);
      }
      res.json(await dreamChatService.importHistory(dreamId(req), req.user!.id, messages));
    } catch (error) {
      next(error);
    }
  }

  static async send(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const instruction =
        typeof req.body?.instruction === "string" ? req.body.instruction.trim() : "";
      if (!instruction || instruction.length > 2000) {
        throw new AppError(
          "Сообщение должно содержать от 1 до 2000 символов",
          400,
          "INVALID_REQUEST",
        );
      }
      res.json(await dreamChatService.send(dreamId(req), req.user!.id, instruction));
    } catch (error) {
      next(error);
    }
  }

  static async confirm(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const proposalId = req.params.proposalId as string;
      if (!UUID_PATTERN.test(proposalId))
        throw new AppError("Некорректный идентификатор предложения", 400);
      const messageId = req.body?.messageId;
      if (typeof messageId !== "string" || !/^\d{1,19}$/.test(messageId)) {
        throw new AppError("Некорректный идентификатор сообщения", 400);
      }
      res.json(await dreamChatService.confirm(dreamId(req), req.user!.id, proposalId, messageId));
    } catch (error) {
      next(error);
    }
  }
}
