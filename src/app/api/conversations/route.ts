import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { getTenantMessageStats, listConversations } from '@/lib/messages';
import { getTenantByUserId } from '@/lib/tenants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liste les conversations du tenant connecté + statistiques à jour. */
export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const rawLimit = Number(request.nextUrl.searchParams.get('limit') ?? '50');
    const limit = Number.isFinite(rawLimit) ? rawLimit : 50;
    const [conversations, stats] = await Promise.all([
      listConversations(tenant.id, limit),
      getTenantMessageStats(tenant.id),
    ]);

    return NextResponse.json({ conversations, stats });
  } catch (error) {
    console.error('[conversations] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de charger les conversations.', 500);
  }
}
