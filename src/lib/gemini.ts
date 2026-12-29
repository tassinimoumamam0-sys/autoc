import { GoogleGenAI } from '@google/genai';
import { getGeminiModel } from './env';
import { AppConfigurationError } from './errors';
import type { HistoryMessage } from './types';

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
