import { GoogleGenAI } from '@google/genai';
import { getGeminiModel } from './env';
import { AppConfigurationError } from './errors';
import { isLeadStatus, type HistoryMessage, type LeadStatus } from './types';

export interface GenerateReplyInput {
  systemPrompt: string;
  history: HistoryMessage[];
  userMessage: string;
  model?: string;
}

/**
 * Génère la réponse de l'agent avec Google Gemini.
 * Le prompt système du tenant est transmis comme instruction système,
 * accompagné des 10 derniers messages de la conversation.
 */
export async function generateReply(input: GenerateReplyInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppConfigurationError('GEMINI_API_KEY est manquante côté serveur.');
  }

  const baseUrl = process.env.GEMINI_BASE_URL?.trim();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: baseUrl ? { baseUrl, timeout: 30_000 } : { timeout: 30_000 },
  });

  const contents = [
    ...input.history.map((message) => ({
      role: message.role,
      parts: [{ text: message.content }],
    })),
    { role: 'user' as const, parts: [{ text: input.userMessage }] },
  ];

  const model = (input.model?.trim() || getGeminiModel()).replace(/^models\//, '');
  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: input.systemPrompt,
      temperature: 0.7,
      maxOutputTokens: 1024,
      // Réponses rapides et prévisibles pour le support client WhatsApp.
      // thinkingBudget=0 n'est accepté que par la famille gemini-2.5.
      ...(model.startsWith('gemini-2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  });

  let text = '';
  try {
    text = response.text?.trim() ?? '';
  } catch {
    text = '';
  }

  if (!text) {
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    text = parts
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
  }

  if (!text) {
    throw new Error('Gemini a renvoyé une réponse vide.');
  }

  return text;
}

export interface ClassifyConversationInput {
  history: HistoryMessage[];
  model?: string;
}

export interface ConversationClassification {
  status: LeadStatus;
  note: string;
}

const CLASSIFY_INSTRUCTION =
  'Tu classes une conversation client WhatsApp. Analyse les messages et réponds STRICTEMENT avec un JSON valide, sans texte autour : ' +
  '{"status":"nouveau"|"qualifie"|"commande"|"sav"|"perdu","note":"résumé court en 1 phrase"}. ' +
  'status = commande si le client passe ou confirme une commande, qualifie si le client est intéressé et qualifié, ' +
  'sav si c\'est une réclamation ou un problème après-vente, perdu si le client n\'est plus intéressé ou annule, sinon nouveau.';

/**
 * Classe une conversation (Mini-CRM) avec Gemini et retourne un statut + une note courte.
 * Retourne null si la réponse n'est pas un JSON valide.
 */
export async function classifyConversation(
  input: ClassifyConversationInput,
): Promise<ConversationClassification | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppConfigurationError('GEMINI_API_KEY est manquante côté serveur.');
  }

  const baseUrl = process.env.GEMINI_BASE_URL?.trim();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: baseUrl ? { baseUrl, timeout: 20_000 } : { timeout: 20_000 },
  });

  const transcript = input.history
    .map((message) => `${message.role === 'model' ? 'Agent' : 'Client'}: ${message.content}`)
    .join('\n');

  const model = (input.model?.trim() || getGeminiModel()).replace(/^models\//, '');
  const response = await ai.models.generateContent({
    model,
    contents: [{ role: 'user' as const, parts: [{ text: transcript }] }],
    config: {
      systemInstruction: CLASSIFY_INSTRUCTION,
      temperature: 0.2,
      maxOutputTokens: 200,
      responseMimeType: 'application/json',
    },
  });

  let text = '';
  try {
    text = response.text?.trim() ?? '';
  } catch {
    text = '';
  }
  if (!text) return null;

  // Retire un éventuel bloc markdown autour du JSON.
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```$/i, '')
    .trim();

  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]);
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const record = parsed as Record<string, unknown>;
  const status = typeof record.status === 'string' ? record.status.trim().toLowerCase() : '';
  if (!isLeadStatus(status)) return null;
  const note = typeof record.note === 'string' ? record.note.trim().slice(0, 300) : '';

  return { status, note };
}

export interface GenerateReplyFromAudioInput {
  systemPrompt: string;
  history: HistoryMessage[];
  audioBase64: string;
  mimeType: string;
  model?: string;
}

/**
 * Génère la réponse de l'agent à un message vocal envoyé directement à Gemini
 * en inlineData (audio/ogg ou le mimetype fourni).
 */
export async function generateReplyFromAudio(input: GenerateReplyFromAudioInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AppConfigurationError('GEMINI_API_KEY est manquante côté serveur.');
  }

  const baseUrl = process.env.GEMINI_BASE_URL?.trim();
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: baseUrl ? { baseUrl, timeout: 30_000 } : { timeout: 30_000 },
  });

  const contents = [
    ...input.history.map((message) => ({
      role: message.role,
      parts: [{ text: message.content }],
    })),
    {
      role: 'user' as const,
      parts: [
        {
          inlineData: {
            mimeType: input.mimeType || 'audio/ogg',
            data: input.audioBase64,
          },
        },
        { text: "Écoute ce message vocal d'un client WhatsApp et réponds-lui naturellement et directement." },
      ],
    },
  ];

  const model = (input.model?.trim() || getGeminiModel()).replace(/^models\//, '');
  const response = await ai.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction: input.systemPrompt,
      temperature: 0.7,
      maxOutputTokens: 1024,
      ...(model.startsWith('gemini-2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
    },
  });

  let text = '';
  try {
    text = response.text?.trim() ?? '';
  } catch {
    text = '';
  }

  if (!text) {
    const parts = response.candidates?.[0]?.content?.parts ?? [];
    text = parts
      .filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text)
      .join('')
      .trim();
  }

  if (!text) {
    throw new Error('Gemini a renvoyé une réponse vide.');
  }

  return text;
}
