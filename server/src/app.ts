import { isIPv6 } from 'node:net';
import { getConnInfo } from '@hono/node-server/conninfo';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { expandIPv6 } from 'hono/utils/ipaddr';
import { rateLimiter } from 'hono-rate-limiter';
import type { Config } from './config';
import type { Database } from './db';
import { contactMessages } from './db/schema';
import { contactMessageSchema } from './schema';

export function createApp(config: Config, { db, sql }: Database) {
  // The client's IP, for the rate limit. Behind the reverse proxy every request
  // comes from the proxy, which appends the real IP to X-Forwarded-For; the
  // last entry is the one it added (earlier ones are whatever the client sent).
  // An IPv6 connection gets a whole /64 network to pick addresses from, so only
  // that part (the first four groups) identifies the client.
  const clientIp = (c: Context) => {
    const forwarded = config.trustProxy ? c.req.header('x-forwarded-for') : undefined;
    const address = forwarded?.split(',').at(-1)?.trim() || getConnInfo(c).remote.address || 'unknown';
    const ip = address.toLowerCase().replace(/^::ffff:(?=\d+\.)/, ''); // IPv4 written as IPv6
    return isIPv6(ip) ? expandIPv6(ip).split(':').slice(0, 4).join(':') : ip;
  };
  const clientBrowser = (c: Context) => `${clientIp(c)} ${(c.req.header('user-agent') ?? '').slice(0, 256)}`;

  const rateLimit = (limit: number, keyGenerator: (c: Context) => string) =>
    rateLimiter({
      windowMs: config.rateLimit.windowMs,
      limit,
      keyGenerator,
      standardHeaders: 'draft-7',
      handler: (c) => c.json({ error: 'rate_limited' }, 429),
    });

  const app = new Hono();
  app.use(logger());

  // Before the routes, so preflights are answered and every response below,
  // refusals included, carries the CORS headers the browser needs to read it.
  // Retry-After is exposed so the form can say when to try again after a 429.
  app.use(
    '/messages',
    cors({ origin: config.corsOrigins, allowMethods: ['POST'], exposeHeaders: ['Retry-After'], maxAge: 86400 }),
  );

  app.post(
    '/messages',
    // Counted before the body is read, so invalid and oversized requests count too.
    // People on one network (a café's Wi-Fi, a carrier's shared address) share an
    // IP, so each browser (IP and User-Agent) gets its own allowance. The client
    // chooses its User-Agent, so the whole IP also has a higher ceiling that
    // changing it can't get around; checked first, so a blocked IP adds no keys.
    rateLimit(config.rateLimit.perIp, clientIp),
    rateLimit(config.rateLimit.perBrowser, clientBrowser),
    bodyLimit({ maxSize: config.maxBodyBytes, onError: (c) => c.json({ error: 'too_large' }, 413) }),
    async (c) => {
      const body = await c.req.json().catch(() => null);
      const parsed = contactMessageSchema.safeParse(body);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
        return c.json({ error: 'invalid', issues }, 400);
      }

      const { summary, name, ...message } = parsed.data;
      if (summary) {
        // Honeypot filled: a bot. Answer as if stored so it has nothing to adapt to.
        console.info('honeypot filled, message dropped');
        return c.body(null, 204);
      }

      try {
        await db.insert(contactMessages).values({ ...message, name: name || null });
      } catch (error) {
        console.error('message not stored:', error);
        return c.json({ error: 'unavailable' }, 503);
      }
      console.info(`message stored (${message.contacts.map((contact) => contact.method).join(', ')})`);
      return c.body(null, 204);
    },
  );

  app.get('/health', async (c) => {
    try {
      await sql`select 1`;
      return c.json({ status: 'ok' });
    } catch (error) {
      console.error('health check failed:', error);
      return c.json({ status: 'error' }, 503);
    }
  });

  return app;
}
