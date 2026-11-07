import { handleContact } from '@/server/contact.mjs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleContact(request, process.env);
}

export function GET() {
  return Response.json(
    { error: 'Use the contact form to send a message.' },
    { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } },
  );
}
