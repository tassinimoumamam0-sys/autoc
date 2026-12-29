import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import {
  getTenantByUserId,
  toPublicTenant,
  updateWhatsAppStatus,
} from '@/lib/tenants';
import { logoutEvolutionInstance } from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    if (tenant.evolution_instance_name) {
      await logoutEvolutionInstance(tenant.evolution_instance_name);
    }

    const updated = await updateWhatsAppStatus(tenant.id, 'disconnected', null);
    return NextResponse.json({
      tenant: toPublicTenant(updated),
      message: 'WhatsApp déconnecté. Votre agent ne répondra plus aux messages.',
    });
  } catch (error) {
    console.error('[whatsapp/logout] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de déconnecter WhatsApp.', 500);
  }
}
