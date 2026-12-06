import { NextFunction, Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { planAiService } from "../services/planAi/planService";

export class PlanAiController {
  static async generate(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dreamId = req.params.dreamId as string;
      const result = await planAiService.generate(dreamId, req.user!.id);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async revise(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        throw new AppError("Тело запроса должно быть JSON-объектом", 400, "INVALID_REQUEST");
      }
      const instruction =
        typeof req.body.instruction === "string" ? req.body.instruction.trim() : "";
      if (!instruction || instruction.length > 2000) {
        throw new AppError(
          "instruction должен содержать от 1 до 2000 символов",
          400,
          "INVALID_REQUEST",
        );
      }

      const dreamId = req.params.dreamId as string;
      const result = await planAiService.revise(dreamId, req.user!.id, instruction);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
