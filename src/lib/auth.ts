import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { getAuthSecret } from './env';

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = 'autocm_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 jours

/** Hache un mot de passe avec scrypt + sel aléatoire. Format : scrypt$<salt hex>$<hash hex> */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const [algorithm, saltHex, hashHex] = storedHash.split('$');
    if (algorithm !== 'scrypt' || !saltHex || !hashHex) return false;

    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    const actual = await scrypt(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function signPayload(payload: string): string {
  return createHmac('sha256', getAuthSecret()).update(payload).digest('base64url');
}

/** Crée un jeton de session signé (HMAC-SHA256), stocké dans un cookie HttpOnly. */
export function createSessionToken(userId: number, nowMs = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Math.floor(nowMs / 1000) + SESSION_MAX_AGE }),
    'utf8',
  ).toString('base64url');
  return `${payload}.${signPayload(payload)}`;
}

/** Renvoie l'identifiant utilisateur si le jeton est valide et non expiré, sinon null. */
export function verifySessionToken(token: string | undefined | null): number | null {
  if (!token || token.length > 2048) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!payload || !signature) return null;

  try {
    const expected = Buffer.from(signPayload(payload), 'utf8');
    const received = Buffer.from(signature, 'utf8');
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;

    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.uid !== 'number' || !Number.isInteger(parsed.uid) || parsed.uid <= 0) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp <= Math.floor(Date.now() / 1000)) return null;

    return parsed.uid;
  } catch {
    return null;
  }
}

/** Détermine si le cookie doit porter l'attribut Secure (HTTPS direct ou derrière un proxy). */
export function isSecureRequest(request: Request): boolean {
  const forwardedProto = request.headers.get('x-forwarded-proto');
  if (forwardedProto) return forwardedProto.split(',')[0]?.trim() === 'https';
  try {
    return new URL(request.url).protocol === 'https:';
  } catch {
    return false;
  }
}
