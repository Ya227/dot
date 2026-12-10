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
      // Используем headless: false для прохождения антибота WB на локальной машине
      try {
        browser = await chromium.launch({
          channel: "chrome",
          headless: false,
          args: ["--disable-blink-features=AutomationControlled"],
        });
      } catch {
        browser = await chromium.launch({
          headless: false,
          args: ["--disable-blink-features=AutomationControlled"],
        });
      }

      const context = await browser.newContext({
        locale: "ru-RU",
        viewport: { width: 1366, height: 768 },
      });

      const page = await context.newPage();

      // Полный URL страницы поиска Wildberries
      const searchUrl = `https://wildberries.ru{encodeURIComponent(
        query.trim()
      )}`;

      await page.goto(searchUrl, { waitUntil: "domcontentloaded", timeout: 25000 });

      // Ждем появления хотя бы одной ссылки на товар ИЛИ текста «Ничего не найдено»
      await page.waitForSelector("a[href*='/detail.aspx'], text=Ничего не найдено", {
        timeout: 20000,
      });

      await page.waitForTimeout(1000);

      // Собираем товары из карточек на странице
      const products: ScrapedProduct[] = await page.$$eval(".product-card", (cards) => {
        return cards.slice(0, 10).map((card) => {
          const linkEl = card.querySelector("a[href*='/detail.aspx']");
          const href = linkEl?.getAttribute("href") || "";
          const nmId =
            card.getAttribute("data-nm-id") ||
            href.match(/catalog\/(\d+)/)?.[1] ||
            Math.random().toString(36).slice(2);

          const brand = card.querySelector(".product-card__brand")?.textContent?.trim() || "";
          const name =
            card.querySelector(".product-card__name")?.textContent?.replace(/^\/\s*/, "").trim() ||
            linkEl?.getAttribute("aria-label")?.trim() ||
            "Товар Wildberries";

          const priceText =
            card.querySelector(".price__lower-price, ins")?.textContent || "";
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
            url: `https://wildberries.ru{nmId}/detail.aspx`,
            source: "Wildberries",
          };
        });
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
