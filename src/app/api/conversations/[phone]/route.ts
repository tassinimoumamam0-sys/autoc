import { NextResponse, type NextRequest } from 'next/server';
import { firstZodError, getRequestUser, jsonError } from '@/lib/http';
import { getConversationMessages } from '@/lib/messages';
import { getTenantByUserId } from '@/lib/tenants';
import { customerPhoneSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Messages d'une conversation avec un client final (scopé au tenant connecté). */
export async function GET(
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

    // Normalise les formats Evolution/Meta : retire le "+" et le suffixe "@...".
    phone = phone.trim().replace(/^\+/, '').replace(/@.*$/, '').trim();

    const parsedPhone = customerPhoneSchema.safeParse(phone);
    if (!parsedPhone.success) return jsonError(firstZodError(parsedPhone.error), 400);

    const messages = await getConversationMessages(tenant.id, parsedPhone.data);
    if (messages.length === 0) return jsonError('Conversation introuvable.', 404);

    return NextResponse.json({ phone: parsedPhone.data, messages });
  } catch (error) {
    console.error('[conversations/thread] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de charger la conversation.', 500);
  }
}
