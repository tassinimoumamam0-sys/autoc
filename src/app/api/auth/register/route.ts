import { NextResponse, type NextRequest } from 'next/server';
import { hashPassword } from '@/lib/auth';
import { firstZodError, isUniqueConstraintError, jsonError, readJsonBody } from '@/lib/http';
import { setSessionCookie } from '@/lib/session-cookie';
import { createUserWithTenant, findUserByEmail, normalizeEmail } from '@/lib/users';
import { registerSchema } from '@/lib/validation';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (body === null) return jsonError('Corps de requête JSON invalide.', 400);

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

  const email = normalizeEmail(parsed.data.email);

  try {
    const existing = await findUserByEmail(email);
    if (existing) return jsonError('Un compte existe déjà avec cette adresse email.', 409);

    const passwordHash = await hashPassword(parsed.data.password);
    const { user } = await createUserWithTenant({
      email,
      passwordHash,
      businessName: parsed.data.business_name,
    });

    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, request, user.id);
    return response;
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return jsonError('Un compte existe déjà avec cette adresse email.', 409);
    }
    console.error('[auth/register] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Impossible de créer le compte pour le moment. Réessayez.', 500);
  }
}
