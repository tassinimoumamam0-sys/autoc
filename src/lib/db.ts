import { createClient, type Client } from '@libsql/client';

const globalForDb = globalThis as unknown as {
  __autocmDb?: Client;
  __autocmSchema?: Promise<void>;
};

/** Client libSQL unique (fichier SQLite local en dev, Turso en production). */
export function getDb(): Client {
  if (!globalForDb.__autocmDb) {
    const url = process.env.DATABASE_URL?.trim() || 'file:local.db';
    const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;
    globalForDb.__autocmDb = createClient({ url, authToken });
  }
  return globalForDb.__autocmDb;
}

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS tenants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    business_name TEXT NOT NULL,
    whatsapp_phone_number_id TEXT UNIQUE,
    whatsapp_waba_id TEXT,
    whatsapp_access_token TEXT,
    evolution_instance_name TEXT,
    evolution_instance_token TEXT,
    whatsapp_status TEXT NOT NULL DEFAULT 'disconnected',
    whatsapp_number TEXT,
    system_prompt TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    customer_phone TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user', 'model')),
    content TEXT NOT NULL,
    lead_status TEXT NOT NULL DEFAULT 'nouveau',
    lead_note TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tenants_phone_number_id ON tenants(whatsapp_phone_number_id)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_tenant_customer ON messages(tenant_id, customer_phone, id)`,
  `CREATE INDEX IF NOT EXISTS idx_messages_tenant_created ON messages(tenant_id, created_at)`,
];

/** Ajoute les colonnes Evolution API aux tables existantes (migration idempotente). */
async function migrateTenantsTable(): Promise<void> {
  const db = getDb();
  const info = await db.execute('PRAGMA table_info(tenants)');
  const columns = new Set(info.rows.map((row) => String(row.name)));

  if (!columns.has('evolution_instance_name')) {
    await db.execute('ALTER TABLE tenants ADD COLUMN evolution_instance_name TEXT');
  }
  if (!columns.has('whatsapp_status')) {
    await db.execute("ALTER TABLE tenants ADD COLUMN whatsapp_status TEXT NOT NULL DEFAULT 'disconnected'");
  }
  if (!columns.has('whatsapp_number')) {
    await db.execute('ALTER TABLE tenants ADD COLUMN whatsapp_number TEXT');
  }
  if (!columns.has('evolution_instance_token')) {
    await db.execute('ALTER TABLE tenants ADD COLUMN evolution_instance_token TEXT');
  }

  await db.execute(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_evolution_instance_name ON tenants(evolution_instance_name)',
  );
}

/** Ajoute les colonnes de classement des conversations (migration idempotente, sans perte). */
async function migrateMessagesTable(): Promise<void> {
  const db = getDb();
  const info = await db.execute('PRAGMA table_info(messages)');
  const columns = new Set(info.rows.map((row) => String(row.name)));

  if (!columns.has('lead_status')) {
    await db.execute("ALTER TABLE messages ADD COLUMN lead_status TEXT NOT NULL DEFAULT 'nouveau'");
  }
  if (!columns.has('lead_note')) {
    await db.execute('ALTER TABLE messages ADD COLUMN lead_note TEXT');
  }
}

/**
 * Initialise le schéma à la première utilisation (idempotent).
 * La promesse est mémorisée pour éviter de rejouer le DDL à chaque requête.
 */
export function ensureSchema(): Promise<void> {
  if (!globalForDb.__autocmSchema) {
    globalForDb.__autocmSchema = (async () => {
      const db = getDb();
      try {
        await db.execute('PRAGMA foreign_keys = ON');
      } catch {
        // Certains backends distants ignorent ce pragma : les contraintes restent gérées par le schéma.
      }
      for (const statement of SCHEMA_STATEMENTS) {
        await db.execute(statement);
      }
      await migrateTenantsTable();
      await migrateMessagesTable();
    })().catch((error: unknown) => {
      globalForDb.__autocmSchema = undefined;
      throw error;
    });
  }
  return globalForDb.__autocmSchema;
}
