import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Check, CheckCircle2, Copy, Download, Palette, Share2, Sparkles } from 'lucide-react';
import { INVITATION_TEMPLATES } from '../data/seedData';
import { usePingvite } from '../context/PingviteContext';
import { Underlined } from '../components/BrushStroke';
import { InvitationCard, describeSeats, getTextOn } from '../components/InvitationCard';
import type { InvitationTemplate } from '../types/pingvite';
import { formatEventDate } from '../lib/format';
import { Select } from '../components/Select';

const PALETTE_SWATCHES = [
  { name: 'Vibrant Tangerine', hex: '#fb6107', textOnBg: '#FFFFFF' },
  { name: 'Warm Amber', hex: '#fbb02d', textOnBg: '#000000' },
  { name: 'Sunburst Yellow', hex: '#f3de2c', textOnBg: '#000000' },
  { name: 'Fresh Lime', hex: '#7cb518', textOnBg: '#000000' },
  { name: 'Deep Olive', hex: '#5c8001', textOnBg: '#FFFFFF' },
];

export const InvitationBuilderPage: React.FC = () => {
  const { events, invitations, saveInvitation } = usePingvite();
  // Older share links pointed here with ?invite=.
  const [searchParams] = useSearchParams();
  const legacyInvite = searchParams.get('invite');
  // "Create invite for friends" on an event page opens the studio linked to that event.
  const eventParam = searchParams.get('event');
  const linkedFromParam = useRef(false);

  const [selectedTemplate, setSelectedTemplate] = useState<InvitationTemplate>(
    INVITATION_TEMPLATES[0]
  );
  const [linkedEventId, setLinkedEventId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState(INVITATION_TEMPLATES[0].defaultTitle);
  const [customMessage, setCustomMessage] = useState(INVITATION_TEMPLATES[0].defaultMessage);
  const [eventDateText, setEventDateText] = useState(INVITATION_TEMPLATES[0].defaultDateText);
  const [venueText, setVenueText] = useState(INVITATION_TEMPLATES[0].defaultVenueText);
  const [accentColor, setAccentColor] = useState(INVITATION_TEMPLATES[0].suggestedAccent);
  const [rsvpEnabled, setRsvpEnabled] = useState(true);
  const [previewRsvpSent, setPreviewRsvpSent] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [savedShareSlug, setSavedShareSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const qrRef = useRef<HTMLDivElement>(null);
  const linkedEvent = linkedEventId ? events.find((e) => e.id === linkedEventId) : undefined;

  const handleSelectTemplate = (tpl: InvitationTemplate) => {
    setSelectedTemplate(tpl);
    if (!linkedEventId) {
      setCustomTitle(tpl.defaultTitle);
      setCustomMessage(tpl.defaultMessage);
      setEventDateText(tpl.defaultDateText);
      setVenueText(tpl.defaultVenueText);
    }
    setAccentColor(tpl.suggestedAccent);
    setSavedShareSlug(null);
  };

  const handleLinkEvent = (eventId: string) => {
    setLinkedEventId(eventId);
    const ev = events.find((e) => e.id === eventId);
    if (ev) {
      const dt = formatEventDate(ev.startTime, ev.country);
      setCustomTitle(ev.title);
      setCustomMessage(ev.description);
      setEventDateText(`${dt.fullDate} · ${dt.timeStr} ${dt.zoneLabel}`.trim());
      setVenueText(`${ev.venue}, ${ev.city}`);
    }
  };

  useEffect(() => {
    if (!eventParam || linkedFromParam.current) return;
    if (!events.some((e) => e.id === eventParam)) return;
    linkedFromParam.current = true;
    handleLinkEvent(eventParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventParam, events]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const saved = await saveInvitation({
        eventId: linkedEventId || null,
        templateId: selectedTemplate.id,
        customTitle,
        customMessage,
        eventDateText,
        venueText,
        accentColor,
        rsvpEnabled,
      });
      setSavedShareSlug(saved.shareSlug);
    } finally {
      setIsSaving(false);
    }
  };

  const shareUrl = savedShareSlug
    ? `${window.location.origin}/invite/${savedShareSlug}`
    : window.location.href;
  // The printed card's QR code opens the invitation, or the event until it is saved.
  const qrTarget = savedShareSlug
    ? shareUrl
    : linkedEvent
      ? `${window.location.origin}/events/${linkedEvent.slug}`
      : '';

  const handleCopyShareLink = () => {
    navigator.clipboard?.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleDownloadCard = () => {
    const esc = (text: string) =>
      text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // Shortens to whole words so the card never cuts one in half.
    const clip = (text: string, max: number) =>
      text.length <= max ? text : text.slice(0, max).replace(/\s+\S*$/, '') + '…';
    const textOn = getTextOn(accentColor);
    const qrSvg = qrTarget ? qrRef.current?.querySelector('svg') : null;
    const qrBlock = qrSvg
      ? `<rect x="682" y="300" width="170" height="210" rx="20" fill="#F9F8F6"/>
        <svg x="701" y="316" width="132" height="132" viewBox="${qrSvg.getAttribute('viewBox')}">${qrSvg.innerHTML}</svg>
        <text x="767" y="482" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="13" font-weight="800" fill="#000000">${savedShareSlug ? (linkedEvent ? 'Scan to book' : 'Scan to RSVP') : 'Scan for tickets'}</text>`
      : '';
    const seats = linkedEvent ? describeSeats(linkedEvent) : null;
    const seatsLine = seats
      ? `<text x="48" y="430" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="800" fill="#c24700">${esc(seats.price)}</text>`
      : '';
    const svgContent = `
      <svg xmlns="http://www.w3.org/2000/svg" width="900" height="560" viewBox="0 0 900 560">
        <rect width="900" height="560" rx="32" fill="#FFFFFF" stroke="${accentColor}" stroke-width="14"/>
        <rect x="48" y="48" width="180" height="36" rx="18" fill="${accentColor}"/>
        <text x="138" y="72" text-anchor="middle" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="14" font-weight="800" fill="${textOn}">${esc(selectedTemplate.name.toUpperCase())}</text>
        <text x="48" y="150" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="40" font-weight="800" fill="#000000">${esc(clip(customTitle, 34))}</text>
        <text x="48" y="210" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" fill="#333333">${esc(clip(customMessage, 72))}</text>
        <text x="48" y="340" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#000000">Date: ${esc(clip(eventDateText, 52))}</text>
        <text x="48" y="382" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="20" font-weight="700" fill="#000000">Venue: ${esc(clip(venueText, 52))}</text>
        ${seatsLine}
        ${qrBlock}
        <text x="48" y="505" font-family="Plus Jakarta Sans, Arial, sans-serif" font-size="16" font-weight="800" fill="#5c8001">Powered by Pingvite · pingvite.in</text>
      </svg>
    `.trim();
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pingvite-invite-${selectedTemplate.id}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (legacyInvite) return <Navigate to={`/invite/${encodeURIComponent(legacyInvite)}`} replace />;

  return (
    <div className="min-h-screen bg-cream py-10 text-black">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Top Intro */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3de2c] px-3.5 py-1 text-xs font-extrabold text-ink">
              <Palette className="h-3.5 w-3.5" />
              Invitation Studio
            </span>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
              Design & Share Sunlit <Underlined>Invitations</Underlined>
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm text-black/70">
              Pick a curated template, customize every line, switch Pingvite brand accents, and
              share an instant RSVP link with your guests.
            </p>
          </div>
        </div>

        {/* Template Selector Strip */}
        <div className="mt-7">
          <div className="mb-3 text-xs font-extrabold uppercase tracking-wider text-black/55">
            1. Choose a Template
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {INVITATION_TEMPLATES.map((tpl) => {
              const active = tpl.id === selectedTemplate.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`rounded-[20px] border p-4 text-left transition ${
                    active
                      ? 'border-[#7cb518] bg-white shadow-editorial ring-2 ring-[#7cb518]/25'
                      : 'border-black/10 bg-white/80 hover:border-black/30 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-3 w-8 rounded-full"
                      style={{ backgroundColor: tpl.suggestedAccent }}
                    />
                    {active && <Check className="h-4 w-4 text-olive" />}
                  </div>
                  <div className="mt-3 text-sm font-extrabold text-black">{tpl.name}</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-olive">
                    {tpl.categoryTag}
                  </div>
                  <div className="mt-1 text-xs text-black/60">{tpl.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Studio Split: Customizer + Live Preview */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Panel: Customization Controls */}
          <div className="lg:col-span-5">
            <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial space-y-5">
              <div className="text-sm font-extrabold text-black">2. Customize Details</div>

              <div>
                <label htmlFor="invite-event" className="mb-1.5 block text-xs font-bold text-black/70">
                  Link to an Existing Event (optional)
                </label>
                <Select
                  id="invite-event"
                  value={linkedEventId}
                  onChange={handleLinkEvent}
                  options={[
                    {
                      value: '',
                      label: 'Custom standalone invitation',
                      hint: 'Write your own details',
                    },
                    ...events.map((ev) => ({
                      value: ev.id,
                      label: ev.title,
                      hint: `${ev.city} · ${formatEventDate(ev.startTime).fullDate}`,
                    })),
                  ]}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-black/70">Event Title</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm font-semibold text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-black/70">
                  Invitation Message
                </label>
                <textarea
                  rows={3}
                  value={customMessage}
                  onChange={(e) => setCustomMessage(e.target.value)}
                  className="w-full rounded-xl border border-black/15 px-3.5 py-2.5 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-black/70">
                    Date & Time
                  </label>
                  <input
                    type="text"
                    value={eventDateText}
                    onChange={(e) => setEventDateText(e.target.value)}
                    className="w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-black/70">Venue</label>
                  <input
                    type="text"
                    value={venueText}
                    onChange={(e) => setVenueText(e.target.value)}
                    className="w-full rounded-xl border border-black/15 px-3.5 py-2 text-sm text-black focus:border-[#fb6107] focus:outline-none"
                  />
                </div>
              </div>

              {/* Accent Color Picker */}
              <div>
                <label className="mb-2 block text-xs font-bold text-black/70">
                  Pingvite Accent Palette
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PALETTE_SWATCHES.map((swatch) => {
                    const active = accentColor === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setAccentColor(swatch.hex)}
                        title={swatch.name}
                        aria-label={swatch.name}
                        className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                          active ? 'scale-110 border-black shadow-md' : 'border-black/15'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {active && <Check className="h-4 w-4" style={{ color: swatch.textOnBg }} />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggle RSVP */}
              <div className="flex items-center justify-between rounded-2xl bg-cream p-3.5">
                <div>
                  <div className="text-sm font-extrabold text-black">Include RSVP Button</div>
                  <div className="text-xs text-black/60">
                    Let guests confirm attendance in 1 tap
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rsvpEnabled}
                  onClick={() => setRsvpEnabled((v) => !v)}
                  className={`relative h-7 w-12 rounded-full transition ${
                    rsvpEnabled ? 'bg-[#7cb518]' : 'bg-black/20'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
                      rsvpEnabled ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-snow shadow-md hover:bg-[#e15403] disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {isSaving ? 'Saving...' : 'Save & Generate Share Link'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-4 py-3 text-xs font-extrabold text-black hover:border-[#fb6107]"
                >
                  <Download className="h-4 w-4" />
                  Download
                </button>
              </div>

              {savedShareSlug && (
                <div className="rounded-2xl border border-[#7cb518]/40 bg-[#7cb518]/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-olive">
                    <CheckCircle2 className="h-4 w-4" />
                    Invitation Saved & Ready to Share!
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      className="w-full rounded-lg border border-black/10 bg-white px-2.5 py-1.5 text-xs font-mono text-black"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-black px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedLink ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Live Interactive Preview Card */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-black/55">
                Live Invitation Preview · {selectedTemplate.name}
              </span>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:border-[#fb6107]"
              >
                <Share2 className="h-3.5 w-3.5" />
                {copiedLink ? 'Link Copied!' : 'Copy Preview Link'}
              </button>
            </div>

            <InvitationCard
              ref={cardRef}
              templateName={selectedTemplate.name}
              italicTitle={selectedTemplate.layout === 'sunlit-arch'}
              title={customTitle}
              message={customMessage}
              dateText={eventDateText}
              venueText={venueText}
              accentColor={accentColor}
              rsvpEnabled={rsvpEnabled}
              rsvpSent={previewRsvpSent}
              onRsvp={() => setPreviewRsvpSent(true)}
              event={linkedEvent}
            />
            {linkedEvent && (
              <p className="-mt-3 text-xs font-semibold text-black/60">
                Guests can book seats for {linkedEvent.title} straight from this invitation.
              </p>
            )}

            {/* Hidden QR code that the downloaded card copies. */}
            <div ref={qrRef} hidden aria-hidden>
              <QRCodeSVG value={qrTarget} size={132} level="M" marginSize={0} />
            </div>

            {/* Saved Invitations List */}
            {invitations.length > 0 && (
              <div className="rounded-[24px] border border-black/10 bg-white p-6 shadow-editorial">
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-black/60">
                  Recent Saved Invitations ({invitations.length})
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {invitations.slice(0, 4).map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-black/8 bg-cream p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: inv.accentColor }}
                          />
                          <span className="truncate text-sm font-extrabold text-black">
                            {inv.customTitle}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-xs text-black/60">
                          /{inv.shareSlug} · {inv.rsvpCount} RSVPs
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(
                            INVITATION_TEMPLATES.find((t) => t.id === inv.templateId) ??
                              INVITATION_TEMPLATES[0]
                          );
                          setLinkedEventId(inv.eventId ?? '');
                          setCustomTitle(inv.customTitle);
                          setCustomMessage(inv.customMessage);
                          setEventDateText(inv.eventDateText);
                          setVenueText(inv.venueText);
                          setAccentColor(inv.accentColor);
                          setRsvpEnabled(inv.rsvpEnabled);
                          setSavedShareSlug(inv.shareSlug);
                        }}
                        className="shrink-0 rounded-full border border-black/12 bg-white px-3 py-1 text-xs font-bold text-black hover:border-[#fb6107]"
                      >
                        Load
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
