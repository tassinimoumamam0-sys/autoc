import type { Row } from '@libsql/client';
import { ensureSchema, getDb } from './db';
import { PhoneNumberAlreadyConnectedError } from './errors';
import type { PublicTenant, Tenant } from './types';

function isUniqueConstraintError(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string } | null;
  return (
    candidate?.code?.startsWith('SQLITE_CONSTRAINT') === true ||
    /UNIQUE constraint failed/i.test(candidate?.message ?? '')
  );
}

function mapTenantRow(row: Row): Tenant {
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    business_name: String(row.business_name),
    whatsapp_phone_number_id: row.whatsapp_phone_number_id == null ? null : String(row.whatsapp_phone_number_id),
    whatsapp_waba_id: row.whatsapp_waba_id == null ? null : String(row.whatsapp_waba_id),
    whatsapp_access_token: row.whatsapp_access_token == null ? null : String(row.whatsapp_access_token),
    evolution_instance_name: row.evolution_instance_name == null ? null : String(row.evolution_instance_name),
    evolution_instance_token: row.evolution_instance_token == null ? null : String(row.evolution_instance_token),
    whatsapp_status:
      row.whatsapp_status === 'connecting' || row.whatsapp_status === 'connected'
        ? row.whatsapp_status
        : 'disconnected',
    whatsapp_number: row.whatsapp_number == null ? null : String(row.whatsapp_number),
    system_prompt: String(row.system_prompt),
    is_active: Number(row.is_active) === 1,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

const TENANT_COLUMNS = `id, user_id, business_name, whatsapp_phone_number_id, whatsapp_waba_id,
  whatsapp_access_token, evolution_instance_name, evolution_instance_token, whatsapp_status, whatsapp_number,
  system_prompt, is_active, created_at, updated_at`;

export async function getTenantById(tenantId: number): Promise<Tenant | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${TENANT_COLUMNS} FROM tenants WHERE id = ? LIMIT 1`,
    args: [tenantId],
  });
  const row = result.rows[0];
  return row ? mapTenantRow(row) : null;
}

export async function getTenantByUserId(userId: number): Promise<Tenant | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${TENANT_COLUMNS} FROM tenants WHERE user_id = ? LIMIT 1`,
    args: [userId],
  });
  const row = result.rows[0];
  return row ? mapTenantRow(row) : null;
}

/** Tenant actif et connecté correspondant à un phone_number_id (utilisé par le webhook). */
export async function getActiveTenantByPhoneNumberId(phoneNumberId: string): Promise<Tenant | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${TENANT_COLUMNS} FROM tenants
          WHERE whatsapp_phone_number_id = ?
            AND is_active = 1
            AND whatsapp_access_token IS NOT NULL
          LIMIT 1`,
    args: [phoneNumberId],
  });
  const row = result.rows[0];
  return row ? mapTenantRow(row) : null;
}

/** N'importe quel tenant propriétaire de ce phone_number_id (contrôle d'unicité). */
export async function getTenantByPhoneNumberId(phoneNumberId: string): Promise<Tenant | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${TENANT_COLUMNS} FROM tenants WHERE whatsapp_phone_number_id = ? LIMIT 1`,
    args: [phoneNumberId],
  });
  const row = result.rows[0];
  return row ? mapTenantRow(row) : null;
}

export async function getActiveTenantByEvolutionInstance(instanceName: string): Promise<Tenant | null> {
  await ensureSchema();
  const result = await getDb().execute({
    sql: `SELECT ${TENANT_COLUMNS} FROM tenants
          WHERE evolution_instance_name = ?
            AND is_active = 1
          LIMIT 1`,
    args: [instanceName],
  });
  const row = result.rows[0];
  return row ? mapTenantRow(row) : null;
}

export async function setTenantEvolutionInstance(
  tenantId: number,
  instanceName: string,
  token?: string | null,
  number?: string | null,
): Promise<Tenant> {
  await ensureSchema();
  const fields = ['evolution_instance_name = ?', 'updated_at = ?'];
  const args: Array<string | number | null> = [instanceName, new Date().toISOString()];
  if (token !== undefined) {
    fields.splice(1, 0, 'evolution_instance_token = ?');
    args.splice(1, 0, token);
  }
  if (number !== undefined) {
    fields.splice(fields.length - 1, 0, 'whatsapp_number = ?');
    args.splice(args.length - 1, 0, number);
  }
  args.push(tenantId);
  await getDb().execute({
    sql: `UPDATE tenants SET ${fields.join(', ')} WHERE id = ?`,
    args,
  });
  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après mise à jour de l\'instance.');
  return tenant;
}

export async function clearEvolutionInstance(tenantId: number): Promise<Tenant> {
  await ensureSchema();
  await getDb().execute({
    sql: `UPDATE tenants
          SET evolution_instance_name = NULL, evolution_instance_token = NULL,
              whatsapp_status = 'disconnected', whatsapp_number = NULL, updated_at = ?
          WHERE id = ?`,
    args: [new Date().toISOString(), tenantId],
  });
  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après suppression de l\'instance.');
  return tenant;
}

export async function updateWhatsAppStatus(
  tenantId: number,
  status: 'disconnected' | 'connecting' | 'connected',
  number?: string | null,
): Promise<Tenant> {
  await ensureSchema();
  if (number !== undefined) {
    await getDb().execute({
      sql: `UPDATE tenants SET whatsapp_status = ?, whatsapp_number = ?, updated_at = ? WHERE id = ?`,
      args: [status, number, new Date().toISOString(), tenantId],
    });
  } else {
    await getDb().execute({
      sql: `UPDATE tenants SET whatsapp_status = ?, updated_at = ? WHERE id = ?`,
      args: [status, new Date().toISOString(), tenantId],
    });
  }

  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après mise à jour du statut WhatsApp.');
  return tenant;
}

export async function updateTenantProfile(
  tenantId: number,
  patch: { business_name?: string; system_prompt?: string; is_active?: boolean },
): Promise<Tenant> {
  await ensureSchema();
  const fields: string[] = [];
  const args: Array<string | number> = [];

  if (patch.business_name !== undefined) {
    fields.push('business_name = ?');
    args.push(patch.business_name.trim());
  }
  if (patch.system_prompt !== undefined) {
    fields.push('system_prompt = ?');
    args.push(patch.system_prompt.trim());
  }
  if (patch.is_active !== undefined) {
    fields.push('is_active = ?');
    args.push(patch.is_active ? 1 : 0);
  }

  if (fields.length > 0) {
    fields.push('updated_at = ?');
    args.push(new Date().toISOString(), tenantId);
    await getDb().execute({
      sql: `UPDATE tenants SET ${fields.join(', ')} WHERE id = ?`,
      args,
    });
  }

  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après mise à jour.');
  return tenant;
}

/**
 * Enregistre une connexion WhatsApp (Embedded Signup ou mode test).
 * Le jeton fourni doit déjà être chiffré. Garantit l'unicité du phone_number_id.
 */
export async function saveWhatsAppConnection(
  tenantId: number,
  input: { phoneNumberId: string; wabaId: string | null; encryptedAccessToken: string },
): Promise<Tenant> {
  await ensureSchema();

  const existing = await getTenantByPhoneNumberId(input.phoneNumberId);
  if (existing && existing.id !== tenantId) {
    throw new PhoneNumberAlreadyConnectedError();
  }

  try {
    await getDb().execute({
      sql: `UPDATE tenants
            SET whatsapp_phone_number_id = ?, whatsapp_waba_id = ?, whatsapp_access_token = ?, updated_at = ?
            WHERE id = ?`,
      args: [input.phoneNumberId, input.wabaId, input.encryptedAccessToken, new Date().toISOString(), tenantId],
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new PhoneNumberAlreadyConnectedError();
    throw error;
  }

  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après connexion WhatsApp.');
  return tenant;
}

export async function clearWhatsAppConnection(tenantId: number): Promise<Tenant> {
  await ensureSchema();
  await getDb().execute({
    sql: `UPDATE tenants
          SET whatsapp_phone_number_id = NULL, whatsapp_waba_id = NULL, whatsapp_access_token = NULL,
              whatsapp_status = 'disconnected', whatsapp_number = NULL, updated_at = ?
          WHERE id = ?`,
    args: [new Date().toISOString(), tenantId],
  });

  const tenant = await getTenantById(tenantId);
  if (!tenant) throw new Error('Tenant introuvable après déconnexion.');
  return tenant;
}

/** Masque un identifiant en ne laissant visibles que ses 4 derniers caractères. */
export function maskIdentifier(value: string | null | undefined): string | null {
  if (!value) return null;
  const clean = value.trim();
  if (clean.length <= 4) return '••••';
  return `••••••••${clean.slice(-4)}`;
}

/** Convertit un tenant brut en objet sûr pour le frontend (aucun jeton exposé). */
export function toPublicTenant(tenant: Tenant): PublicTenant {
  const hasAccessToken = Boolean(tenant.whatsapp_access_token);
  const connected = tenant.whatsapp_status === 'connected';
  return {
    id: tenant.id,
    business_name: tenant.business_name,
    system_prompt: tenant.system_prompt,
    is_active: tenant.is_active,
    created_at: tenant.created_at,
    updated_at: tenant.updated_at,
    whatsapp: {
      connected,
      status: tenant.whatsapp_status,
      number: tenant.whatsapp_number,
      has_access_token: hasAccessToken,
      phone_number_id: tenant.whatsapp_phone_number_id,
      phone_number_id_masked: maskIdentifier(tenant.whatsapp_phone_number_id),
      waba_id: tenant.whatsapp_waba_id,
      waba_id_masked: maskIdentifier(tenant.whatsapp_waba_id),
      instance_name: tenant.evolution_instance_name,
      instance_token_masked: maskIdentifier(tenant.evolution_instance_token),
    },
  };
}
