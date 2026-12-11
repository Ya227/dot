import { Router } from "express";

import authRoutes from "./authRoutes";
import dreamRoutes from "./dreamRoutes";
import habitRoutes from "./habitRoutes";
import planRoutes from "./planRoutes";
import userRoutes from "./userRoutes";
import wildberriesRoutes from "./wildberriesRoutes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/dreams", dreamRoutes);
router.use("/habits", habitRoutes);
router.use(planRoutes);
router.use(wildberriesRoutes);

export default router;
