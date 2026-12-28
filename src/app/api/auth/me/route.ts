import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { getTenantByUserId, toPublicTenant } from '@/lib/tenants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    return NextResponse.json({
      user: { id: user.id, email: user.email, created_at: user.created_at },
      tenant: toPublicTenant(tenant),
    });
  } catch (error) {
    console.error('[auth/me] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de charger le profil.', 500);
  }
}
