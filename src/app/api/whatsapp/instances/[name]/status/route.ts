import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { getTenantByUserId, toPublicTenant, updateWhatsAppStatus } from '@/lib/tenants';
import { getEvolutionConnectionState } from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ name: string }> },
) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const { name } = await context.params;
    const instanceName = decodeURIComponent(name);

    if (tenant.evolution_instance_name !== instanceName) {
      return jsonError('Instance inconnue pour ce tenant.', 403);
    }

    try {
      const payload = await getEvolutionConnectionState(instanceName);
      const instance = payload.instance as Record<string, unknown> | undefined;
      const rawState = String(instance?.state ?? payload.state ?? 'close').toLowerCase();

      const status =
        rawState === 'open'
          ? 'connected'
          : rawState === 'connecting'
            ? 'connecting'
            : 'disconnected';

      const updated = await updateWhatsAppStatus(tenant.id, status, tenant.whatsapp_number);
      return NextResponse.json({
        instanceName,
        state: rawState,
        status,
        token: tenant.evolution_instance_token,
        tenant: toPublicTenant(updated),
      });
    } catch (error) {
      console.error('[whatsapp/instances/status] Erreur Evolution:', error instanceof Error ? error.message : error);
      return NextResponse.json({
        instanceName,
        state: tenant.whatsapp_status === 'connected' ? 'open' : 'close',
        status: tenant.whatsapp_status,
        token: tenant.evolution_instance_token,
        tenant: toPublicTenant(tenant),
      });
    }
  } catch (error) {
    console.error('[whatsapp/instances/status] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de vérifier le statut.', 500);
  }
}
