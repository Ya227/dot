import pool from "./database";

export type DreamBoardItemType = "photo" | "sticker" | "link";
export type DreamBoardShape = "rectangle" | "circle" | "triangle" | "star" | "pentagon" | "none";

export interface IDreamBoardItem {
  id: string;
  type: DreamBoardItemType;
  content: string;
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  textColor?: string;
  shape?: DreamBoardShape;
}

export interface IDreamBoard {
  items: IDreamBoardItem[];
  isSaved: boolean;
}

interface DreamBoardStateRow {
  dream_board_saved: boolean;
}

interface DreamBoardRow {
  item_key: string;
  item_type: DreamBoardItemType;
  content: string;
  title: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string | null;
  text_color: string | null;
  shape: DreamBoardShape | null;
}

const toBoardItem = (row: DreamBoardRow): IDreamBoardItem => ({
  id: row.item_key,
  type: row.item_type,
  content: row.content,
  ...(row.title === null ? {} : { title: row.title }),
  x: row.x,
  y: row.y,
  width: row.width,
  height: row.height,
  ...(row.color === null ? {} : { color: row.color }),
  ...(row.text_color === null ? {} : { textColor: row.text_color }),
  ...(row.shape === null ? {} : { shape: row.shape }),
});

export class DreamBoardModel {
  static async findByDreamForUser(
    dreamId: string,
    userId: string,
  ): Promise<IDreamBoard | undefined> {
    const dreamResult = await pool.query<DreamBoardStateRow>(
      "SELECT dream_board_saved FROM dreams WHERE id = $1 AND user_id = $2",
      [dreamId, userId],
    );
    if (dreamResult.rowCount === 0) return undefined;

    const result = await pool.query<DreamBoardRow>(
      `SELECT bi.item_key, bi.item_type, bi.content, bi.title, bi.x, bi.y,
              bi.width, bi.height, bi.color, bi.text_color, bi.shape
       FROM dream_board_items bi
       WHERE bi.dream_id = $1
       ORDER BY bi.item_order`,
      [dreamId],
    );
    return {
      items: result.rows.map(toBoardItem),
      isSaved: dreamResult.rows[0].dream_board_saved,
    };
  }

  static async replaceForUser(
    dreamId: string,
    userId: string,
    items: IDreamBoardItem[],
  ): Promise<IDreamBoard | undefined> {
    const client = await pool.connect();
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      const dreamResult = await client.query(
        "SELECT id FROM dreams WHERE id = $1 AND user_id = $2 FOR UPDATE",
        [dreamId, userId],
      );
      if (dreamResult.rowCount === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return undefined;
      }

      await client.query(
        "UPDATE dreams SET dream_board_saved = TRUE WHERE id = $1 AND user_id = $2",
        [dreamId, userId],
      );
      await client.query("DELETE FROM dream_board_items WHERE dream_id = $1", [dreamId]);
      for (const [itemOrder, item] of items.entries()) {
        await client.query(
          `INSERT INTO dream_board_items
             (dream_id, item_key, item_order, item_type, content, title, x, y,
              width, height, color, text_color, shape)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            dreamId,
            item.id,
            itemOrder,
            item.type,
            item.content,
            item.title ?? null,
            item.x,
            item.y,
            item.width,
            item.height,
            item.color ?? null,
            item.textColor ?? null,
            item.shape ?? null,
          ],
        );
      }

      await client.query("COMMIT");
      transactionStarted = false;
      return { items, isSaved: true };
    } catch (error) {
      if (transactionStarted) await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}
