const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const projectTypes = new Set(['', 'Full-stack development', 'AI agents & RAG', 'Automation & integrations', 'Something else']);

export function createMemoryRateLimiter({
  limit = 5,
  ttlMs = 10 * 60 * 1000,
  maxEntries = 2000,
  sweepIntervalMs = 60 * 1000,
} = {}) {
  const entries = new Map();
  let nextSweepAt = 0;

  const sweep = now => {
    if (now < nextSweepAt && entries.size < maxEntries) return;
    for (const [key, entry] of entries) {
      if (entry.expiresAt <= now) entries.delete(key);
    }
    nextSweepAt = now + sweepIntervalMs;
  };

  return {
    consume(key, now = Date.now()) {
      if (!key) return { limited: false, retryAfter: 0 };
      sweep(now);

      const current = entries.get(key);
      if (!current || current.expiresAt <= now) {
        if (current) entries.delete(key);
        // Map preserves insertion order, so evict the oldest windows first.
        while (entries.size >= maxEntries) entries.delete(entries.keys().next().value);
        entries.set(key, { count: 1, expiresAt: now + ttlMs });
        return { limited: false, retryAfter: 0 };
      }

      const retryAfter = Math.max(1, Math.ceil((current.expiresAt - now) / 1000));
      if (current.count >= limit) return { limited: true, retryAfter };
      current.count += 1;
      return { limited: false, retryAfter: 0 };
    },
    get size() { return entries.size; },
    reset() {
      entries.clear();
      nextSweepAt = 0;
    },
  };
}

const contactRateLimiter = createMemoryRateLimiter();

const json = (data, status = 200, headers = {}) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store', ...headers },
});
const clean = value => typeof value === 'string' ? value.trim() : '';
const escapeHtml = value => value.replace(/[&<>'"]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
})[character]);

function allowedOrigins(request, env) {
  const origins = new Set([new URL(request.url).origin]);
  for (const entry of (env.CONTACT_ALLOWED_ORIGINS || '').split(',')) {
    const candidate = entry.trim();
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.protocol === 'https:' && url.origin === candidate.replace(/\/$/, '')) origins.add(url.origin);
    } catch {}
  }
  return origins;
}

function clientIp(request) {
  return request.headers.get('cf-connecting-ip')
    || request.headers.get('x-real-ip')
    || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || '';
}

export async function handleContact(request, env, send = fetch) {
  if (request.method !== 'POST') return json({ error: 'Use the contact form to send a message.' }, 405, { Allow: 'POST' });

  const origin = request.headers.get('origin');
  if (!origin || !allowedOrigins(request, env).has(origin)) return json({ error: 'Please submit the form from this website.' }, 403);
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) return json({ error: 'Invalid request format.' }, 415);
  if (Number(request.headers.get('content-length') || 0) > 16000) return json({ error: 'Your message is too long.' }, 413);

  let data;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return json({ error: 'Your message is too long.' }, 413);
    data = JSON.parse(raw);
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'Invalid request.' }, 400);

  // Return success for the honeypot so automated senders cannot tune around it.
  if (clean(data.website)) return json({ ok: true });

  const name = clean(data.name);
  const email = clean(data.email).toLowerCase();
  const company = clean(data.company);
  const message = clean(data.message);
  const projectType = clean(data.projectType);
  if (
    name.length < 2 || name.length > 100 || /[\r\n]/.test(name)
    || email.length > 254 || !emailPattern.test(email)
    || company.length > 120 || /[\r\n]/.test(company)
    || message.length < 20 || message.length > 5000
    || !projectTypes.has(projectType)
  ) return json({ error: 'Please check your name, email, project type, and message before sending.' }, 400);

  if (!env.SENDGRID_API_KEY || !emailPattern.test(env.SENDGRID_FROM_EMAIL || '') || !emailPattern.test(env.CONTACT_TO_EMAIL || '')) {
    return json({ error: 'The contact form is not connected yet. Please email me directly.' }, 503);
  }

  const rateLimit = contactRateLimiter.consume(clientIp(request));
  if (rateLimit.limited) return json(
    { error: 'Too many messages. Please wait before trying again.' },
    429,
    { 'Retry-After': String(rateLimit.retryAfter) },
  );

  const receivedAt = new Date().toISOString();
  const plainText = [
    `Name: ${name}`,
    `Email: ${email}`,
    `Company: ${company || 'Not specified'}`,
    `Project: ${projectType || 'Not specified'}`,
    `Received: ${receivedAt}`,
    '', message,
  ].join('\n');
  const html = `<h2>New portfolio enquiry</h2>
    <p><strong>Name:</strong> ${escapeHtml(name)}<br>
    <strong>Email:</strong> ${escapeHtml(email)}<br>
    <strong>Company:</strong> ${escapeHtml(company || 'Not specified')}<br>
    <strong>Project:</strong> ${escapeHtml(projectType || 'Not specified')}<br>
    <strong>Received:</strong> ${escapeHtml(receivedAt)}</p>
    <hr><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`;

  try {
    const response = await send('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        personalizations: [{ to: [{ email: env.CONTACT_TO_EMAIL }] }],
        from: { email: env.SENDGRID_FROM_EMAIL, name: 'Priyansh Portfolio' },
        reply_to: { email, name },
        subject: `Portfolio enquiry: ${projectType || 'New project'}`,
        content: [{ type: 'text/plain', value: plainText }, { type: 'text/html', value: html }],
      }),
    });
    if (response.status !== 202) return json({ error: 'The message could not be sent. Please try again or email me directly.' }, 502);
    return json({ ok: true });
  } catch {
    return json({ error: 'The email service is unavailable. Please try again or email me directly.' }, 502);
  }
}
