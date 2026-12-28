import { getGraphBaseUrl, GRAPH_API_VERSION } from './env';
import { AppConfigurationError } from './errors';

export class MetaApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'MetaApiError';
    this.status = status;
  }
}

function graphUrl(path: string): string {
  return `${getGraphBaseUrl()}/${GRAPH_API_VERSION}${path}`;
}

function extractGraphErrorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null;
  const error = (payload as { error?: { message?: unknown } }).error;
  return error && typeof error.message === 'string' ? error.message : null;
}

const MAX_WHATSAPP_TEXT_LENGTH = 4096;

/** Tronque proprement un message à la limite WhatsApp (4096 caractères). */
export function truncateWhatsAppText(text: string): string {
  if (text.length <= MAX_WHATSAPP_TEXT_LENGTH) return text;
  return `${text.slice(0, MAX_WHATSAPP_TEXT_LENGTH - 1).trimEnd()}…`;
}

/**
 * Échange le code reçu via Embedded Signup contre un jeton d'accès Meta.
 * POST/GET https://graph.facebook.com/v21.0/oauth/access_token
 */
export async function exchangeCodeForToken(code: string): Promise<string> {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret) {
    throw new AppConfigurationError(
      'La connexion Meta n’est pas configurée sur le serveur (META_APP_ID / META_APP_SECRET).',
    );
  }

  const url = new URL(graphUrl('/oauth/access_token'));
  url.searchParams.set('client_id', appId);
  url.searchParams.set('client_secret', appSecret);
  url.searchParams.set('code', code);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
  } catch {
    throw new MetaApiError('Impossible de joindre l’API Meta pour échanger le code. Réessayez.', 502);
  }

  const payload = (await response.json().catch(() => null)) as
    | { access_token?: unknown; error?: { message?: string } }
    | null;

  if (!response.ok || typeof payload?.access_token !== 'string' || !payload.access_token) {
    const detail = extractGraphErrorMessage(payload);
    throw new MetaApiError(
      detail
        ? `Meta a refusé l’échange de code : ${detail}`
        : `Meta a refusé l’échange de code (HTTP ${response.status}).`,
      502,
    );
  }

  return payload.access_token;
}

/**
 * Retourne le premier numéro WhatsApp du WABA (utilisé si Embedded Signup
 * ne renvoie pas phone_number_id, cas « FINISH_ONLY_WABA »).
 */
export async function resolvePhoneNumberIdFromWaba(
  wabaId: string,
  accessToken: string,
): Promise<string | null> {
  try {
    const url = new URL(graphUrl(`/${encodeURIComponent(wabaId)}/phone_numbers`));
    url.searchParams.set('fields', 'id,display_phone_number,verified_name');
    url.searchParams.set('limit', '1');

    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    if (!response.ok) return null;

    const payload = (await response.json().catch(() => null)) as { data?: Array<{ id?: unknown }> } | null;
    const first = payload?.data?.[0];
    return first && typeof first.id === 'string' && first.id.trim() ? first.id : null;
  } catch {
    return null;
  }
}

/**
 * Abonne l'application au WABA pour recevoir les webhooks WhatsApp.
 * Best-effort : un échec n'empêche pas la connexion (à vérifier dans la console Meta).
 */
export async function subscribeAppToWaba(wabaId: string, accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(graphUrl(`/${encodeURIComponent(wabaId)}/subscribed_apps`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8_000),
      cache: 'no-store',
    });
    if (!response.ok) {
      console.warn(`[meta] Abonnement du WABA ${wabaId} à l'application refusé (HTTP ${response.status}).`);
      return false;
    }
    return true;
  } catch {
    console.warn(`[meta] Impossible d'abonner le WABA ${wabaId} à l'application (réseau).`);
    return false;
  }
}

/** Envoie un message texte via la Cloud API WhatsApp. */
export async function sendWhatsAppText(input: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  body: string;
}): Promise<void> {
  const response = await fetch(graphUrl(`/${encodeURIComponent(input.phoneNumberId)}/messages`), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: input.to,
      type: 'text',
      text: {
        preview_url: false,
        body: truncateWhatsAppText(input.body),
      },
    }),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = extractGraphErrorMessage(payload);
    throw new MetaApiError(
      detail
        ? `Envoi WhatsApp refusé : ${detail}`
        : `Envoi WhatsApp refusé (HTTP ${response.status}).`,
      502,
    );
  }
}
