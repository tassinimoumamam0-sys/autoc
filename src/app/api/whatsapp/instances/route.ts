import { NextResponse, type NextRequest } from 'next/server';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import { getTenantByUserId, setTenantEvolutionInstance, toPublicTenant } from '@/lib/tenants';
import {
  createEvolutionInstance,
  EvolutionApiError,
  getEvolutionWebhookUrl,
  setEvolutionWebhook,
} from '@/lib/evolution';
import { AppConfigurationError } from '@/lib/errors';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  number: z.string().trim().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401, { code: 401 });

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404, { code: 404 });

    if (tenant.evolution_instance_name) {
      return jsonError('Une instance WhatsApp existe déjà pour ce tenant.', 409, { code: 409 });
    }

    const body = await readJsonBody(request);
    const parsed = createSchema.safeParse(body ?? {});
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400, { code: 400 });

    // Un seul nom d'instance par tenant, toujours dérivé de son ID.
    const instanceName = `tenant-${tenant.id}`;
    const token = crypto.randomUUID().replace(/-/g, '');
    const number = parsed.data.number ? parsed.data.number.replace(/\D/g, '') : undefined;
    const webhookUrl = getEvolutionWebhookUrl();

    const created = await createEvolutionInstance({
      instanceName,
      token,
      number: number || undefined,
      webhookUrl,
    });

    // Configure le webhook immédiatement après la création de l'instance.
    let webhookConfigured = true;
    let webhookWarning: string | null = null;
    try {
      await setEvolutionWebhook(instanceName, webhookUrl);
    } catch (webhookFailure) {
      webhookConfigured = false;
      webhookWarning =
        webhookFailure instanceof Error ? webhookFailure.message : 'Webhook non configuré.';
      console.error('[whatsapp/instances] Échec configuration webhook:', webhookWarning);
    }

    const instanceToken =
      typeof created.hash === 'string'
        ? created.hash
        : typeof (created.hash as Record<string, unknown> | undefined)?.apikey === 'string'
          ? String((created.hash as Record<string, unknown>).apikey)
          : token;

    const updated = await setTenantEvolutionInstance(tenant.id, instanceName, instanceToken, number || null);

    return NextResponse.json({
      instanceName,
      token: instanceToken,
      number: number || null,
      tenant: toPublicTenant(updated),
      webhookConfigured,
      webhookWarning,
      raw: created,
    });
  } catch (error) {
    if (error instanceof EvolutionApiError) {
      // Log complet : statut HTTP réel, message et corps exact renvoyés par Evolution API.
      console.error('[whatsapp/instances] Evolution API a répondu:', {
        status: error.status,
        message: error.message,
        body: error.body ?? error.rawBody,
        rawBody: error.rawBody,
      });
      return jsonError(error.message, error.status, {
        code: error.status,
        evolutionStatus: error.status,
        evolutionBody: error.body ?? error.rawBody ?? null,
      });
    }
    console.error(
      '[whatsapp/instances] Erreur:',
      error instanceof Error ? (error.stack ?? error.message) : error,
    );
    if (error instanceof AppConfigurationError) {
      return jsonError(error.message, 500, { code: 500 });
    }
    return jsonError(
      error instanceof Error ? error.message : "Impossible de créer l'instance.",
      500,
      { code: 500 },
    );
  }
}
