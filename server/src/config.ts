// Settings, read from the environment (see .env.example).

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

function integer(name: string, fallback: number): number {
  const value = process.env[name];
  if (!value) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${name} must be a positive integer`);
  return parsed;
}

export function loadConfig() {
  return {
    databaseUrl: required('DATABASE_URL'),
    port: integer('PORT', 8000),
    /** Site origins allowed to post from a browser, comma-separated. */
    corsOrigins: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    /** Behind a reverse proxy, the client IP is the last X-Forwarded-For entry. */
    trustProxy: process.env.TRUST_PROXY === 'true',
    rateLimit: {
      /** Messages per browser (IP and User-Agent) per window. */
      perBrowser: integer('RATE_LIMIT_BROWSER_COUNT', 5),
      /** Messages per IP per window, all its browsers together. */
      perIp: integer('RATE_LIMIT_IP_COUNT', 20),
      windowMs: integer('RATE_LIMIT_WINDOW_SECONDS', 600) * 1000,
    },
    /** Room for every message the form allows (about 7,000 characters), even at 4 bytes each. */
    maxBodyBytes: integer('MAX_BODY_BYTES', 32 * 1024),
  };
}

export type Config = ReturnType<typeof loadConfig>;
