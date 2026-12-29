import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError } from '@/lib/http';
import { getTenantByUserId, toPublicTenant } from '@/lib/tenants';
import { connectEvolutionInstance } from '@/lib/evolution';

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

    const number = request.nextUrl.searchParams.get('number')?.replace(/\D/g, '') || undefined;

    const payload = await connectEvolutionInstance(instanceName, number);

    const instance = payload.instance as Record<string, unknown> | undefined;
    const state = String(instance?.state ?? payload.state ?? '').toLowerCase();

    let qrcode: string | null = null;
    if (typeof payload.base64 === 'string' && payload.base64.trim()) {
      qrcode = payload.base64.trim();
    } else if (typeof payload.qrcode === 'string' && payload.qrcode.trim()) {
      qrcode = payload.qrcode.trim();
    } else if (payload.qrcode && typeof payload.qrcode === 'object') {
      const nested = (payload.qrcode as Record<string, unknown>).base64;
      if (typeof nested === 'string' && nested.trim()) qrcode = nested.trim();
    }

    const pairingCode =
      typeof payload.pairingCode === 'string'
        ? payload.pairingCode
        : typeof payload.code === 'string' && payload.code.length <= 8
          ? payload.code
          : null;

    return NextResponse.json({
      instanceName,
      state,
      qrcode: qrcode ? (qrcode.startsWith('data:image') ? qrcode : `data:image/png;base64,${qrcode}`) : null,
      pairingCode,
      token: tenant.evolution_instance_token,
      tenant: toPublicTenant(tenant),
    });
  } catch (error) {
    console.error('[whatsapp/instances/connect] Erreur:', error instanceof Error ? error.message : error);
    return jsonError(error instanceof Error ? error.message : 'Impossible de connecter l\u2019instance.', 500);
  }
}
