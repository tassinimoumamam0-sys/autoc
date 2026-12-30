import { classifyConversation, generateReply, generateReplyFromAudio } from './gemini';
import { getRecentMessages, saveUserMessage, saveModelMessage, updateConversationLead } from './messages';
import { getActiveTenantByEvolutionInstance } from './tenants';
import type { Tenant } from './types';
import { getEvolutionMediaBase64, sendEvolutionPresence, sendEvolutionText } from './evolution';

export interface EvolutionAudioInfo {
  base64?: string;
  mimetype: string;
}

export interface EvolutionIncomingMessage {
  instanceName: string;
  remoteJid: string;
  text: string;
  audio?: EvolutionAudioInfo;
  rawData?: Record<string, unknown>;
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

  let audio: EvolutionAudioInfo | undefined;
  if ((typeof text !== 'string' || !text.trim()) && message && typeof message === 'object') {
    const messageRecord = message as Record<string, unknown>;
    if (messageRecord.audioMessage && typeof messageRecord.audioMessage === 'object') {
      const audioRecord = messageRecord.audioMessage as Record<string, unknown>;
      const inlineBase64 =
        typeof messageRecord.base64 === 'string'
          ? messageRecord.base64
          : typeof dataRecord.base64 === 'string'
            ? dataRecord.base64
            : undefined;
      audio = {
        base64: inlineBase64,
        mimetype:
          typeof audioRecord.mimetype === 'string' && audioRecord.mimetype.trim()
            ? audioRecord.mimetype
            : 'audio/ogg',
      };
      text = '[Message vocal]';
    }
  }

  if (typeof text !== 'string' || !text.trim()) return results;

  results.push({
    instanceName: instanceName.trim(),
    remoteJid: remoteJid.trim(),
    text: text.trim(),
    ...(audio ? { audio, rawData: dataRecord } : {}),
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

  // Message vocal : récupérer le contenu base64 (inline ou via Evolution API).
  let audioBase64: string | null = null;
  const audio = incoming.audio;
  if (audio) {
    audioBase64 = audio.base64 ?? null;
    if (!audioBase64) {
      try {
        audioBase64 = await getEvolutionMediaBase64(instanceName, incoming.rawData ?? {});
      } catch (error) {
        console.error(
          '[evolution-webhook] Échec de la récupération du message vocal:',
          error instanceof Error ? error.message : 'erreur inconnue',
        );
      }
    }
  }

  // Enregistrer le message entrant même si Gemini échoue.
  try {
    await saveUserMessage(tenant.id, incoming.remoteJid, incoming.text);
  } catch (error) {
    console.error(
      '[evolution-webhook] Échec de l\'enregistrement du message entrant:',
      error instanceof Error ? error.message : 'erreur inconnue',
    );
  }

  const history = await getRecentMessages(tenant.id, incoming.remoteJid, 10);

  const model = (process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite').replace(/^models\//, '');

  if (audio && !audioBase64) {
    console.error('[evolution-webhook] Contenu audio introuvable pour le message vocal.');
    return;
  }

  let reply = '';
  try {
    reply = audio && audioBase64
      ? await generateReplyFromAudio({
          systemPrompt: tenant.system_prompt,
          history,
          audioBase64,
          mimeType: audio.mimetype,
          model,
        })
      : await generateReply({
          systemPrompt: tenant.system_prompt,
          history,
          userMessage: incoming.text,
          model,
        });
  } catch (error) {
    console.error(
      '[evolution-webhook] Échec de l\'appel Gemini:',
      error instanceof Error ? error.message : 'erreur inconnue',
    );
    return;
  }

  const cleanReply = reply.trim();
  if (!cleanReply) {
    console.warn(`[evolution-webhook] Réponse vide de Gemini pour le tenant ${tenant.id}.`);
    return;
  }

  // Statut "en train d'écrire" best-effort, puis délai naturel de 2 secondes.
  void sendEvolutionPresence(instanceName, incoming.remoteJid);
  await new Promise((resolve) => setTimeout(resolve, 2000));

  try {
    await saveModelMessage(tenant.id, incoming.remoteJid, cleanReply);
  } catch (error) {
    console.error(
      '[evolution-webhook] Échec de l\'enregistrement de la réponse:',
      error instanceof Error ? error.message : 'erreur inconnue',
    );
  }

  await sendEvolutionText(instanceName, incoming.remoteJid, cleanReply);

  // Classement automatique de la conversation (Mini-CRM), jamais bloquant.
  try {
    const recent = await getRecentMessages(tenant.id, incoming.remoteJid, 10);
    const classification = await classifyConversation({ history: recent, model });
    if (classification) {
      await updateConversationLead(
        tenant.id,
        incoming.remoteJid,
        classification.status,
        classification.note || null,
      );
    }
  } catch (error) {
    console.error(
      '[evolution-webhook] Échec du classement de la conversation:',
      error instanceof Error ? error.message : 'erreur inconnue',
    );
  }
}
