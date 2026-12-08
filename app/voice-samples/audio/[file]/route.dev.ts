import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_DIR } from '../../samples';

// Dev-only: serves generated sample clips from the git-ignored tmp folder.
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (process.env.NODE_ENV !== 'development' || !/^[a-z0-9_-]+\.mp3$/i.test(file)) return new Response('Not found', { status: 404 });
  const full = path.join(SAMPLE_DIR, file);
  if (!fs.existsSync(full)) return new Response('Not found', { status: 404 });
  return new Response(fs.readFileSync(full), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
}
