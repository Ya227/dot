import { Router } from "express";

import { HabitController } from "../controllers/HabitController";
import { authenticate } from "../middleware/auth";

const router = Router();

router.use(authenticate);

router.get("/completions", HabitController.getHabitCompletions);
router.get("/activity", HabitController.getHabitActivity);
router.get("/", HabitController.getHabits);
router.get("/:id", HabitController.getHabitById);
router.post("/", HabitController.createHabit);
router.post("/:id/completions", HabitController.createHabitCompletion);
router.delete("/:id/completions/:date", HabitController.deleteHabitCompletion);
router.put("/:id", HabitController.updateHabit);
router.delete("/:id", HabitController.deleteHabit);

export default router;
