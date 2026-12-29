import { NextResponse, type NextRequest, after } from 'next/server';
import { extractEvolutionIncomingMessages, processEvolutionMessage } from '@/lib/evolution-processor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ received: true });
  }

  const incomingMessages = extractEvolutionIncomingMessages(payload);

  for (const incoming of incomingMessages) {
    const run = async () => {
      try {
        await processEvolutionMessage(incoming);
      } catch (error) {
        console.error(
          '[webhook/evolution] Échec du traitement du message:',
          error instanceof Error ? error.message : 'erreur inconnue',
        );
      }
    };

    try {
      after(run);
    } catch {
      void run();
    }
  }

  return NextResponse.json({ received: true });
}
