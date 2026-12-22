import { Request, Response } from "express";

import { AppError } from "../middleware/errorHandler";
import { searchWildberriesProducts } from "../services/wildberries";

export { buildWildberriesSearchUrl } from "../services/wildberries";

export class WildberriesController {
  static async search(req: Request, res: Response): Promise<void> {
    const query = req.query.q;
    if (typeof query !== "string" || !query.trim()) {
      res.status(400).json({ error: "Не указан параметр q" });
      return;
    }

    if (query.length > 200) {
      res.status(400).json({ error: "Параметр q не должен превышать 200 символов" });
      return;
    }

    try {
      const products = await searchWildberriesProducts(query);
      res.json({ products });
    } catch (error) {
      if (error instanceof AppError && error.code === "WB_SEARCH_BLOCKED") {
        res.status(503).json({ error: error.message });
        return;
      }
      console.error("Ошибка поиска товаров Wildberries:", error);
      res.status(502).json({ error: "Не удалось получить товары с Wildberries" });
    }
  }
}
