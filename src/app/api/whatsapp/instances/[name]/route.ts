import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { clearEvolutionInstance, getTenantByUserId, toPublicTenant } from '@/lib/tenants';
import { deleteEvolutionInstance, logoutEvolutionInstance } from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function DELETE(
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
      await logoutEvolutionInstance(instanceName);
    } catch {
      // best-effort
    }
    try {
      await deleteEvolutionInstance(instanceName);
    } catch (error) {
      console.error('[whatsapp/instances/delete] Erreur Evolution:', error instanceof Error ? error.message : error);
    }

    const updated = await clearEvolutionInstance(tenant.id);
    return NextResponse.json({ tenant: toPublicTenant(updated), message: 'Instance supprimée.' });
  } catch (error) {
    console.error('[whatsapp/instances/delete] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError(error instanceof Error ? error.message : "Impossible de supprimer l'instance.", 500);
  }
}
