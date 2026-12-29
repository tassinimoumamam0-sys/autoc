import { AppConfigurationError } from './errors';
import { getEvolutionApiKey, getEvolutionApiUrl } from './env';

export class EvolutionApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = 'EvolutionApiError';
    this.status = status;
  }
}

function evolutionBaseUrl(): string {
  const url = getEvolutionApiUrl();
  if (!url) {
    throw new AppConfigurationError('EVOLUTION_API_URL est manquante côté serveur.');
  }
  return url;
}

function evolutionApiKey(): string {
  const key = getEvolutionApiKey();
  if (!key) {
    throw new AppConfigurationError('EVOLUTION_API_KEY est manquante côté serveur.');
  }
  return key;
}

async function parseJson(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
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
      url: input.webhookUrl,
      byEvents: true,
      base64: true,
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

  const payload = (await parseJson(response)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Création de l'instance Evolution refusée (HTTP ${response.status}).`),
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

  const payload = (await parseJson(response)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Connexion de l'instance Evolution refusée (HTTP ${response.status}).`),
      response.status,
    );
  }
  return payload ?? {};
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

  const payload = (await parseJson(response)) as Record<string, unknown> | null;
  if (!response.ok) {
    throw new EvolutionApiError(
      extractErrorMessage(payload, `État de connexion Evolution indisponible (HTTP ${response.status}).`),
      response.status,
    );
  }
  return payload ?? {};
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
    const payload = await parseJson(response);
    throw new EvolutionApiError(
      extractErrorMessage(payload, `Suppression de l'instance Evolution refusée (HTTP ${response.status}).`),
      response.status,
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
