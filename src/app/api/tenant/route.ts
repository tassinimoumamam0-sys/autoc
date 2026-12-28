import { NextResponse, type NextRequest } from 'next/server';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import { getTenantByUserId, toPublicTenant, updateTenantProfile } from '@/lib/tenants';
import { tenantUpdateSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    return NextResponse.json({ tenant: toPublicTenant(tenant) });
  } catch (error) {
    console.error('[tenant/GET] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de charger les réglages.', 500);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const body = await readJsonBody(request);
    if (body === null) return jsonError('Corps de requête JSON invalide.', 400);

    const parsed = tenantUpdateSchema.safeParse(body);
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

    const updated = await updateTenantProfile(tenant.id, parsed.data);
    return NextResponse.json({ tenant: toPublicTenant(updated) });
  } catch (error) {
    console.error('[tenant/PATCH] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible d’enregistrer les modifications.', 500);
  }
}
