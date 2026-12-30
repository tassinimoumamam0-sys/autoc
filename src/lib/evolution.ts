import { AppConfigurationError } from './errors';
import { getEvolutionApiUrl } from './env';

export class EvolutionApiError extends Error {
  readonly status: number;
  /** Corps parsé renvoyé par Evolution API (si JSON). */
  readonly body: unknown;
  /** Corps brut exact renvoyé par Evolution API. */
  readonly rawBody: string;

  constructor(message: string, status = 502, body: unknown = null, rawBody = '') {
    super(message);
    this.name = 'EvolutionApiError';
    this.status = status;
    this.body = body;
    this.rawBody = rawBody;
  }
}

function evolutionBaseUrl(): string {
  const url = getEvolutionApiUrl();
  if (!url) {
    throw new AppConfigurationError('EVOLUTION_API_URL est manquante côté serveur.');
  }
  return url;
}

// Clé globale Evolution (AUTHENTICATION_API_KEY de Render), jamais un token d'instance.
function evolutionApiKey(): string {
  const key = process.env.EVOLUTION_API_KEY ?? '';
  if (!key) {
    throw new AppConfigurationError('EVOLUTION_API_KEY est manquante côté serveur.');
  }
  return key;
}

/** URL publique fixe du webhook Evolution pour les nouvelles instances. */
export const EVOLUTION_WEBHOOK_URL = 'https://autoc-ten.vercel.app/api/webhooks/evolution';

export function getEvolutionWebhookUrl(): string {
  return EVOLUTION_WEBHOOK_URL;
}

async function parseJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

/** Lit le corps brut et tente de le parser en JSON. */
async function readResponseBody(response: Response): Promise<{ parsed: unknown; raw: string }> {
  const raw = await response.text().catch(() => '');
  let parsed: unknown = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  return { parsed, raw };
}

function evolutionErrorMessage(parsed: unknown, raw: string, fallback: string): string {
  const message = extractErrorMessage(parsed, '');
  if (message) return message;
  const trimmed = raw.trim();
  if (trimmed && trimmed.length <= 500) return trimmed;
  return fallback;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (typeof record.message === 'string' && record.message.trim()) return record.message;
    if (typeof record.error === 'string' && record.error.trim()) return record.error;
    if (record.error && typeof record.error === 'object') {
      const nested = (record.error as Record<string, unknown>).message;
      if (typeof nested === 'string' && nested.trim()) return nested;
    }
  }
  return fallback;
}

export async function createEvolutionInstance(input: {
  instanceName: string;
  token?: string;
  number?: string;
  webhookUrl: string;
}): Promise<Record<string, unknown>> {
  const body: Record<string, unknown> = {
    instanceName: input.instanceName,
    integration: 'WHATSAPP-BAILEYS',
    qrcode: true,
    webhook: {
      enabled: true,
      url: input.webhookUrl,
      webhookByEvents: false,
      webhookBase64: false,
      events: ['MESSAGES_UPSERT'],
    },
  };
  if (input.token) body.token = input.token;
  if (input.number) body.number = input.number;

  const response = await fetch(`${evolutionBaseUrl()}/instance/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: evolutionApiKey(),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });

  const { parsed, raw } = await readResponseBody(response);
  if (!response.ok) {
    throw new EvolutionApiError(
      evolutionErrorMessage(parsed, raw, `Création de l'instance Evolution refusée (HTTP ${response.status}).`),
      response.status,
      parsed,
      raw,
    );
  }
  return (parsed as Record<string, unknown> | null) ?? {};
}

export async function setEvolutionWebhook(
  instanceName: string,
  webhookUrl: string = getEvolutionWebhookUrl(),
): Promise<Record<string, unknown>> {
  const response = await fetch(`${evolutionBaseUrl()}/webhook/set/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: evolutionApiKey(),
    },
    body: JSON.stringify({
      webhook: {
        enabled: true,
        url: webhookUrl,
        webhookByEvents: false,
        webhookBase64: false,
        events: ['MESSAGES_UPSERT'],
      },
    }),
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });

  const payload = (await parseJson(response)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Configuration du webhook Evolution refusée (HTTP ${response.status}).`),
      response.status,
    );
  }
  return payload ?? {};
}

export function isAlreadyExistsError(error: unknown): boolean {
  if (!(error instanceof EvolutionApiError)) return false;
  if (error.status === 409 || error.status === 403) return true;
  return /exist/i.test(error.message);
}

export async function connectEvolutionInstance(
  instanceName: string,
  phoneNumber?: string,
): Promise<Record<string, unknown>> {
  const url = new URL(`${evolutionBaseUrl()}/instance/connect/${encodeURIComponent(instanceName)}`);
  if (phoneNumber) url.searchParams.set('number', phoneNumber);

  const response = await fetch(url, {
    method: 'GET',
    headers: { apikey: evolutionApiKey(), Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });

  const { parsed, raw } = await readResponseBody(response);
  if (!response.ok) {
    throw new EvolutionApiError(
      evolutionErrorMessage(parsed, raw, `Connexion de l'instance Evolution refusée (HTTP ${response.status}).`),
      response.status,
      parsed,
      raw,
    );
  }
  return (parsed as Record<string, unknown> | null) ?? {};
}

export async function getEvolutionConnectionState(instanceName: string): Promise<Record<string, unknown>> {
  const response = await fetch(
    `${evolutionBaseUrl()}/instance/connectionState/${encodeURIComponent(instanceName)}`,
    {
      method: 'GET',
      headers: { apikey: evolutionApiKey(), Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    },
  );

  const { parsed, raw } = await readResponseBody(response);
  if (!response.ok) {
    throw new EvolutionApiError(
      evolutionErrorMessage(parsed, raw, `État de connexion Evolution indisponible (HTTP ${response.status}).`),
      response.status,
      parsed,
      raw,
    );
  }
  return (parsed as Record<string, unknown> | null) ?? {};
}

export async function logoutEvolutionInstance(instanceName: string): Promise<void> {
  try {
    await fetch(`${evolutionBaseUrl()}/instance/logout/${encodeURIComponent(instanceName)}`, {
      method: 'DELETE',
      headers: { apikey: evolutionApiKey(), Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
  } catch {
    // Déconnexion best-effort : l'état local est mis à jour quoi qu'il arrive.
  }
}

export async function restartEvolutionInstance(instanceName: string): Promise<Record<string, unknown>> {
  const response = await fetch(`${evolutionBaseUrl()}/instance/restart/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    headers: { apikey: evolutionApiKey(), Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });
  const payload = (await parseJson(response)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Redémarrage de l'instance Evolution refusé (HTTP ${response.status}).`),
      response.status,
    );
  }
  return payload ?? {};
}

export async function deleteEvolutionInstance(instanceName: string): Promise<void> {
  const response = await fetch(`${evolutionBaseUrl()}/instance/delete/${encodeURIComponent(instanceName)}`, {
    method: 'DELETE',
    headers: { apikey: evolutionApiKey(), Accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });
  if (!response.ok) {
    const { parsed, raw } = await readResponseBody(response);
    throw new EvolutionApiError(
      evolutionErrorMessage(parsed, raw, `Suppression de l'instance Evolution refusée (HTTP ${response.status}).`),
      response.status,
      parsed,
      raw,
    );
  }
}

export async function sendEvolutionText(
  instanceName: string,
  number: string,
  text: string,
): Promise<void> {
  const response = await fetch(`${evolutionBaseUrl()}/message/sendText/${encodeURIComponent(instanceName)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: evolutionApiKey(),
    },
    body: JSON.stringify({ number, text }),
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });

  if (!response.ok) {
    const payload = await parseJson(response);
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Envoi du message WhatsApp refusé (HTTP ${response.status}).`),
      response.status,
    );
  }
}

/** Récupère le contenu base64 d'un média Evolution (ex. message vocal). */
export async function getEvolutionMediaBase64(instanceName: string, data: unknown): Promise<string | null> {
  const response = await fetch(
    `${evolutionBaseUrl()}/chat/getBase64FromMediaMessage/${encodeURIComponent(instanceName)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: evolutionApiKey(),
      },
      body: JSON.stringify({ message: data }),
      signal: AbortSignal.timeout(20_000),
      cache: 'no-store',
    },
  );

  const { parsed, raw } = await readResponseBody(response);
  if (!response.ok) {
    throw new EvolutionApiError(
      evolutionErrorMessage(parsed, raw, `Récupération du média Evolution refusée (HTTP ${response.status}).`),
      response.status,
      parsed,
      raw,
    );
  }
  if (parsed && typeof parsed === 'object') {
    const record = parsed as Record<string, unknown>;
    const base64 = record.base64 ?? record.media;
    if (typeof base64 === 'string' && base64.trim()) return base64;
  }
  return null;
}

/** Envoi optionnel d'une réponse vocale (audio base64 ou URL). */
export async function sendEvolutionAudio(
  instanceName: string,
  number: string,
  audio: string,
): Promise<void> {
  const response = await fetch(
    `${evolutionBaseUrl()}/message/sendWhatsAppAudio/${encodeURIComponent(instanceName)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: evolutionApiKey(),
      },
      body: JSON.stringify({ number, audio }),
      signal: AbortSignal.timeout(20_000),
      cache: 'no-store',
    },
  );

  if (!response.ok) {
    const payload = await parseJson(response);
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Envoi du message vocal WhatsApp refusé (HTTP ${response.status}).`),
      response.status,
    );
  }
}

export async function sendEvolutionPresence(instanceName: string, number: string): Promise<void> {
  try {
    await fetch(`${evolutionBaseUrl()}/chat/sendPresence/${encodeURIComponent(instanceName)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: evolutionApiKey(),
      },
      body: JSON.stringify({ number, presence: 'composing', delay: 2000 }),
      signal: AbortSignal.timeout(5_000),
      cache: 'no-store',
    });
  } catch {
    // Statut "en train d'écrire" best-effort.
  }
}
