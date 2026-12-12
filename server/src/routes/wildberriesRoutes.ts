import { Router } from "express";

import { WildberriesController } from "../controllers/WildberriesController";

const router = Router();

router.get("/wb-search", WildberriesController.search);

export default router;
