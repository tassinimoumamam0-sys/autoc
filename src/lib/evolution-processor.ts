import { generateReply } from './gemini';
import { getRecentMessages, saveExchange } from './messages';
import { getActiveTenantByEvolutionInstance } from './tenants';
import type { Tenant } from './types';
import { sendEvolutionPresence, sendEvolutionText } from './evolution';

export interface EvolutionIncomingMessage {
  instanceName: string;
  remoteJid: string;
  text: string;
}

/** Extrait les messages texte d'un webhook Evolution API (événement messages.upsert). */
export function extractEvolutionIncomingMessages(payload: unknown): EvolutionIncomingMessage[] {
  const results: EvolutionIncomingMessage[] = [];
  if (!payload || typeof payload !== 'object') return results;

  const record = payload as Record<string, unknown>;
  const event = String(record.event ?? '').toLowerCase().replace(/_/g, '.');
  if (!event.includes('messages.upsert') && !event.includes('messagesupsert')) return results;

  const instanceName =
    typeof record.instance === 'string'
      ? record.instance
      : (record.instance as Record<string, unknown> | null)?.instanceName ??
        (record.instance as Record<string, unknown> | null)?.name;
  if (typeof instanceName !== 'string' || !instanceName.trim()) return results;

  const data = record.data;
  if (!data || typeof data !== 'object') return results;
  const dataRecord = data as Record<string, unknown>;

  const key = dataRecord.key;
  if (!key || typeof key !== 'object') return results;
  const keyRecord = key as Record<string, unknown>;

  if (keyRecord.fromMe === true) return results;

  const remoteJid = keyRecord.remoteJid;
  if (typeof remoteJid !== 'string' || !remoteJid.trim()) return results;
  if (remoteJid.includes('@g.us')) return results;

  const message = dataRecord.message;
  let text: string | null = null;
  if (message && typeof message === 'object') {
    const messageRecord = message as Record<string, unknown>;
    if (typeof messageRecord.conversation === 'string') {
      text = messageRecord.conversation;
    } else if (
      messageRecord.extendedTextMessage &&
      typeof messageRecord.extendedTextMessage === 'object'
    ) {
      const extended = messageRecord.extendedTextMessage as Record<string, unknown>;
      if (typeof extended.text === 'string') text = extended.text;
    }
  }

  if (typeof text !== 'string' || !text.trim()) return results;

  results.push({
    instanceName: instanceName.trim(),
    remoteJid: remoteJid.trim(),
    text: text.trim(),
  });
  return results;
}

/** Traite un message entrant Evolution de bout en bout. */
export async function processEvolutionMessage(incoming: EvolutionIncomingMessage): Promise<void> {
  const tenant: Tenant | null = await getActiveTenantByEvolutionInstance(incoming.instanceName);
  if (!tenant) {
    console.warn(`[evolution-webhook] Aucun tenant actif pour l'instance ${incoming.instanceName}.`);
    return;
  }

  const instanceName = tenant.evolution_instance_name || incoming.instanceName;

  const history = await getRecentMessages(tenant.id, incoming.remoteJid, 10);

  const reply = await generateReply({
    systemPrompt: tenant.system_prompt,
    history,
    userMessage: incoming.text,
    model: 'gemini-2.5-flash',
  });

  const cleanReply = reply.trim();
  if (!cleanReply) {
    console.warn(`[evolution-webhook] Réponse vide de Gemini pour le tenant ${tenant.id}.`);
    return;
  }

  // Statut "en train d'écrire" best-effort, puis délai naturel de 2 secondes.
  void sendEvolutionPresence(instanceName, incoming.remoteJid);
  await new Promise((resolve) => setTimeout(resolve, 2000));

  await saveExchange({
    tenantId: tenant.id,
    customerPhone: incoming.remoteJid,
    userMessage: incoming.text,
    modelMessage: cleanReply,
  });

  await sendEvolutionText(instanceName, incoming.remoteJid, cleanReply);
}
