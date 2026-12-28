import { NextResponse, type NextRequest } from 'next/server';
import { clearSessionCookie } from '@/lib/session-cookie';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  const response = NextResponse.json({ success: true });
  clearSessionCookie(response, request);
  return response;
}
