import { cookies } from 'next/headers';
import { SESSION_COOKIE, verifySessionToken } from './auth';
import { findUserById } from './users';
import type { User } from './types';

/** Utilisateur courant dans les Server Components (layout, page dashboard). */
export async function getCurrentUser(): Promise<User | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const userId = verifySessionToken(token);
  if (!userId) return null;
  return findUserById(userId);
}
