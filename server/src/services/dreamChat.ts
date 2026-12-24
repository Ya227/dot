import { runDreamAgent } from "./dreamAgent";
import { AppError } from "../middleware/errorHandler";
import pool from "../models/database";
import { DreamModel } from "../models/Dream";
import { parsePlanDraft } from "./planAi/planDraft";
import { planAiService } from "./planAi/planService";
import { PlanDraft, PlanDraftStage } from "./planAi/types";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  plan?: PlanDraftStage[];
  habits?: string[];
  proposalId?: string;
  expiresAt?: string;
  confirmed?: boolean;
}

interface ChatRow {
  id: string;
  role: ChatMessage["role"];
  text: string;
  plan: PlanDraft | PlanDraftStage[] | null;
  proposal_id: string | null;
  proposal_draft: unknown;
  expires_at: Date | null;
  consumed_at: Date | null;
  confirmed: boolean;
}

function parseLegacyMessage(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AppError("Некорректная сохранённая история", 400);
  }
  const message = value as Record<string, unknown>;
  if (
    (message.role !== "user" && message.role !== "assistant") ||
    typeof message.text !== "string" ||
    message.text.length > 4000
  ) {
    throw new AppError("Некорректное сохранённое сообщение", 400);
  }
  const plan =
    message.role === "assistant" && message.plan !== undefined
      ? parsePlanDraft({ stages: message.plan }).stages
      : null;
  return {
    role: message.role,
    text: message.text,
    plan,
    confirmed: Boolean(plan && message.confirmed === true),
    proposal_id:
      plan &&
      typeof message.proposalId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(message.proposalId)
        ? message.proposalId
        : null,
  };
}

const pendingRequests = new Set<string>();

async function getDream(dreamId: string, userId: string) {
  const dream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
  if (!dream) throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
  return dream;
}

async function loadMessages(dreamId: string, userId: string): Promise<ChatMessage[]> {
  const result = await pool.query<ChatRow>(
    `SELECT m.id, m.role, m.text, m.plan, m.proposal_id, m.confirmed,
            p.expires_at, p.consumed_at, p.draft AS proposal_draft
     FROM dream_chat_messages m
     LEFT JOIN plan_ai_proposals p ON p.id = m.proposal_id
       AND p.dream_id = m.dream_id AND p.user_id = m.user_id
     WHERE m.dream_id = $1 AND m.user_id = $2
     ORDER BY m.id`,
    [dreamId, userId],
  );
  const newestFirst = [...result.rows].reverse();
  const habitsOnly = (row: ChatRow) =>
    row.plan && !Array.isArray(row.plan) && row.plan.stages.length === 0;
  const latestPlan = newestFirst.find((row) => row.plan && !habitsOnly(row));
  const latestHabits = newestFirst.find(habitsOnly);
  return result.rows.map((row) => {
    // Older messages stored only the array of stages.
    const draft =
      row.plan && parsePlanDraft(Array.isArray(row.plan) ? { stages: row.plan } : row.plan, true);
    const active =
      (row === latestPlan || row === latestHabits) &&
      !row.confirmed &&
      !row.consumed_at &&
      row.proposal_id &&
      row.expires_at &&
      new Date(row.expires_at).getTime() > Date.now() &&
      JSON.stringify(parsePlanDraft(row.proposal_draft, true)) === JSON.stringify(draft);
    return {
      id: row.id,
      role: row.role,
      text: row.text,
      ...(draft ? { plan: draft.stages, habits: draft.habits, confirmed: row.confirmed } : {}),
      ...(active
        ? { proposalId: row.proposal_id!, expiresAt: new Date(row.expires_at!).toISOString() }
        : {}),
    };
  });
}

async function appendMessage(
  dreamId: string,
  userId: string,
  role: ChatMessage["role"],
  text: string,
  plan?: PlanDraft,
  proposalId?: string,
) {
  await pool.query(
    `INSERT INTO dream_chat_messages (dream_id, user_id, role, text, plan, proposal_id)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      dreamId,
      userId,
      role,
      text,
      plan ? JSON.stringify(plan.habits ? plan : plan.stages) : null,
      proposalId ?? null,
    ],
  );
}

async function withChatRequest<T>(dreamId: string, userId: string, operation: () => Promise<T>) {
  const key = `${userId}:${dreamId}`;
  if (pendingRequests.has(key)) {
    throw new AppError("Дождитесь окончания предыдущего запроса", 409, "CHAT_BUSY");
  }
  pendingRequests.add(key);
  try {
    return await operation();
  } finally {
    pendingRequests.delete(key);
  }
}

export const dreamChatService = {
  async history(dreamId: string, userId: string) {
    await getDream(dreamId, userId);
    return loadMessages(dreamId, userId);
  },

  async importHistory(dreamId: string, userId: string, messages: unknown[]) {
    const legacyMessages = messages.map(parseLegacyMessage);
    return withChatRequest(dreamId, userId, async () => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const dream = await client.query(
          "SELECT id FROM dreams WHERE id = $1 AND user_id = $2 FOR UPDATE",
          [dreamId, userId],
        );
        if (!dream.rowCount) throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
        const existing = await client.query(
          "SELECT 1 FROM dream_chat_messages WHERE dream_id = $1 AND user_id = $2 LIMIT 1",
          [dreamId, userId],
        );
        if (existing.rowCount)
          throw new AppError("История уже существует на сервере", 409, "CHAT_ALREADY_EXISTS");
        for (const message of legacyMessages) {
          let proposalId: string | null = null;
          if (message.proposal_id) {
            const proposal = await client.query<{ draft: unknown }>(
              "SELECT draft FROM plan_ai_proposals WHERE id = $1 AND dream_id = $2 AND user_id = $3 AND consumed_at IS NULL AND expires_at > CURRENT_TIMESTAMP",
              [message.proposal_id, dreamId, userId],
            );
            if (
              proposal.rows[0] &&
              JSON.stringify(parsePlanDraft(proposal.rows[0].draft, true)) ===
                JSON.stringify({ stages: message.plan })
            ) {
              proposalId = message.proposal_id;
            }
          }
          await client.query(
            `INSERT INTO dream_chat_messages (dream_id, user_id, role, text, plan, proposal_id, confirmed)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`,
            [
              dreamId,
              userId,
              message.role,
              message.text,
              message.plan ? JSON.stringify(message.plan) : null,
              proposalId,
              message.confirmed,
            ],
          );
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
      return loadMessages(dreamId, userId);
    });
  },

  async send(dreamId: string, userId: string, instruction: string) {
    return withChatRequest(dreamId, userId, async () => {
      const dream = await getDream(dreamId, userId);
      const history = await loadMessages(dreamId, userId);
      await planAiService.assertAiAccess(userId, dreamId);
      await appendMessage(dreamId, userId, "user", instruction);

      let reply: Awaited<ReturnType<typeof runDreamAgent>>;
      try {
        reply = await runDreamAgent({ dream, userId, history, instruction });
        if (!reply.proposal) await planAiService.claimChatAccess(userId, dreamId);
      } catch (error) {
        const failure =
          error instanceof AppError
            ? error
            : new AppError(
                "Не удалось получить ответ. Попробуйте ещё раз.",
                500,
                "CHAT_RESPONSE_FAILED",
              );
        await appendMessage(dreamId, userId, "assistant", failure.message);
        throw failure;
      }
      await appendMessage(
        dreamId,
        userId,
        "assistant",
        reply.text,
        reply.proposal?.plan,
        reply.proposal?.proposalId,
      );
      return loadMessages(dreamId, userId);
    });
  },

  async confirm(dreamId: string, userId: string, proposalId: string, messageId: string) {
    return withChatRequest(dreamId, userId, async () => {
      await getDream(dreamId, userId);
      const history = await loadMessages(dreamId, userId);
      const message = history.find(
        (item) => item.proposalId === proposalId && item.id === messageId,
      );
      if (!message?.plan)
        throw new AppError(
          "Предложение устарело. Запросите новый план.",
          409,
          "CHAT_PROPOSAL_INACTIVE",
        );
      await planAiService.confirmRevision(
        dreamId,
        userId,
        proposalId,
        async (client) => {
          await client.query(
            `UPDATE dream_chat_messages SET confirmed = TRUE
           WHERE id = $1 AND dream_id = $2 AND user_id = $3`,
            [message.id, dreamId, userId],
          );
          await client.query(
            `INSERT INTO dream_chat_messages (dream_id, user_id, role, text)
           VALUES ($1, $2, 'assistant', $3)`,
            [
              dreamId,
              userId,
              !message.plan?.length
                ? "Готово! Привычки доступны в разделе «Привычки»."
                : message.habits?.length
                  ? "План сохранён во вкладке «План». Ежедневные привычки доступны в разделе «Привычки»."
                  : "План одобрен и сохранён. Он уже доступен во вкладке «План». Если захотите что-то поменять, напишите мне.",
            ],
          );
        },
        { stages: message.plan, habits: message.habits },
      );
      return loadMessages(dreamId, userId);
    });
  },
};
