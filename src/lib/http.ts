import { NextResponse, type NextRequest } from 'next/server';
import type { ZodError } from 'zod';
import { SESSION_COOKIE, verifySessionToken } from './auth';
import { findUserById } from './users';
import type { User } from './types';

/** Réponse d'erreur JSON homogène. */
export function jsonError(
  message: string,
  status: number,
  extra?: Record<string, unknown>,
): NextResponse {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/** Renvoie l'utilisateur authentifié à partir du cookie de session, ou null. */
export async function getRequestUser(request: NextRequest): Promise<User | null> {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return findUserById(userId);
}

/** Lit un corps JSON sans lever d'exception (retourne null si invalide). */
export async function readJsonBody(request: NextRequest): Promise<unknown | null> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

/** Premier message d'erreur lisible d'une validation Zod. */
export function firstZodError(error: ZodError): string {
  return error.issues[0]?.message ?? 'Données invalides.';
}

/** Indique si une erreur libSQL correspond à une contrainte d'unicité. */
export function isUniqueConstraintError(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string } | null;
  return (
    candidate?.code?.startsWith('SQLITE_CONSTRAINT') === true ||
    /UNIQUE constraint failed/i.test(candidate?.message ?? '')
  );
}
