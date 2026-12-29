import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { getTenantByUserId, toPublicTenant } from '@/lib/tenants';
import { restartEvolutionInstance } from '@/lib/evolution';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(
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

    const result = await restartEvolutionInstance(instanceName);
    return NextResponse.json({ instanceName, result, tenant: toPublicTenant(tenant) });
  } catch (error) {
    console.error('[whatsapp/instances/restart] Erreur:', error instanceof Error ? error.message : error);
    return jsonError(error instanceof Error ? error.message : "Impossible de redémarrer l'instance.", 500);
  }
}
