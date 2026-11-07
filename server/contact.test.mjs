import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryRateLimiter, handleContact } from './contact.mjs';

const env = {
  SENDGRID_API_KEY: 'test-only',
  SENDGRID_FROM_EMAIL: 'sender@example.com',
  CONTACT_TO_EMAIL: 'owner@example.com',
};
const data = {
  name: 'Test Person',
  email: 'Visitor@Example.com',
  company: 'Example <Studio>',
  message: 'I would like to discuss a new portfolio project.',
  projectType: 'Full-stack development',
};
function request(body = data, origin = 'https://portfolio.example', headers = {}) {
  return new Request('https://portfolio.example/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin, ...headers },
    body: JSON.stringify(body),
  });
}

test('rejects invalid input, unknown project types, and foreign origins', async () => {
  const noSend = () => assert.fail('must not send');
  assert.equal((await handleContact(request({ ...data, email: 'bad' }), env, noSend)).status, 400);
  assert.equal((await handleContact(request({ ...data, projectType: 'Injected\r\nBcc' }), env, noSend)).status, 400);
  assert.equal((await handleContact(request(data, 'https://other.example'), env, noSend)).status, 403);
});

test('accepts configured HTTPS origins', async () => {
  const response = await handleContact(
    request(data, 'https://www.priyanshbuilds.com'),
    { ...env, CONTACT_ALLOWED_ORIGINS: 'https://www.priyanshbuilds.com' },
    async () => new Response(null, { status: 202 }),
  );
  assert.equal(response.status, 200);
});

test('silently accepts honeypot spam without sending', async () => {
  const response = await handleContact(request({ ...data, website: 'spam.example' }), env, () => assert.fail('must not send'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});

test('missing credentials returns an honest unavailable state', async () => {
  assert.equal((await handleContact(request(), {}, () => assert.fail('must not send'))).status, 503);
});

test('uses fixed recipient, verified sender, safe HTML, and visitor reply-to', async () => {
  let payload;
  const response = await handleContact(request({ ...data, to: 'attacker@example.com' }), env, async (url, options) => {
    assert.equal(url, 'https://api.sendgrid.com/v3/mail/send');
    payload = JSON.parse(options.body);
    return new Response(null, { status: 202 });
  });
  assert.equal(response.status, 200);
  assert.equal(payload.personalizations[0].to[0].email, 'owner@example.com');
  assert.equal(payload.from.email, 'sender@example.com');
  assert.equal(payload.reply_to.email, 'visitor@example.com');
  assert.match(payload.content[0].value, /Company: Example <Studio>/);
  assert.match(payload.content[1].value, /Example &lt;Studio&gt;/);
  assert.doesNotMatch(payload.content[1].value, /Example <Studio>/);
});

test('provider failure does not report success or expose provider details', async () => {
  const response = await handleContact(request(), env, async () => new Response('secret provider detail', { status: 403 }));
  assert.equal(response.status, 502);
  assert.ok(!(await response.text()).includes('secret'));
});

test('memory rate limiter returns the remaining TTL and resets expired windows', () => {
  const limiter = createMemoryRateLimiter({ limit: 2, ttlMs: 10_000, maxEntries: 10, sweepIntervalMs: 1_000 });
  assert.deepEqual(limiter.consume('client-a', 1_000), { limited: false, retryAfter: 0 });
  assert.deepEqual(limiter.consume('client-a', 2_000), { limited: false, retryAfter: 0 });
  assert.deepEqual(limiter.consume('client-a', 2_500), { limited: true, retryAfter: 9 });
  assert.deepEqual(limiter.consume('client-a', 11_000), { limited: false, retryAfter: 0 });
  assert.equal(limiter.size, 1);
});

test('memory rate limiter evicts old entries and never exceeds its RAM bound', () => {
  const limiter = createMemoryRateLimiter({ limit: 1, ttlMs: 60_000, maxEntries: 3, sweepIntervalMs: 60_000 });
  limiter.consume('client-a', 1);
  limiter.consume('client-b', 2);
  limiter.consume('client-c', 3);
  limiter.consume('client-d', 4);
  assert.equal(limiter.size, 3);
  // client-a was the oldest entry and must have been evicted.
  assert.deepEqual(limiter.consume('client-a', 5), { limited: false, retryAfter: 0 });
  assert.equal(limiter.size, 3);

  limiter.reset();
  assert.equal(limiter.size, 0);
});
