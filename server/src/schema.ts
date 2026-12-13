// Validation of POST /messages, built from the rules the form uses
// (src/lib/contact-message.ts), so the two can't drift apart.
import { z } from 'zod';
import { SUPPORTED_LOCALES } from '../../src/i18n/config';
import {
  CONTACT_METHODS,
  EMAIL_REGEX,
  MAX_CONTACTS,
  MAX_LENGTH,
  PHONE_REGEX,
  type ContactMessage,
} from '../../src/lib/contact-message';

const replyContact = z
  .object({
    method: z.enum(CONTACT_METHODS),
    value: z.string().trim().min(1).max(MAX_LENGTH.contact),
  })
  .refine((contact) => (contact.method === 'email' ? EMAIL_REGEX : PHONE_REGEX).test(contact.value), {
    message: 'Invalid format for this contact method',
    path: ['value'],
  });

export const contactMessageSchema = z.object({
  name: z.string().trim().max(MAX_LENGTH.name).optional(),
  subject: z.string().trim().min(1).max(MAX_LENGTH.subject),
  message: z.string().trim().min(1).max(MAX_LENGTH.message),
  contacts: z.array(replyContact).min(1).max(MAX_CONTACTS),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
  summary: z.string().max(MAX_LENGTH.summary).optional(),
}) satisfies z.ZodType<ContactMessage>;
