import { Request, Response } from "express";
import { chromium } from "playwright";

interface ScrapedProduct {
  id: string;
  title: string;
  price?: number;
  currency: string;
  image?: string;
  url: string;
  source: string;
}

export const buildWildberriesSearchUrl = (query: string): string => {
  const baseUrl = "https://www.wildberries.ru";
  const path = "/catalog/0/search.aspx";
  const url = new URL(path, baseUrl);
  url.searchParams.set("search", query.trim());
  return url.toString();
};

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

    let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
    try {
      browser = await chromium.launch({ headless: true });

      const context = await browser.newContext({
        locale: "ru-RU",
        viewport: { width: 1366, height: 768 },
      });

      const page = await context.newPage();

      const searchUrl = buildWildberriesSearchUrl(query);

      const response = await page.goto(searchUrl, {
        waitUntil: "domcontentloaded",
        timeout: 25000,
      });
      if (response?.status() === 498) {
        console.warn("Wildberries ограничил автоматический поиск (HTTP 498)");
        res.status(503).json({ error: "Wildberries временно ограничил поиск товаров" });
        return;
      }
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});

      const extractProducts = async (): Promise<ScrapedProduct[]> => {
        await page.waitForFunction(
          "() => document.querySelector(\"a[href*='/detail.aspx']\") !== null || " +
            "document.body.innerText.includes('Ничего не найдено')",
          null,
          { timeout: 20000 },
        );

        await page.waitForTimeout(1000);

        return await page.$$eval(".product-card", (cards) => {
          return cards.slice(0, 10).map((card) => {
            const linkEl = card.querySelector("a[href*='/detail.aspx']");
            const href = linkEl?.getAttribute("href") || "";
            const nmId =
              card.getAttribute("data-nm-id") ||
              href.match(/catalog\/(\d+)/)?.[1] ||
              Math.random().toString(36).slice(2);

            const brand = card.querySelector(".product-card__brand")?.textContent?.trim() || "";
            const name =
              card
                .querySelector(".product-card__name")
                ?.textContent?.replace(/^\/\s*/, "")
                .trim() ||
              linkEl?.getAttribute("aria-label")?.trim() ||
              "Товар Wildberries";

            const priceText = card.querySelector(".price__lower-price, ins")?.textContent || "";
            const numericPrice = Number(priceText.replace(/[^\d]/g, ""));

            const imgEl = card.querySelector("img");
            const rawImg = imgEl?.getAttribute("src") || imgEl?.getAttribute("data-src-pb") || "";
            const image = rawImg.startsWith("//") ? `https:${rawImg}` : rawImg || undefined;

            return {
              id: `wb-${nmId}`,
              title: brand ? `${brand} — ${name}` : name,
              price: numericPrice > 0 ? numericPrice : undefined,
              currency: "RUB",
              image,
              url: `https://www.wildberries.ru/catalog/${encodeURIComponent(nmId)}/detail.aspx`,
              source: "Wildberries",
            };
          });
        });
      };

      let products: ScrapedProduct[];
      try {
        products = await extractProducts();
      } catch (err) {
        if (err instanceof Error && err.message.includes("Execution context was destroyed")) {
          await page.waitForLoadState("domcontentloaded", { timeout: 15000 });
          products = await extractProducts();
        } else {
          throw err;
        }
      }

      const [title, productLinks, productCards] = await Promise.all([
        page.title().catch(() => null),
        page
          .locator("a[href*='/detail.aspx']")
          .count()
          .catch(() => null),
        page
          .locator(".product-card")
          .count()
          .catch(() => null),
      ]);
      console.info("Wildberries: результат поиска", {
        title,
        productLinks,
        productCards,
        extracted: products.length,
      });

      res.json({ products });
    } catch (error) {
      console.error("Ошибка поиска товаров Wildberries:", error);
      res.status(502).json({ error: "Не удалось получить товары с Wildberries" });
    } finally {
      if (browser) {
        await browser.close().catch((error: unknown) => {
          console.error("Ошибка закрытия браузера Playwright:", error);
        });
      }
    }
  }
}
