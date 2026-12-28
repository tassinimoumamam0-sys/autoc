import { NextResponse, type NextRequest } from 'next/server';
import { verifyPassword } from '@/lib/auth';
import { firstZodError, jsonError, readJsonBody } from '@/lib/http';
import { setSessionCookie } from '@/lib/session-cookie';
import { findUserByEmail } from '@/lib/users';
import { loginSchema } from '@/lib/validation';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const body = await readJsonBody(request);
  if (body === null) return jsonError('Corps de requête JSON invalide.', 400);

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return jsonError(firstZodError(parsed.error), 400);

  try {
    const user = await findUserByEmail(parsed.data.email);
    const passwordOk = user ? await verifyPassword(parsed.data.password, user.password_hash) : false;

    if (!user || !passwordOk) {
      return jsonError('Email ou mot de passe incorrect.', 401);
    }

    const response = NextResponse.json({
      user: { id: user.id, email: user.email, created_at: user.created_at },
    });
    setSessionCookie(response, request, user.id);
    return response;
  } catch (error) {
    console.error('[auth/login] Erreur inattendue:', error instanceof Error ? error.message : error);
    return jsonError('Connexion impossible pour le moment. Réessayez.', 500);
  }
}
