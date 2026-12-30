import { NextResponse, type NextRequest } from 'next/server';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import {
  getTenantByUserId,
  setTenantEvolutionInstance,
  toPublicTenant,
  updateWhatsAppStatus,
} from '@/lib/tenants';
import { z } from 'zod';
import {
  connectEvolutionInstance,
  createEvolutionInstance,
  EvolutionApiError,
  getEvolutionWebhookUrl,
  isAlreadyExistsError,
  setEvolutionWebhook,
} from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const connectSchema = z.object({
  phone_number: z.string().trim().optional(),
});

function extractQrCode(payload: Record<string, unknown>): string | null {
  if (typeof payload.base64 === 'string' && payload.base64.trim()) return payload.base64.trim();
  if (typeof payload.qrcode === 'string' && payload.qrcode.trim()) return payload.qrcode.trim();
  if (payload.qrcode && typeof payload.qrcode === 'object') {
    const nested = (payload.qrcode as Record<string, unknown>).base64;
    if (typeof nested === 'string' && nested.trim()) return nested.trim();
  }
  return null;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const body = await readJsonBody(request);
    const parsed = connectSchema.safeParse(body ?? {});
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

    const phoneNumber = (parsed.data.phone_number ?? '').replace(/\D/g, '');
    const instanceName = tenant.evolution_instance_name || `tenant-${tenant.id}`;

    if (!tenant.evolution_instance_name) {
      await setTenantEvolutionInstance(tenant.id, instanceName);
    }

    await updateWhatsAppStatus(tenant.id, 'connecting', phoneNumber || tenant.whatsapp_number);

    const webhookUrl = getEvolutionWebhookUrl();

    let instanceCreated = false;
    try {
      await createEvolutionInstance({ instanceName, webhookUrl });
      instanceCreated = true;
    } catch (error) {
      if (!isAlreadyExistsError(error)) throw error;
    }

    // Configure le webhook uniquement sur une instance qui vient d'être créée.
    if (instanceCreated) {
      try {
        await setEvolutionWebhook(instanceName, webhookUrl);
      } catch (webhookFailure) {
        console.error(
          '[whatsapp/connect] Échec configuration webhook:',
          webhookFailure instanceof Error ? webhookFailure.message : webhookFailure,
        );
      }
    }

    const connectResult = await connectEvolutionInstance(
      instanceName,
      phoneNumber || undefined,
    );

    const updatedTenant = await updateWhatsAppStatus(
      tenant.id,
      'connecting',
      phoneNumber || tenant.whatsapp_number,
    );

    if (phoneNumber) {
      const pairingCode =
        typeof connectResult.pairingCode === 'string' ? connectResult.pairingCode : null;
      if (!pairingCode) {
        return jsonError("Impossible d'obtenir le code de jumelage. Réessayez.", 502);
      }
      return NextResponse.json({
        pairingCode,
        status: 'connecting',
        tenant: toPublicTenant(updatedTenant),
      });
    }

    const qrcode = extractQrCode(connectResult);
    if (!qrcode) {
      return jsonError("Impossible d'obtenir le QR Code. Réessayez.", 502);
    }

    return NextResponse.json({
      qrcode,
      status: 'connecting',
      tenant: toPublicTenant(updatedTenant),
    });
  } catch (error) {
    console.error('[whatsapp/connect] Erreur inattendue:', error instanceof Error ? error.message : error);
    if (error instanceof EvolutionApiError) {
      return jsonError(error.message, error.status, { code: error.status });
    }
    return jsonError(
      error instanceof Error ? error.message : "Impossible de connecter WhatsApp.",
      500,
    );
  }
}
