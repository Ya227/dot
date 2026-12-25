import { AppError } from "../../middleware/errorHandler";

import type { PoolClient } from "pg";
const PRO_SUBSCRIPTION_STATUS = "pro";
const AI_FREE_DREAM_LIMIT_REACHED = "AI_FREE_DREAM_LIMIT_REACHED";
const AI_FREE_DREAM_LIMIT_MESSAGE =
  "Бесплатный доступ к ИИ уже использован для другой мечты. Оформите Pro, чтобы продолжить.";

interface AiAccessRow {
  subscription_status: string;
  free_ai_dream_id: string | null;
}

export async function claimAiAccess(client: PoolClient, userId: string, dreamId: string) {
  await checkAiAccess(client, userId, dreamId, true);
}

export async function checkAiAccess(
  client: PoolClient,
  userId: string,
  dreamId: string,
  claimFreeDream: boolean,
) {
  const result = await client.query<AiAccessRow>(
    `SELECT subscription_status, free_ai_dream_id
       FROM users
       WHERE id = $1
       FOR UPDATE`,
    [userId],
  );
  const access = result.rows[0];
  if (!access) {
    throw new AppError("Пользователь не найден", 404, "USER_NOT_FOUND");
  }
  if (access.subscription_status === PRO_SUBSCRIPTION_STATUS) {
    return;
  }
  if (access.free_ai_dream_id && access.free_ai_dream_id !== dreamId) {
    throw new AppError(AI_FREE_DREAM_LIMIT_MESSAGE, 403, AI_FREE_DREAM_LIMIT_REACHED);
  }
  if (claimFreeDream && !access.free_ai_dream_id) {
    await client.query(
      `UPDATE users
         SET free_ai_dream_id = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
      [dreamId, userId],
    );
  }
}
