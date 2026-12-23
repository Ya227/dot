import { Router } from "express";

import { DreamChatController } from "../controllers/DreamChatController";
import { PlanAiController } from "../controllers/PlanAiController";
import { PlanController } from "../controllers/PlanController";
import { authenticate } from "../middleware/auth";

const router = Router();

router.get("/dreams/:dreamId/chat", authenticate, DreamChatController.history);
router.post("/dreams/:dreamId/chat/import", authenticate, DreamChatController.importHistory);
router.post("/dreams/:dreamId/chat/messages", authenticate, DreamChatController.send);
router.post(
  "/dreams/:dreamId/chat/proposals/:proposalId/confirm",
  authenticate,
  DreamChatController.confirm,
);

router.put("/dreams/:dreamId/plan", authenticate, PlanController.save);

// Маршруты для генерации и ревизии плана с использованием AI
router.post("/dreams/:dreamId/plan/generate", authenticate, PlanAiController.generate);
router.post("/dreams/:dreamId/plan/revise", authenticate, PlanAiController.revise);
router.post(
  "/dreams/:dreamId/plan/proposals/:proposalId/confirm",
  authenticate,
  PlanAiController.confirmRevision,
);

// Маршруты для этапов (привязаны к конкретной мечте)
router.post("/dreams/:dreamId/stages", authenticate, PlanController.createStage);
router.put("/stages/:id", authenticate, PlanController.updateStage);
router.delete("/stages/:id", authenticate, PlanController.deleteStage);

// Маршруты для задач (привязаны к конкретному этапу или независимы по ID)
router.post("/stages/:stageId/tasks", authenticate, PlanController.createTask);
router.patch("/tasks/:id", authenticate, PlanController.updateTask);
router.delete("/tasks/:id", authenticate, PlanController.deleteTask);

export default router;
