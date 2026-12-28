import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { getEncryptionKeyMaterial } from './env';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';
const AAD = Buffer.from('autocm:whatsapp-access-token', 'utf8');

function deriveKey(): Buffer {
  return createHash('sha256').update(getEncryptionKeyMaterial(), 'utf8').digest();
}

/**
 * Chiffre un secret (jeton WhatsApp) avec AES-256-GCM.
 * Format : v1.<iv base64url>.<authTag base64url>.<ciphertext base64url>
 */
export function encryptSecret(plainText: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, deriveKey(), iv);
  cipher.setAAD(AAD);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [VERSION, iv.toString('base64url'), authTag.toString('base64url'), encrypted.toString('base64url')].join('.');
}

/** Déchiffre un secret produit par encryptSecret. Lève une erreur si altéré ou clé incorrecte. */
export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new Error('Format de secret chiffré invalide.');
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const encrypted = Buffer.from(dataB64, 'base64url');

  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error('Métadonnées de chiffrement invalides.');
  }

  const decipher = createDecipheriv(ALGORITHM, deriveKey(), iv);
  decipher.setAAD(AAD);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
