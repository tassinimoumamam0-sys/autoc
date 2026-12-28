import { ensureSchema, getDb } from './db';
import { buildDefaultPrompt } from './prompts';
import type { User } from './types';

export interface UserWithPassword extends User {
  password_hash: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function findUserByEmail(email: string): Promise<UserWithPassword | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: 'SELECT id, email, password_hash, created_at FROM users WHERE email = ? LIMIT 1',
    args: [normalizeEmail(email)],
  });
  const row = result.rows[0];
  if (!row) return null;

  return {
    id: Number(row.id),
    email: String(row.email),
    password_hash: String(row.password_hash),
    created_at: String(row.created_at),
  };
}

export async function findUserById(userId: number): Promise<User | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: 'SELECT id, email, created_at FROM users WHERE id = ? LIMIT 1',
    args: [userId],
  });
  const row = result.rows[0];
  if (!row) return null;

  return {
    id: Number(row.id),
    email: String(row.email),
    created_at: String(row.created_at),
  };
}

/**
 * Crée l'utilisateur et son tenant (entreprise) dans une transaction.
 * Lève une erreur SQLITE_CONSTRAINT si l'email existe déjà (course entre deux inscriptions).
 */
export async function createUserWithTenant(input: {
  email: string;
  passwordHash: string;
  businessName: string;
}): Promise<{ user: User; tenantId: number }> {
  await ensureSchema();
  const db = getDb();
  const now = new Date().toISOString();
  const email = normalizeEmail(input.email);
  const businessName = input.businessName.trim();
  const systemPrompt = buildDefaultPrompt(businessName);

  const transaction = await db.transaction('write');
  try {
    const userResult = await transaction.execute({
      sql: 'INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)',
      args: [email, input.passwordHash, now],
    });
    const userId = Number(userResult.lastInsertRowid);

    const tenantResult = await transaction.execute({
      sql: `INSERT INTO tenants
              (user_id, business_name, whatsapp_phone_number_id, whatsapp_waba_id, whatsapp_access_token,
               system_prompt, is_active, created_at, updated_at)
            VALUES (?, ?, NULL, NULL, NULL, ?, 1, ?, ?)`,
      args: [userId, businessName, systemPrompt, now, now],
    });
    const tenantId = Number(tenantResult.lastInsertRowid);

    await transaction.commit();

    return {
      user: { id: userId, email, created_at: now },
      tenantId,
    };
  } catch (error) {
    try {
      await transaction.rollback();
    } catch {
      // Transaction déjà fermée par le serveur.
    }
    throw error;
  }
}
