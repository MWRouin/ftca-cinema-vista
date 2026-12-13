'use client';

import { PageHeader } from '@/components/customUi/page-header';
import { PageContainer } from '@/components/customUi/page-container';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  CircleCheck,
  Copy,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Plus,
  X,
} from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { SocialLinks } from '@/components/customUi/social-links';
import { WhatsAppIcon } from '@/components/customUi/whatsapp-icon';
import { ClubMap } from '@/components/customUi/club-map';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useLocale } from '@/i18n/locale';
import { CONTACT_API_URL, sendContactMessage, type SendFailure } from '@/lib/send-contact-message';
import {
  CONTACT_ADDRESS,
  CONTACT_EMAIL,
  CONTACT_LAT,
  CONTACT_LNG,
  CONTACT_MAPS_URL,
  CONTACT_OSM_URL,
  CONTACT_PHONE,
  CONTACT_PHONE_HREF,
} from '@/lib/contact';
import {
  CONTACT_METHODS,
  MAX_CONTACTS,
  MAX_LENGTH,
  PHONE_PATTERN,
  type ContactMethod,
  type ReplyContact,
} from '@/lib/contact-message';

const CONTACT_METHOD_ICONS: Record<ContactMethod, ComponentType<SVGProps<SVGSVGElement>>> = {
  email: Mail,
  phone: Phone,
  whatsapp: WhatsAppIcon,
};

// Options of the contact-method list. The check mark (the item's first span)
// sits on the right, so the icons line up at the left edge. Radix focuses the
// selected item when the list opens, so it is tinted only on keyboard focus
// (focus-visible) or hover, not merely for being selected. Radix also focuses
// the item under the pointer, hence `!` on hover to beat `focus:`.
const CONTACT_METHOD_ITEM_CLASS =
  'gap-2 pl-2 pr-8 [&>span:first-child]:left-auto [&>span:first-child]:right-2 ' +
  'focus:bg-transparent focus:text-popover-foreground ' +
  'focus-visible:bg-accent focus-visible:text-accent-foreground ' +
  'hover:!bg-accent hover:!text-accent-foreground';

const EMPTY_FORM = {
  name: '',
  subject: '',
  contacts: [{ method: 'email', value: '' }] as ReplyContact[],
  message: '',
  // Honeypot, see the hidden field below.
  summary: '',
};

type FormStatus = { state: 'idle' | 'sending' | 'sent' } | { state: 'failed'; failure: SendFailure };

export default function Contact() {
  const { t } = useTranslation('contact');
  const { t: tCommon } = useTranslation();
  const locale = useLocale();
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [status, setStatus] = useState<FormStatus>({ state: 'idle' });
  // Counts sends, so a repeated failure re-announces its alert.
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const sentHeading = useRef<HTMLHeadingElement>(null);
  const previousState = useRef(status.state);
  // The contact row to focus once it has rendered (after adding or removing one).
  const focusContact = useRef<number | null>(null);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const updateContact = (index: number, patch: Partial<ReplyContact>) =>
    setFormData((data) => ({
      ...data,
      contacts: data.contacts.map((contact, i) => (i === index ? { ...contact, ...patch } : contact)),
    }));

  const addContact = () => {
    const { contacts } = formData;
    if (contacts.length >= MAX_CONTACTS) return;
    // Suggest a method not used yet; once all are, repeat the last row's.
    const used = contacts.map((contact) => contact.method);
    const method = CONTACT_METHODS.find((m) => !used.includes(m)) ?? contacts[contacts.length - 1].method;
    focusContact.current = formData.contacts.length;
    setFormData((data) => ({ ...data, contacts: [...data.contacts, { method, value: '' }] }));
  };

  const removeContact = (index: number) => {
    focusContact.current = index - 1;
    setFormData((data) => ({ ...data, contacts: data.contacts.filter((_, i) => i !== index) }));
  };

  useEffect(() => {
    if (focusContact.current === null) return;
    document.getElementById(`contact-${focusContact.current}`)?.focus();
    focusContact.current = null;
  }, [formData.contacts.length]);

  const methodIcon = (method: ContactMethod) => {
    const Icon = CONTACT_METHOD_ICONS[method];
    return <Icon aria-hidden className="h-4 w-4 shrink-0 text-brand" />;
  };

  // Focus follows the form: to the confirmation once sent, back to the first
  // field when the visitor starts another message.
  useEffect(() => {
    if (status.state === 'sent') sentHeading.current?.focus();
    else if (status.state === 'idle' && previousState.current === 'sent') document.getElementById('name')?.focus();
    previousState.current = status.state;
  }, [status.state]);

  // The message as the club reads it in an email, for the fallbacks below.
  const mailBody = () => {
    const { name, contacts, message } = formData;
    const details = [
      ...(name ? [`${t('form.nameLabel')}: ${name}`] : []),
      ...contacts
        .filter((contact) => contact.value)
        .map(({ method, value }) => `${t(`form.contactMethods.${method}`)}: ${value}`),
    ];
    return `${message}\n\n${details.join('\n')}`;
  };
  const mailtoHref = () =>
    `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent(mailBody())}`;

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(`${t('form.failed.subject')}: ${formData.subject}\n\n${mailBody()}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status.state === 'sending') return;
    // A build without an API address hands the message to the mail app instead.
    if (!CONTACT_API_URL) {
      window.location.href = mailtoHref();
      return;
    }
    setStatus({ state: 'sending' });
    setAttempt((n) => n + 1);
    setCopied(false);
    // The honeypot goes too: the service drops bots' messages but answers as if stored.
    const { name, subject, contacts, message, summary } = formData;
    const failure = await sendContactMessage({ name, subject, contacts, message, summary, locale });
    if (failure) {
      // Keep what the visitor wrote: they can retry, or send it another way.
      setStatus({ state: 'failed', failure });
      return;
    }
    setFormData(EMPTY_FORM);
    setStatus({ state: 'sent' });
  };

  const failureText = (failure: SendFailure) =>
    failure.reason === 'rate_limited'
      ? t('form.failed.rateLimited', { count: failure.minutes })
      : t(`form.failed.${failure.reason}`);

  return (
    <PageContainer>
        <PageHeader title={t('title')} subtitle={t('subtitle')} />

        {/* Reach us, then where to find us and how to join, with the message form last. */}
        <div className="space-y-8">
          {/* Row 1: contact details | meetings and social links */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <Card className="h-full">
              <CardHeader>
                <CardTitle as="h2" className="text-xl">{t('details.title')}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col">
                {[
                  { href: `mailto:${CONTACT_EMAIL}`, icon: Mail, label: t('details.email'), value: CONTACT_EMAIL },
                  { href: CONTACT_PHONE_HREF, icon: Phone, label: t('details.phone'), value: CONTACT_PHONE },
                  {
                    href: CONTACT_MAPS_URL,
                    icon: MapPin,
                    label: t('details.address'),
                    value: CONTACT_ADDRESS,
                    external: true,
                  },
                ].map(({ href, icon: Icon, label, value, external }) => (
                  <a
                    key={label}
                    href={href}
                    {...(external
                      ? { target: '_blank', rel: 'noopener noreferrer', 'aria-label': tCommon('a11y.viewOnMaps') }
                      : {})}
                    className="-mx-6 flex items-start gap-3 px-6 py-3 transition-colors hover:bg-muted/50"
                  >
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                    <span>
                      <span className="block font-semibold">{label}</span>
                      <span className="block break-all text-muted-foreground">{value}</span>
                    </span>
                  </a>
                ))}
              </CardContent>
            </Card>

            <div className="flex flex-col gap-8">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle as="h2" className="text-xl">{t('follow.title')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                <SocialLinks variant="chip" className="-ml-2 space-x-2" />
                <p className="text-muted-foreground">{t('follow.subtitle')}</p>
              </CardContent>
            </Card>

            <Card className="flex-1">
              <CardHeader>
                <CardTitle as="h2" className="text-xl">{t('meetings.title')}</CardTitle>
              </CardHeader>
              <CardContent>
                <h3 className="font-semibold mb-1">{t('meetings.weekly')}</h3>
                <p className="text-muted-foreground">{t('meetings.weeklyTime')}</p>
              </CardContent>
            </Card>
            </div>
          </div>

          {/* Row 2: the map | joining, then the message form */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* The map stretches to the height of the column beside it. */}
            <Card className="flex flex-col overflow-hidden">
              <ClubMap
                lat={CONTACT_LAT}
                lng={CONTACT_LNG}
                label={t('details.mapTitle')}
                recenterLabel={t('details.recenter')}
                className="min-h-80 w-full flex-1"
              />
              <div className="flex gap-3 p-4">
                <Button asChild variant="outline" className="flex-1 border-accent/30">
                  <a href={CONTACT_OSM_URL} target="_blank" rel="noopener noreferrer">
                    {t('details.openOsm')}
                    <ArrowUpRight aria-hidden />
                  </a>
                </Button>
                <Button asChild variant="outline" className="flex-1 border-accent/30">
                  <a href={CONTACT_MAPS_URL} target="_blank" rel="noopener noreferrer">
                    {t('details.openGoogleMaps')}
                    <ArrowUpRight aria-hidden />
                  </a>
                </Button>
              </div>
            </Card>

            <div className="flex flex-col gap-8">
            {/* Join Us: the accent tint marks it as the page's invitation. */}
            <Card className="flex flex-col bg-accent/10">
              <CardHeader>
                <CardTitle as="h2" className="text-2xl">{t('join.title')}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-6">
                <p className="text-muted-foreground">{t('join.text')}</p>
                {/* Membership is closed for now: the button explains it in a
                    popup. To reopen, restore the link to JOIN_FORM_URL:
                <Button asChild size="lg" className="w-full bg-accent text-accent-foreground hover:bg-accent/85">
                  <a href={JOIN_FORM_URL} target="_blank" rel="noopener noreferrer">
                    {t('join.cta')}
                  </a>
                </Button>
                */}
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="lg" className="w-full bg-accent text-accent-foreground hover:bg-accent/85">
                      {t('join.cta')}
                    </Button>
                  </DialogTrigger>
                  <DialogContent
                    closeLabel={t('a11y.close', { ns: 'common' })}
                    className="max-w-md border-accent/30 bg-card"
                  >
                    {/* The same wheat hairline as the footer's top edge. */}
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-accent to-transparent" />
                    <DialogHeader className="items-center space-y-3 text-center sm:text-center">
                      <DialogTitle className="font-display text-2xl">{t('join.closedTitle')}</DialogTitle>
                      <DialogDescription className="text-foreground/85">{t('join.closedText')}</DialogDescription>
                    </DialogHeader>
                    <SocialLinks variant="chip" className="justify-center space-x-2" />
                  </DialogContent>
                </Dialog>
              </CardContent>
            </Card>

                  {/* The message form, last */}
              <Card>
                <CardHeader>
                  <CardTitle as="h2" className="text-2xl">{t('form.title')}</CardTitle>
                  <CardDescription>{t('form.description')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {status.state === 'sent' ? (
                    <div role="status" className="flex flex-col items-center gap-3 py-10 text-center">
                      <CircleCheck aria-hidden className="h-12 w-12 text-brand" />
                      <h3 ref={sentHeading} tabIndex={-1} className="text-xl font-semibold outline-none">
                        {t('form.sent.title')}
                      </h3>
                      <p className="max-w-md text-foreground/85">{t('form.sent.text')}</p>
                      <Button
                        variant="outline"
                        className="mt-2 border-accent/30"
                        onClick={() => setStatus({ state: 'idle' })}
                      >
                        {t('form.sent.another')}
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit}>
                      {/* Disabled while sending, so nothing changes under the request. */}
                      <fieldset disabled={status.state === 'sending'} className="min-w-0 space-y-6">
                        <div className="grid gap-6 sm:grid-cols-2">
                          <div>
                            <Label htmlFor="name">{t('form.nameLabel')}</Label>
                            <Input
                              id="name"
                              name="name"
                              type="text"
                              maxLength={MAX_LENGTH.name}
                              value={formData.name}
                              onChange={handleInputChange}
                              placeholder={t('form.namePlaceholder')}
                              className="border-accent/30"
                            />
                          </div>
                          <div>
                            <Label htmlFor="subject">{t('form.subjectLabel')}</Label>
                            <Input
                              id="subject"
                              name="subject"
                              type="text"
                              required
                              maxLength={MAX_LENGTH.subject}
                              value={formData.subject}
                              onChange={handleInputChange}
                              placeholder={t('form.subjectPlaceholder')}
                              className="border-accent/30"
                            />
                          </div>
                        </div>
                        {/* Honeypot: off-screen (not display:none, which bots skip), out of
                            the tab order and hidden from screen readers. People leave it
                            empty; bots that fill every field give themselves away. */}
                        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
                          <Label htmlFor="summary">{t('form.summaryLabel')}</Label>
                          <Input
                            id="summary"
                            name="summary"
                            type="text"
                            maxLength={MAX_LENGTH.summary}
                            tabIndex={-1}
                            autoComplete="off"
                            value={formData.summary}
                            onChange={handleInputChange}
                          />
                        </div>
                        {/* One row per reply contact. The group is named by the label;
                            each input by its method ("Email"). */}
                        <div role="group" aria-labelledby="contact-label">
                          <Label id="contact-label" htmlFor="contact-0">{t('form.contactLabel')}</Label>
                          <div className="space-y-2">
                            {formData.contacts.map((contact, index) => (
                              <div key={index} className="flex gap-2">
                                <Select
                                  value={contact.method}
                                  onValueChange={(value) =>
                                    // The value's format depends on the method, so start it afresh.
                                    updateContact(index, { method: value as ContactMethod, value: '' })
                                  }
                                >
                                  <SelectTrigger
                                    aria-label={t('form.contactMethodLabel')}
                                    className="w-40 shrink-0 border-accent/30"
                                  >
                                    {/* The value is given explicitly so the prerendered HTML shows
                                        it: Radix otherwise fills the trigger only after hydration.
                                        `!flex` beats the trigger's line-clamp on its child spans. */}
                                    <span className="!flex items-center gap-2">
                                      {methodIcon(contact.method)}
                                      <SelectValue>{t(`form.contactMethods.${contact.method}`)}</SelectValue>
                                    </span>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {CONTACT_METHODS.map((method) => (
                                      <SelectItem
                                        key={method}
                                        value={method}
                                        className={CONTACT_METHOD_ITEM_CLASS}
                                        icon={methodIcon(method)}
                                      >
                                        {t(`form.contactMethods.${method}`)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                {/* Extra rows carry their remove button inside the input,
                                    so they keep the first row's width on narrow screens. */}
                                <div className="relative flex-1">
                                  <Input
                                    id={`contact-${index}`}
                                    name={`contact-${index}`}
                                    required
                                    maxLength={MAX_LENGTH.contact}
                                    aria-label={t(`form.contactMethods.${contact.method}`)}
                                    {...(contact.method === 'email'
                                      ? { type: 'email', autoComplete: 'email' }
                                      : { type: 'tel', inputMode: 'tel' as const, autoComplete: 'tel', pattern: PHONE_PATTERN })}
                                    value={contact.value}
                                    onChange={(e) => updateContact(index, { value: e.target.value })}
                                    placeholder={t(`form.contactPlaceholders.${contact.method}`)}
                                    className={cn('border-accent/30', index > 0 && 'pr-10')}
                                  />
                                  {index > 0 && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => removeContact(index)}
                                      aria-label={t('form.removeContact')}
                                      className="absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2 text-muted-foreground"
                                    >
                                      <X aria-hidden />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                          {formData.contacts.length < MAX_CONTACTS && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={addContact}
                              className="mt-2 -ml-2 h-8 px-2 text-brand"
                            >
                              <Plus aria-hidden />
                              {t('form.addContact')}
                            </Button>
                          )}
                        </div>
                        <div>
                          <Label htmlFor="message">{t('form.messageLabel')}</Label>
                          <Textarea
                            id="message"
                            name="message"
                            required
                            maxLength={MAX_LENGTH.message}
                            value={formData.message}
                            onChange={handleInputChange}
                            placeholder={t('form.messagePlaceholder')}
                            className="border-accent/30"
                            rows={6}
                          />
                        </div>
                        {status.state === 'failed' && (
                          <div key={attempt} role="alert" className="space-y-3 rounded-md border border-destructive/40 p-4">
                            <p className="flex items-start gap-2 font-medium">
                              <CircleAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                              {failureText(status.failure)}
                            </p>
                            <p className="text-sm text-foreground/85">
                              {t('form.failed.alternatives')}{' '}
                              <a
                                href={`mailto:${CONTACT_EMAIL}`}
                                className="whitespace-nowrap text-brand underline-offset-4 hover:underline"
                              >
                                {CONTACT_EMAIL}
                              </a>
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button asChild variant="outline" size="sm" className="border-accent/30">
                                <a href={mailtoHref()}>
                                  <Mail aria-hidden />
                                  {t('form.failed.email')}
                                </a>
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="border-accent/30"
                                onClick={copyMessage}
                              >
                                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                                {copied ? t('form.failed.copied') : t('form.failed.copy')}
                              </Button>
                            </div>
                          </div>
                        )}
                        <Button type="submit" className="w-full" size="lg">
                          {status.state === 'sending' ? (
                            <>
                              <LoaderCircle aria-hidden className="animate-spin" />
                              {t('form.sending')}
                            </>
                          ) : status.state === 'failed' ? (
                            t('form.failed.retry')
                          ) : (
                            t('form.submit')
                          )}
                        </Button>
                      </fieldset>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

        </div>
    </PageContainer>
  );
}
