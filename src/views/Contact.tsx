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
import { Mail, Phone, MapPin, ArrowUpRight } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';
import { SocialLinks } from '@/components/customUi/social-links';
import { WhatsAppIcon } from '@/components/customUi/whatsapp-icon';
import { ClubMap } from '@/components/customUi/club-map';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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

// How the visitor wants to be answered. The value lands in `contact`.
const CONTACT_METHODS = ['email', 'phone', 'whatsapp'] as const;
type ContactMethod = (typeof CONTACT_METHODS)[number];

const CONTACT_METHOD_ICONS: Record<ContactMethod, ComponentType<SVGProps<SVGSVGElement>>> = {
  email: Mail,
  phone: Phone,
  whatsapp: WhatsAppIcon,
};

// A phone or WhatsApp number: digits with an optional leading +, spaces, dashes or brackets.
const PHONE_PATTERN = String.raw`\+?[0-9\s\-\(\)]{8,20}`;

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
  contactMethod: 'email' as ContactMethod,
  contact: '',
  message: '',
  // Honeypot, see the hidden field below.
  summary: '',
};

export default function Contact() {
  const { t } = useTranslation('contact');
  const { t: tCommon } = useTranslation();
  const [formData, setFormData] = useState(EMPTY_FORM);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const methodIcon = (method: ContactMethod) => {
    const Icon = CONTACT_METHOD_ICONS[method];
    return <Icon aria-hidden className="h-4 w-4 shrink-0 text-brand" />;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Only bots fill the honeypot: drop the message without a word.
    if (formData.summary) {
      setFormData(EMPTY_FORM);
      return;
    }
    // No backend: hand the message over to the visitor's mail app.
    const { name, subject, contactMethod, contact, message } = formData;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(`${message}\n\nName: ${name}\nReply by ${contactMethod}: ${contact}`)}`;
    setFormData(EMPTY_FORM);
  };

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
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid gap-6 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="name">{t('form.nameLabel')}</Label>
                        <Input
                          id="name"
                          name="name"
                          type="text"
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
                        tabIndex={-1}
                        autoComplete="off"
                        value={formData.summary}
                        onChange={handleInputChange}
                      />
                    </div>
                    <div>
                      <Label htmlFor="contact">{t('form.contactLabel')}</Label>
                      <div className="flex gap-2">
                        <Select
                          value={formData.contactMethod}
                          onValueChange={(value) =>
                            // The value's format depends on the method, so start it afresh.
                            setFormData({ ...formData, contactMethod: value as ContactMethod, contact: '' })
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
                              {methodIcon(formData.contactMethod)}
                              <SelectValue>{t(`form.contactMethods.${formData.contactMethod}`)}</SelectValue>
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
                        <Input
                          id="contact"
                          name="contact"
                          required
                          {...(formData.contactMethod === 'email'
                            ? { type: 'email', autoComplete: 'email' }
                            : { type: 'tel', inputMode: 'tel' as const, autoComplete: 'tel', pattern: PHONE_PATTERN })}
                          value={formData.contact}
                          onChange={handleInputChange}
                          placeholder={t(`form.contactPlaceholders.${formData.contactMethod}`)}
                          className="border-accent/30"
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="message">{t('form.messageLabel')}</Label>
                      <Textarea
                        id="message"
                        name="message"
                        required
                        value={formData.message}
                        onChange={handleInputChange}
                        placeholder={t('form.messagePlaceholder')}
                        className="border-accent/30"
                        rows={6}
                      />
                    </div>
                    <Button type="submit" className="w-full" size="lg">
                      {t('form.submit')}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>

        </div>
    </PageContainer>
  );
}
