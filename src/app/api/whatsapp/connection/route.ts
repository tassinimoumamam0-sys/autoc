import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { clearWhatsAppConnection, getTenantByUserId, toPublicTenant } from '@/lib/tenants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Déconnecte le numéro WhatsApp du tenant (efface identifiants et jeton chiffré). */
export async function DELETE(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const updated = await clearWhatsAppConnection(tenant.id);
    return NextResponse.json({
      tenant: toPublicTenant(updated),
      message: 'WhatsApp déconnecté. Votre agent ne répondra plus aux messages.',
    });
  } catch (error) {
    console.error('[whatsapp/connection] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de déconnecter WhatsApp.', 500);
  }
}
