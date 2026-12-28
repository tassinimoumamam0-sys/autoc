import { NextResponse, type NextRequest } from 'next/server';
import { encryptSecret } from '@/lib/crypto';
import { AppConfigurationError, PhoneNumberAlreadyConnectedError } from '@/lib/errors';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import {
  MetaApiError,
  exchangeCodeForToken,
  resolvePhoneNumberIdFromWaba,
  subscribeAppToWaba,
} from '@/lib/meta-graph';
import {
  getTenantByPhoneNumberId,
  getTenantByUserId,
  saveWhatsAppConnection,
  toPublicTenant,
} from '@/lib/tenants';
import { exchangeTokenSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Reçoit { code, phone_number_id, waba_id } du SDK Embedded Signup,
 * échange le code contre un jeton Meta puis l'enregistre chiffré pour le tenant connecté.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const body = await readJsonBody(request);
    if (body === null) return jsonError('Corps de requête JSON invalide.', 400);

    const parsed = exchangeTokenSchema.safeParse(body);
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

    let phoneNumberId = parsed.data.phone_number_id;
    const wabaId = parsed.data.waba_id ?? null;

    // Vérification précoce de l'unicité quand le numéro est déjà connu.
    if (phoneNumberId) {
      const existing = await getTenantByPhoneNumberId(phoneNumberId);
      if (existing && existing.id !== tenant.id) {
        return jsonError('Ce numéro WhatsApp est déjà connecté à un autre compte AutoCM.', 409);
      }
    }

    let accessToken: string;
    try {
      accessToken = await exchangeCodeForToken(parsed.data.code);
    } catch (error) {
      if (error instanceof AppConfigurationError) return jsonError(error.message, 500);
      if (error instanceof MetaApiError) return jsonError(error.message, error.status);
      console.error('[meta/exchange-token] Échange de code impossible:', error instanceof Error ? error.message : error);
      return jsonError('Échange de code Meta impossible pour le moment.', 502);
    }

    // Cas FINISH_ONLY_WABA : Embedded Signup n'a pas renvoyé de numéro, on tente de le retrouver.
    if (!phoneNumberId) {
      if (!wabaId) {
        return jsonError('Informations WhatsApp incomplètes : phone_number_id et waba_id sont requis.', 400);
      }
      const resolved = await resolvePhoneNumberIdFromWaba(wabaId, accessToken);
      if (!resolved) {
        return jsonError(
          'Aucun numéro WhatsApp n’a été finalisé dans Meta. Relancez la connexion et allez jusqu’à l’association de votre numéro.',
          400,
        );
      }
      phoneNumberId = resolved;
    }

    const updated = await saveWhatsAppConnection(tenant.id, {
      phoneNumberId,
      wabaId,
      encryptedAccessToken: encryptSecret(accessToken),
    });

    // Abonne l'application au WABA pour recevoir les webhooks (best-effort).
    if (wabaId) {
      await subscribeAppToWaba(wabaId, accessToken);
    }

    return NextResponse.json({
      tenant: toPublicTenant(updated),
      message: 'WhatsApp connecté avec succès. Votre agent répond désormais automatiquement.',
    });
  } catch (error) {
    if (error instanceof PhoneNumberAlreadyConnectedError) {
      return jsonError(error.message, 409);
    }
    if (error instanceof AppConfigurationError) {
      return jsonError(error.message, 500);
    }
    console.error('[meta/exchange-token] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de finaliser la connexion WhatsApp.', 500);
  }
}
