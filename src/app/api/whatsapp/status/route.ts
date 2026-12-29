import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import {
  getTenantByUserId,
  toPublicTenant,
  updateWhatsAppStatus,
} from '@/lib/tenants';
import { getEvolutionConnectionState } from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    if (!tenant.evolution_instance_name) {
      return NextResponse.json({
        status: 'disconnected',
        tenant: toPublicTenant(tenant),
      });
    }

    try {
      const payload = await getEvolutionConnectionState(tenant.evolution_instance_name);
      const instance = payload.instance as Record<string, unknown> | undefined;
      const rawState = String(instance?.state ?? payload.state ?? 'close').toLowerCase();

      const status =
        rawState === 'open'
          ? 'connected'
          : rawState === 'connecting'
            ? 'connecting'
            : 'disconnected';

      const updated = await updateWhatsAppStatus(tenant.id, status);
      return NextResponse.json({
        status,
        tenant: toPublicTenant(updated),
      });
    } catch (error) {
      console.error('[whatsapp/status] Erreur Evolution:', error instanceof Error ? error.message : error);
      return NextResponse.json({
        status: tenant.whatsapp_status,
        tenant: toPublicTenant(tenant),
      });
    }
  } catch (error) {
    console.error('[whatsapp/status] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de vérifier le statut WhatsApp.', 500);
  }
}
