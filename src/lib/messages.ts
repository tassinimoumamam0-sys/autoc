import { ensureSchema, getDb } from './db';
import { isLeadStatus, type ConversationSummary, type HistoryMessage, type LeadStatus, type MessageRole, type TenantStats } from './types';

function mapMessageRow(row: Record<string, unknown>): HistoryMessage {
  return {
    id: Number(row.id),
    role: row.role === 'model' ? 'model' : 'user',
    content: String(row.content),
    created_at: String(row.created_at),
  };
}

/** Récupère les N derniers messages d'une conversation, du plus ancien au plus récent. */
export async function getRecentMessages(
  tenantId: number,
  customerPhone: string,
  limit = 10,
): Promise<HistoryMessage[]> {
  await ensureSchema();
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 50);
  const result = await getDb().execute({
    sql: `SELECT id, role, content, created_at
          FROM messages
          WHERE tenant_id = ? AND customer_phone = ?
          ORDER BY id DESC
          LIMIT ?`,
    args: [tenantId, customerPhone, safeLimit],
  });

  return result.rows
    .map((row) => mapMessageRow(row as unknown as Record<string, unknown>))
    .reverse();
}

/** Enregistre uniquement le message entrant du client. */
export async function saveUserMessage(
  tenantId: number,
  customerPhone: string,
  content: string,
): Promise<void> {
  await ensureSchema();
  await getDb().execute({
    sql: `INSERT INTO messages (tenant_id, customer_phone, role, content, created_at)
          VALUES (?, ?, 'user', ?, ?)`,
    args: [tenantId, customerPhone, content, new Date().toISOString()],
  });
}

/** Enregistre uniquement la réponse du modèle. */
export async function saveModelMessage(
  tenantId: number,
  customerPhone: string,
  content: string,
): Promise<void> {
  await ensureSchema();
  await getDb().execute({
    sql: `INSERT INTO messages (tenant_id, customer_phone, role, content, created_at)
          VALUES (?, ?, 'model', ?, ?)`,
    args: [tenantId, customerPhone, content, new Date().toISOString()],
  });
}

/** Enregistre le message du client puis la réponse de l'IA dans une même transaction. */
export async function saveExchange(input: {
  tenantId: number;
  customerPhone: string;
  userMessage: string;
  modelMessage: string;
}): Promise<void> {
  await ensureSchema();
  const userCreatedAt = new Date().toISOString();
  const modelCreatedAt = new Date().toISOString();

  await getDb().batch(
    [
      {
        sql: `INSERT INTO messages (tenant_id, customer_phone, role, content, created_at)
              VALUES (?, ?, 'user', ?, ?)`,
        args: [input.tenantId, input.customerPhone, input.userMessage, userCreatedAt],
      },
      {
        sql: `INSERT INTO messages (tenant_id, customer_phone, role, content, created_at)
              VALUES (?, ?, 'model', ?, ?)`,
        args: [input.tenantId, input.customerPhone, input.modelMessage, modelCreatedAt],
      },
    ],
    'write',
  );
}

/** Liste les conversations (dernier message par numéro client), les plus récentes d'abord. */
export async function listConversations(tenantId: number, limit = 50): Promise<ConversationSummary[]> {
  await ensureSchema();
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 200);
  const result = await getDb().execute({
    sql: `SELECT customer_phone, content AS last_message, role AS last_role, created_at AS last_at, total AS message_count,
                 lead_status, lead_note
          FROM (
            SELECT id, customer_phone, content, role, created_at, lead_status, lead_note,
                   COUNT(*) OVER (PARTITION BY customer_phone) AS total,
                   ROW_NUMBER() OVER (PARTITION BY customer_phone ORDER BY id DESC) AS rn
            FROM messages
            WHERE tenant_id = ?
          )
          WHERE rn = 1
          ORDER BY id DESC
          LIMIT ?`,
    args: [tenantId, safeLimit],
  });

  return result.rows.map((row) => ({
    customer_phone: String(row.customer_phone),
    last_message: String(row.last_message),
    last_role: (row.last_role === 'model' ? 'model' : 'user') as MessageRole,
    last_at: String(row.last_at),
    message_count: Number(row.message_count),
    lead_status: isLeadStatus(row.lead_status) ? row.lead_status : 'nouveau',
    lead_note: typeof row.lead_note === 'string' && row.lead_note.trim() ? row.lead_note : null,
  }));
}

/** Met à jour le statut et la note de classement d'une conversation. */
export async function updateConversationLead(
  tenantId: number,
  customerPhone: string,
  status: LeadStatus,
  note: string | null,
): Promise<number> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `UPDATE messages
          SET lead_status = ?, lead_note = COALESCE(?, lead_note)
          WHERE tenant_id = ? AND customer_phone = ?`,
    args: [status, note, tenantId, customerPhone],
  });
  return Number(result.rowsAffected ?? 0);
}

/** Messages d'une conversation, triés chronologiquement (200 derniers maximum). */
export async function getConversationMessages(
  tenantId: number,
  customerPhone: string,
  limit = 200,
): Promise<HistoryMessage[]> {
  await ensureSchema();
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 500);
  const result = await getDb().execute({
    sql: `SELECT id, role, content, created_at
          FROM (
            SELECT id, role, content, created_at
            FROM messages
            WHERE tenant_id = ? AND customer_phone = ?
            ORDER BY id DESC
            LIMIT ?
          )
          ORDER BY id ASC`,
    args: [tenantId, customerPhone, safeLimit],
  });

  return result.rows.map((row) => mapMessageRow(row as unknown as Record<string, unknown>));
}

export async function getTenantMessageStats(tenantId: number): Promise<TenantStats> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT COUNT(*) AS messages, COUNT(DISTINCT customer_phone) AS conversations
          FROM messages WHERE tenant_id = ?`,
    args: [tenantId],
  });
  const row = result.rows[0];
  return {
    messages: Number(row?.messages ?? 0),
    conversations: Number(row?.conversations ?? 0),
  };
}
