import { decryptSecret } from './crypto';
import { generateReply } from './gemini';
import { sendWhatsAppText } from './meta-graph';
import { getRecentMessages, saveExchange } from './messages';
import { getActiveTenantByPhoneNumberId } from './tenants';

export interface IncomingTextMessage {
  phoneNumberId: string;
  from: string;
  text: string;
  messageId: string | null;
}

interface WebhookChangeValue {
  metadata?: { phone_number_id?: unknown };
  messages?: Array<{
    id?: unknown;
    from?: unknown;
    type?: unknown;
    text?: { body?: unknown };
  }>;
}

/**
 * Extrait les messages texte d'un payload Cloud API WhatsApp.
 * Ignore immédiatement les événements de statut et tout changement dont
 * messages[0] n'est pas un message texte.
 */
export function extractIncomingTextMessages(payload: unknown): IncomingTextMessage[] {
  const results: IncomingTextMessage[] = [];
  if (!payload || typeof payload !== 'object') return results;

  const entries = (payload as { entry?: unknown }).entry;
  if (!Array.isArray(entries)) return results;

  for (const entry of entries) {
    const changes = (entry as { changes?: unknown } | null)?.changes;
    if (!Array.isArray(changes)) continue;

    for (const change of changes) {
      const value = (change as { value?: WebhookChangeValue } | null)?.value;
      if (!value?.messages || !Array.isArray(value.messages) || value.messages.length === 0) continue;

      // Uniquement messages[0], et uniquement s'il s'agit d'un message texte.
      const message = value.messages[0];
      if (!message || message.type !== 'text') continue;

      const phoneNumberId = value.metadata?.phone_number_id;
      const from = message.from;
      const text = message.text?.body;

      if (typeof phoneNumberId !== 'string' || !phoneNumberId.trim()) continue;
      if (typeof from !== 'string' || !from.trim()) continue;
      if (typeof text !== 'string' || !text.trim()) continue;

      results.push({
        phoneNumberId: phoneNumberId.trim(),
        from: from.trim(),
        text: text.trim(),
        messageId: typeof message.id === 'string' ? message.id : null,
      });
    }
  }

  return results;
}

/**
 * Traite un message entrant de bout en bout :
 * tenant actif -> historique (10 derniers messages) -> Gemini -> sauvegarde -> envoi WhatsApp.
 */
export async function processIncomingTextMessage(incoming: IncomingTextMessage): Promise<void> {
  const tenant = await getActiveTenantByPhoneNumberId(incoming.phoneNumberId);
  if (!tenant) {
    console.warn(`[webhook] Aucun tenant actif connecté pour phone_number_id=${incoming.phoneNumberId}.`);
    return;
  }
  if (!tenant.whatsapp_access_token) return;

  let accessToken: string;
  try {
    accessToken = decryptSecret(tenant.whatsapp_access_token);
  } catch {
    console.error(`[webhook] Jeton WhatsApp illisible pour le tenant ${tenant.id} (clé de chiffrement modifiée ?).`);
    return;
  }

  const history = await getRecentMessages(tenant.id, incoming.from, 10);

  const reply = await generateReply({
    systemPrompt: tenant.system_prompt,
    history,
    userMessage: incoming.text,
  });
  const cleanReply = reply.trim();
  if (!cleanReply) {
    console.warn(`[webhook] Réponse vide de Gemini pour le tenant ${tenant.id}.`);
    return;
  }

  await saveExchange({
    tenantId: tenant.id,
    customerPhone: incoming.from,
    userMessage: incoming.text,
    modelMessage: cleanReply,
  });

  await sendWhatsAppText({
    phoneNumberId: incoming.phoneNumberId,
    accessToken,
    to: incoming.from,
    body: cleanReply,
  });
}
