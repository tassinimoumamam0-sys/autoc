import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser, jsonError, readJsonBody } from '@/lib/http';
import { getConversationMessages, updateConversationLead } from '@/lib/messages';
import { getTenantByUserId } from '@/lib/tenants';
import { customerPhoneSchema } from '@/lib/validation';
import { isLeadStatus, LEAD_STATUSES } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Change manuellement le statut (Mini-CRM) d'une conversation. */
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ phone: string }> },
) {
  try {
    const user = await getRequestUser(request);
    if (!user) return jsonError('Authentification requise.', 401);

    const tenant = await getTenantByUserId(user.id);
    if (!tenant) return jsonError('Espace client introuvable.', 404);

    const { phone: rawPhone } = await context.params;
    let phone = rawPhone;
    try {
      phone = decodeURIComponent(rawPhone);
    } catch {
      // Le paramètre est déjà décodé par Next.js.
    }
    phone = phone.trim().replace(/^\+/, '').replace(/@.*$/, '').trim();

    const parsedPhone = customerPhoneSchema.safeParse(phone);
    if (!parsedPhone.success) return jsonError('Numéro client invalide.', 400);

    const body = (await readJsonBody(request)) as Record<string, unknown> | null;
    const status = body?.status;
    if (!isLeadStatus(status)) {
      return jsonError(`Statut invalide. Valeurs acceptées : ${LEAD_STATUSES.join(', ')}.`, 400);
    }

    const existing = await getConversationMessages(tenant.id, parsedPhone.data, 1);
    if (existing.length === 0) return jsonError('Conversation introuvable.', 404);

    await updateConversationLead(tenant.id, parsedPhone.data, status, null);

    return NextResponse.json({ phone: parsedPhone.data, status });
  } catch (error) {
    console.error(
      '[conversations/status] Erreur inattendue:',
      error instanceof Error ? error.message : error,
    );
    return jsonError('Impossible de mettre à jour le statut.', 500);
  }
}
