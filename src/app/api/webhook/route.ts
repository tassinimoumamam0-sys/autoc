import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest, after } from 'next/server';
import { getWebhookVerifyToken } from '@/lib/env';
import { extractIncomingTextMessages, processIncomingTextMessage } from '@/lib/webhook-processor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function tokensMatch(received: string, expected: string): boolean {
  if (!expected) return false;
  const a = Buffer.from(received, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Vérification du webhook par Meta (GET). */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mode = params.get('hub.mode');
  const verifyToken = params.get('hub.verify_token') ?? '';
  const challenge = params.get('hub.challenge') ?? '';

  if (mode === 'subscribe' && tokensMatch(verifyToken, getWebhookVerifyToken())) {
    return new Response(challenge, {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  return new Response('Forbidden', {
    status: 403,
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  });
}

/** Réception des événements Cloud API WhatsApp (POST). Répond toujours 200 très vite. */
export async function POST(request: NextRequest) {
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ received: true });
  }

  // Seuls les messages texte sont planifiés ; statuts et médias sont ignorés immédiatement.
  const incomingMessages = extractIncomingTextMessages(payload);

  for (const incoming of incomingMessages) {
    const run = async () => {
      try {
        await processIncomingTextMessage(incoming);
      } catch (error) {
        console.error(
          '[webhook] Échec du traitement du message:',
          error instanceof Error ? error.message : 'erreur inconnue',
        );
      }
    };

    try {
      // Traitement en arrière-plan : la réponse HTTP part immédiatement vers Meta.
      after(run);
    } catch {
      void run();
    }
  }

  return NextResponse.json({ received: true });
}
