import { NextResponse, type NextRequest } from 'next/server';
import { firstZodError, getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import { getTenantByUserId, setTenantEvolutionInstance, toPublicTenant } from '@/lib/tenants';
import { createEvolutionInstance } from '@/lib/evolution';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  instanceName: z.string().trim().min(1).max(64),
  number: z.string().trim().optional(),
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function resolveAppUrl(request: NextRequest): string {
  const fromEnv = process.env.APP_URL?.trim() || process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (process.env.VERCEL_URL?.trim()) return `https://${process.env.VERCEL_URL.trim()}`;
  return request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    if (tenant.evolution_instance_name) {
      return jsonError('Une instance WhatsApp existe déjà pour ce tenant.', 409);
    }

    const body = await readJsonBody(request);
    const parsed = createSchema.safeParse(body ?? {});
    if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

    const slug = slugify(parsed.data.instanceName);
    if (!slug) return jsonError("Nom d'instance invalide.", 400);

    const instanceName = `${slug}-${tenant.id}`;
    const token = crypto.randomUUID().replace(/-/g, '');
    const number = parsed.data.number ? parsed.data.number.replace(/\D/g, '') : undefined;

    const appUrl = resolveAppUrl(request);
    const webhookUrl = `${appUrl}/api/webhooks/evolution`;

    const created = await createEvolutionInstance({
      instanceName,
      token,
      number: number || undefined,
      webhookUrl,
    });

    const instanceToken =
      typeof created.hash === 'string'
        ? created.hash
        : typeof (created.hash as Record<string, unknown> | undefined)?.apikey === 'string'
          ? String((created.hash as Record<string, unknown>).apikey)
          : token;

    const updated = await setTenantEvolutionInstance(tenant.id, instanceName, instanceToken, number || null);

    return NextResponse.json({
      instanceName,
      token: instanceToken,
      number: number || null,
      tenant: toPublicTenant(updated),
      raw: created,
    });
  } catch (error) {
    console.error('[whatsapp/instances] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError(error instanceof Error ? error.message : "Impossible de créer l'instance.", 500);
  }
}
