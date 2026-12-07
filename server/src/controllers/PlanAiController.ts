import { NextFunction, Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { AppError } from "../middleware/errorHandler";
import { planAiService } from "../services/planAi/planService";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

      let proposalId: string | undefined;
      if (Object.prototype.hasOwnProperty.call(req.body, "proposalId")) {
        if (typeof req.body.proposalId !== "string" || !UUID_PATTERN.test(req.body.proposalId)) {
          throw new AppError("Некорректный идентификатор предложения", 400, "INVALID_PROPOSAL_ID");
        }
        proposalId = req.body.proposalId;
      }

      const dreamId = req.params.dreamId as string;
      const result = await planAiService.revise(dreamId, req.user!.id, instruction, proposalId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  static async confirmRevision(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const proposalId = req.params.proposalId as string;
      if (!UUID_PATTERN.test(proposalId)) {
        throw new AppError("Некорректный идентификатор предложения", 400, "INVALID_PROPOSAL_ID");
      }

      const dreamId = req.params.dreamId as string;
      const result = await planAiService.confirmRevision(dreamId, req.user!.id, proposalId);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}
