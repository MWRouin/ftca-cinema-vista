import type { ContactMessage } from './contact-message';

/** The contact API (`server/`), from `.env.production` / `.env.development`.
 *  Inlined at build time; when unset, the form hands messages to the mail app. */
export const CONTACT_API_URL = process.env.NEXT_PUBLIC_API_URL;

const TIMEOUT_MS = 15_000;

export type SendFailure =
  /** Network error, timeout, or the service or its database down. */
  | { reason: 'unavailable' }
  /** Too many messages from this connection; `minutes` until it may send again. */
  | { reason: 'rate_limited'; minutes: number }
  /** Refused as invalid (400) or too large (413): the form's own checks should prevent it. */
  | { reason: 'invalid' };

/** Posts a message to the contact API. Resolves to null once it is stored. */
export async function sendContactMessage(message: ContactMessage): Promise<SendFailure | null> {
  try {
    const response = await fetch(`${CONTACT_API_URL}/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(message),
      // Older browsers lack AbortSignal.timeout: they wait for the network instead.
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TIMEOUT_MS) : undefined,
    });
    if (response.ok) return null;
    if (response.status === 429) {
      const seconds = Number(response.headers.get('retry-after')) || 600;
      return { reason: 'rate_limited', minutes: Math.max(1, Math.ceil(seconds / 60)) };
    }
    if (response.status === 400 || response.status === 413) return { reason: 'invalid' };
    return { reason: 'unavailable' };
  } catch {
    return { reason: 'unavailable' };
  }
}
