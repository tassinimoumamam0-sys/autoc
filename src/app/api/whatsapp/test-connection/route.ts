import { NextResponse, type NextRequest } from 'next/server';
import { encryptSecret } from '@/lib/crypto';
import { PhoneNumberAlreadyConnectedError } from '@/lib/errors';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import {
  getTenantByPhoneNumberId,
  getTenantByUserId,
  saveWhatsAppConnection,
  toPublicTenant,
} from '@/lib/tenants';
import { testConnectionSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Mode test manuel : enregistre phone_number_id + access_token sans passer par Embedded Signup. */
export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const body = await readJsonBody(request);
    if (body === null) return jsonError('Corps de requête JSON invalide.', 400);

    const parsed = testConnectionSchema.safeParse(body);
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

    const { phone_number_id: phoneNumberId, access_token: accessToken } = parsed.data;

    const existing = await getTenantByPhoneNumberId(phoneNumberId);
    if (existing && existing.id !== tenant.id) {
      return jsonError('Ce numéro WhatsApp est déjà connecté à un autre compte AutoCM.', 409);
    }

    const updated = await saveWhatsAppConnection(tenant.id, {
      phoneNumberId,
      wabaId: null,
      encryptedAccessToken: encryptSecret(accessToken),
    });

    return NextResponse.json({
      tenant: toPublicTenant(updated),
      message: 'Connexion de test enregistrée. Votre agent est prêt à recevoir des messages.',
    });
  } catch (error) {
    if (error instanceof PhoneNumberAlreadyConnectedError) {
      return jsonError(error.message, 409);
    }
    console.error('[whatsapp/test-connection] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible d’enregistrer la connexion de test.', 500);
  }
}
