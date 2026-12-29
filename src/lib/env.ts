const DEV_AUTH_SECRET = 'autocm-local-dev-auth-secret-ne-pas-utiliser-en-production';
const DEV_ENCRYPTION_KEY = 'autocm-local-dev-encryption-key-ne-pas-utiliser-en-production';

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

/** Secret de signature des cookies de session. */
export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;

  if (isProduction()) {
    throw new Error('AUTH_SECRET est manquant ou trop court (32 caractères minimum).');
  }
  return DEV_AUTH_SECRET;
}

/** Matière première de la clé AES-256-GCM (dérivée via SHA-256 dans crypto.ts). */
export function getEncryptionKeyMaterial(): string {
  const key = process.env.ENCRYPTION_KEY?.trim();
  if (key && key.length >= 32) return key;

  if (isProduction()) {
    throw new Error('ENCRYPTION_KEY est manquant ou trop court (32 caractères minimum).');
  }
  return DEV_ENCRYPTION_KEY;
}

/** Identifiants publics de l'app Meta (jamais de secret ici). */
export function getMetaPublicConfig(): { appId: string; configId: string } {
  return {
    appId: process.env.META_APP_ID?.trim() ?? '',
    configId: process.env.META_CONFIG_ID?.trim() ?? '',
  };
}

/** Base de l'API Graph (surchargeable uniquement pour les tests automatisés). */
export function getGraphBaseUrl(): string {
  return (process.env.META_GRAPH_BASE_URL?.trim() || 'https://graph.facebook.com').replace(/\/+$/, '');
}

export function getWebhookVerifyToken(): string {
  return process.env.WEBHOOK_VERIFY_TOKEN ?? '';
}

/** URL de base du serveur Evolution API (sans slash final). */
export function getEvolutionApiUrl(): string {
  return (process.env.EVOLUTION_API_URL?.trim() || '').replace(/\/+$/, '');
}

/** Clé d'authentification globale Evolution API. */
export function getEvolutionApiKey(): string {
  return process.env.EVOLUTION_API_KEY?.trim() || '';
}

export const GRAPH_API_VERSION = 'v21.0';
export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

/** Modèle Gemini utilisé (surchargeable via GEMINI_MODEL, sinon gemini-3.5-flash-lite). */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}
