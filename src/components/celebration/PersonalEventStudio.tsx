import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Baby,
  Cake,
  Check,
  Copy,
  Eye,
  Gem,
  Gift,
  Heart,
  HeartHandshake,
  House,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  Plane,
  Plus,
  Shuffle,
  Sparkles,
  Users,
  UtensilsCrossed,
  Video,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type {
  CardFont,
  CardLayout,
  CelebrationDTO,
  CelebrationInput,
  OccasionId,
} from '../../types/pingvite';
import { CARD_ACCENTS, OCCASIONS, occasionById } from '../../data/occasions';
import {
  celebrationUrl,
  createCelebration,
  deviceTimeZone,
  hostedCelebrations,
  hostUrl,
  isoToLocalInput,
  localInputToIso,
  updateCelebration,
  whatsappUrl,
} from '../../lib/celebrations';
import { usePingvite } from '../../context/PingviteContext';
import { useCoverUpload } from '../CoverPicker';
import { Select } from '../Select';
import { CelebrationCard, type CardField } from './CelebrationCard';
import { trackFeature } from '../../lib/track';

export const OCCASION_ICONS: Record<OccasionId, LucideIcon> = {
  birthday: Cake,
  anniversary: Heart,
  wedding: HeartHandshake,
  engagement: Gem,
  'get-together': Users,
  dinner: UtensilsCrossed,
  'baby-shower': Baby,
  housewarming: House,
  festival: Sparkles,
  farewell: Plane,
};

export const TIME_ZONES = [
  { value: 'Asia/Kolkata', label: 'India (IST)' },
  { value: 'Asia/Dubai', label: 'UAE (GST)' },
  { value: 'Asia/Riyadh', label: 'Saudi Arabia (AST)' },
  { value: 'Asia/Qatar', label: 'Qatar (AST)' },
  { value: 'Asia/Kuwait', label: 'Kuwait (AST)' },
  { value: 'Asia/Bahrain', label: 'Bahrain (AST)' },
  { value: 'Asia/Muscat', label: 'Oman (GST)' },
  { value: 'Asia/Amman', label: 'Jordan' },
];

const LAYOUTS: Array<{ id: CardLayout; label: string; hint: string }> = [
  { id: 'classic', label: 'Classic', hint: 'Photo on top' },
  { id: 'bold', label: 'Bold', hint: 'Full photo' },
  { id: 'elegant', label: 'Elegant', hint: 'Framed' },
];

const FONTS: Array<{ id: CardFont; label: string; family: string }> = [
  { id: 'modern', label: 'Modern', family: '"Plus Jakarta Sans", sans-serif' },
  { id: 'serif', label: 'Classic', family: '"Playfair Display", Georgia, serif' },
  { id: 'script', label: 'Script', family: '"Dancing Script", cursive' },
];

const NOTE_IDEAS = [
  'No gifts, just your presence',
  'Kids are welcome',
  'Parking available',
  'Surprise! Keep it a secret',
];
const DRESS_IDEAS = ['Smart casual', 'Festive', 'Ethnic wear', 'All white', 'Black tie'];

type TextField = 'kicker' | 'title' | 'message';

interface Draft {
  occasion: OccasionId;
  honoree: string;
  kicker: string;
  title: string;
  message: string;
  messageIndex: number;
  hostName: string;
  photoUrl: string;
  layout: CardLayout;
  font: CardFont;
  accent: string;
  /** "2027-01-16T19:30" in timeZone */
  start: string;
  /** "23:00", optional */
  endTime: string;
  timeZone: string;
  isOnline: boolean;
  venue: string;
  mapUrl: string;
  onlineUrl: string;
  showDress: boolean;
  dressCode: string;
  showNote: boolean;
  note: string;
  /** "2027-01-10", optional */
  rsvpBy: string;
  plusOnes: number;
  /** Text the host typed themselves, which a new occasion must not replace. */
  edited: TextField[];
}

const defaultZone = () => {
  const zone = deviceTimeZone();
  return TIME_ZONES.some((z) => z.value === zone) ? zone : 'Asia/Kolkata';
};

/** Next Saturday at 7:30 PM, a sensible first guess. */
function nextSaturdayEvening() {
  const d = new Date();
  d.setDate(d.getDate() + ((6 - d.getDay() + 7) % 7 || 7));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T19:30`;
}

function draftFor(occasionId: OccasionId, hostName: string): Draft {
  const o = occasionById(occasionId);
  return {
    occasion: o.id,
    honoree: '',
    kicker: o.kicker,
    title: o.title(''),
    message: o.messages[0],
    messageIndex: 0,
    hostName,
    photoUrl: o.photos[0].url,
    layout: o.layout,
    font: o.font,
    accent: o.accent,
    start: nextSaturdayEvening(),
    endTime: '',
    timeZone: defaultZone(),
    isOnline: false,
    venue: '',
    mapUrl: '',
    onlineUrl: '',
    showDress: false,
    dressCode: '',
    showNote: false,
    note: '',
    rsvpBy: '',
    plusOnes: 1,
    edited: [],
  };
}

function draftFromCelebration(c: CelebrationDTO): Draft {
  const end = c.endsAt ? isoToLocalInput(c.endsAt, c.timeZone).slice(11) : '';
  return {
    occasion: c.occasion,
    honoree: '',
    kicker: c.kicker,
    title: c.title,
    message: c.message,
    messageIndex: 0,
    hostName: c.hostName,
    photoUrl: c.design.photoUrl,
    layout: c.design.layout,
    font: c.design.font,
    accent: c.design.accent,
    start: isoToLocalInput(c.startsAt, c.timeZone),
    endTime: end,
    timeZone: c.timeZone,
    isOnline: c.isOnline,
    venue: c.venue,
    mapUrl: c.mapUrl ?? '',
    onlineUrl: c.onlineUrl ?? '',
    showDress: Boolean(c.dressCode),
    dressCode: c.dressCode,
    showNote: Boolean(c.note),
    note: c.note,
    rsvpBy: c.rsvpBy ? isoToLocalInput(c.rsvpBy, c.timeZone).slice(0, 10) : '',
    plusOnes: c.plusOnes,
    edited: ['kicker', 'title', 'message'],
  };
}

/** Turns the draft into what the server takes; null times stay null. */
function toInput(d: Draft): CelebrationInput {
  const startsAt = localInputToIso(d.start, d.timeZone) ?? '';
  let endsAt: string | null = null;
  if (d.endTime && d.start) {
    endsAt = localInputToIso(`${d.start.slice(0, 10)}T${d.endTime}`, d.timeZone);
    // A party that runs past midnight ends the next day.
    if (endsAt && startsAt && endsAt <= startsAt) {
      endsAt = new Date(new Date(endsAt).getTime() + 86_400_000).toISOString();
    }
  }
  return {
    occasion: d.occasion,
    design: { photoUrl: d.photoUrl, layout: d.layout, font: d.font, accent: d.accent },
    kicker: d.kicker.trim(),
    title: d.title.trim(),
    message: d.message.trim(),
    hostName: d.hostName.trim(),
    startsAt,
    endsAt,
    timeZone: d.timeZone,
    isOnline: d.isOnline,
    venue: d.isOnline ? '' : d.venue.trim(),
    mapUrl: !d.isOnline && d.mapUrl.trim() ? d.mapUrl.trim() : null,
    onlineUrl: d.isOnline ? d.onlineUrl.trim() : null,
    dressCode: d.showDress ? d.dressCode.trim() : '',
    note: d.showNote ? d.note.trim() : '',
    rsvpBy: d.rsvpBy ? localInputToIso(`${d.rsvpBy}T23:59`, d.timeZone) : null,
    plusOnes: d.plusOnes,
  };
}

type Errors = Partial<Record<'title' | 'hostName' | 'start' | 'where' | 'rsvpBy', string>>;

function validate(d: Draft): Errors {
  const e: Errors = {};
  if (!d.title.trim()) e.title = 'Add a headline for the card.';
  if (!d.hostName.trim()) e.hostName = 'Who is hosting?';
  if (!d.start) e.start = 'Choose the date and start time.';
  else if (new Date(localInputToIso(d.start, d.timeZone) ?? 0).getTime() < Date.now() - 3600_000)
    e.start = 'This date has already passed.';
  if (d.isOnline && !/^https?:\/\/\S+$/.test(d.onlineUrl.trim()))
    e.where = 'Add the video call link (https://…).';
  if (!d.isOnline && !d.venue.trim()) e.where = 'Where is it happening?';
  if (d.rsvpBy && d.start && d.rsvpBy > d.start.slice(0, 10))
    e.rsvpBy = 'Ask for replies before the day.';
  return e;
}

const FIELD_IDS: Record<CardField, string> = {
  kicker: 'cel-kicker',
  title: 'cel-title',
  message: 'cel-message',
  hostName: 'cel-host',
  when: 'cel-start',
  where: 'cel-where',
  dressCode: 'cel-dress',
  note: 'cel-note',
};

const inputClass =
  'w-full rounded-xl border border-black/15 bg-white px-3.5 py-2.5 text-sm text-black placeholder:text-black/40 focus:border-[#fb6107] focus:outline-none focus:ring-2 focus:ring-[#fb6107]/15';
const labelClass = 'mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-black/70';

const Section: React.FC<{ n: number; title: string; hint?: string; children: React.ReactNode }> = ({
  n,
  title,
  hint,
  children,
}) => (
  <section className="rounded-[24px] border border-black/10 bg-white p-5 shadow-sm sm:p-7">
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#fb6107]/10 text-xs font-extrabold text-[#e15403]">
        {n}
      </span>
      <div>
        <h3 className="text-lg font-extrabold leading-tight text-black">{title}</h3>
        {hint && <p className="mt-0.5 text-xs text-black/60">{hint}</p>}
      </div>
    </div>
    {children}
  </section>
);

const FieldError: React.FC<{ msg?: string }> = ({ msg }) =>
  msg ? (
    <p role="alert" className="mt-1.5 text-xs font-semibold text-danger">
      {msg}
    </p>
  ) : null;

interface StudioProps {
  /** Set when editing an existing celebration. */
  editing?: { celebration: CelebrationDTO; token: string };
}

/** Create (or edit) a free, invite-only celebration with a designed card. */
export const PersonalEventStudio: React.FC<StudioProps> = ({ editing }) => {
  const { user } = usePingvite();
  const navigate = useNavigate();
  const [d, setDraft] = useState<Draft>(() =>
    editing ? draftFromCelebration(editing.celebration) : draftFor('birthday', user.name)
  );
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [created, setCreated] = useState<{ slug: string; token: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((p) => ({ ...p, [key]: value }));
  const setText = (key: TextField, value: string) =>
    setDraft((p) => ({
      ...p,
      [key]: value,
      edited: p.edited.includes(key) ? p.edited : [...p.edited, key],
    }));

  const upload = useCoverUpload((url) => set('photoUrl', url));
  const occasion = occasionById(d.occasion);
  const input = useMemo(() => toInput(d), [d]);

  const chooseOccasion = (id: OccasionId) => {
    const o = occasionById(id);
    upload.reset();
    setDraft((p) => ({
      ...p,
      occasion: id,
      kicker: p.edited.includes('kicker') ? p.kicker : o.kicker,
      title: p.edited.includes('title') ? p.title : o.title(p.honoree.trim()),
      message: p.edited.includes('message') ? p.message : o.messages[0],
      messageIndex: 0,
      photoUrl: o.photos[0].url,
      layout: o.layout,
      font: o.font,
      accent: o.accent,
    }));
  };

  const setHonoree = (value: string) =>
    setDraft((p) => ({
      ...p,
      honoree: value,
      title: p.edited.includes('title') ? p.title : occasionById(p.occasion).title(value.trim()),
    }));

  const nextMessage = () =>
    setDraft((p) => {
      const i = (p.messageIndex + 1) % 3;
      return { ...p, messageIndex: i, message: occasionById(p.occasion).messages[i] };
    });

  const focusField = (field: CardField) => {
    if (field === 'dressCode') set('showDress', true);
    if (field === 'note') set('showNote', true);
    requestAnimationFrame(() => {
      const el = document.getElementById(FIELD_IDS[field]);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
    });
  };

  const submit = async () => {
    const found = validate(d);
    setErrors(found);
    const first = (['title', 'hostName', 'start', 'where', 'rsvpBy'] as const).find(
      (k) => found[k]
    );
    if (first) {
      const id = {
        title: 'cel-title',
        hostName: 'cel-host',
        start: 'cel-start',
        where: 'cel-where',
        rsvpBy: 'cel-rsvp',
      }[first];
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus({ preventScroll: true });
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      if (editing) {
        await updateCelebration(editing.celebration.slug, editing.token, input);
        hostedCelebrations.save({
          slug: editing.celebration.slug,
          token: editing.token,
          title: input.title,
          occasion: input.occasion,
          startsAt: input.startsAt,
          photoUrl: input.design.photoUrl,
        });
        navigate(`/celebrate/${editing.celebration.slug}#host=${editing.token}`);
        return;
      }
      const result = await createCelebration(input);
      const slug = result.celebration.slug;
      hostedCelebrations.save({
        slug,
        token: result.manageToken,
        title: input.title,
        occasion: input.occasion,
        startsAt: input.startsAt,
        photoUrl: input.design.photoUrl,
      });
      setCreated({ slug, token: result.manageToken });
      trackFeature('celebration_create', input.occasion);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    const link = celebrationUrl(created.slug);
    const shareText = `You're invited! ${input.title}\n${link}`;
    return (
      <div className="grid grid-cols-1 items-center gap-8 rounded-[28px] border border-black/10 bg-white p-6 shadow-editorial sm:p-10 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="mx-auto w-full max-w-[340px]">
          <CelebrationCard data={input} />
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7cb518]/15 px-3 py-1 text-xs font-extrabold text-olive">
            <Check className="h-3.5 w-3.5" /> Invitation ready
          </span>
          <h3 className="mt-3 text-3xl font-extrabold tracking-tight text-black">
            Now send it to your guests
          </h3>
          <p className="mt-2 max-w-lg text-sm text-black/65">
            Anyone with the link can see the card and reply. Only you can see who replied.
          </p>
          <div className="mt-6 flex max-w-xl items-center gap-2 rounded-2xl border border-black/10 bg-cream p-2 pl-4">
            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-black">{link}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(link);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-black px-4 py-2.5 text-sm font-bold text-white hover:bg-[#fb6107] hover:text-snow"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <a
              href={whatsappUrl(shareText)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#25d366] px-5 py-3 text-sm font-extrabold text-ink hover:brightness-95"
            >
              <MessageCircle className="h-4 w-4" /> Share on WhatsApp
            </a>
            <Link
              to={`/celebrate/${created.slug}#host=${created.token}`}
              className="inline-flex items-center gap-2 rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-snow hover:bg-[#e15403]"
            >
              <Users className="h-4 w-4" /> See replies
            </Link>
            <Link
              to={`/celebrate/${created.slug}`}
              className="inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-bold text-black hover:border-[#fb6107]"
            >
              <Eye className="h-4 w-4" /> View as a guest
            </Link>
          </div>
          <div className="mt-6 rounded-2xl border border-[#fbb02d]/40 bg-warm p-4 text-xs leading-relaxed text-black/75">
            <b className="text-black">Keep your host link.</b> It is how you see replies and edit
            the invitation. We saved it in this browser, under <i>Your celebrations</i>. To manage
            from another device, keep a copy:
            <button
              type="button"
              onClick={() =>
                void navigator.clipboard?.writeText(hostUrl(created.slug, created.token))
              }
              className="ml-1 font-extrabold text-black underline underline-offset-2 hover:text-[#fb6107]"
            >
              copy host link
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setCreated(null);
              setDraft(draftFor(d.occasion, d.hostName));
              upload.reset();
            }}
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-black/65 hover:text-black"
          >
            <Plus className="h-4 w-4" /> Create another invitation
          </button>
        </div>
      </div>
    );
  }

  const accents = [d.accent, ...CARD_ACCENTS.filter((a) => a !== d.accent)].slice(0, 8);
  const photoChoices = [
    ...(upload.uploadedUrl ? [{ label: 'Your photo', url: upload.uploadedUrl }] : []),
    ...occasion.photos,
  ];
  const uploadingPreview = upload.busy && upload.localPreview;
  const previewData = uploadingPreview
    ? { ...input, design: { ...input.design, photoUrl: upload.localPreview! } }
    : input;

  const preview = (
    <div ref={previewRef} className="scroll-mt-24">
      <div className="mx-auto w-full max-w-[360px]">
        <CelebrationCard data={previewData} onFieldClick={focusField} />
      </div>
      <p className="mt-3 text-center text-xs font-semibold text-black/55">
        Tap any text on the card to edit it
      </p>
    </div>
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
        {/* 1. Occasion */}
        <Section
          n={1}
          title="What are you celebrating?"
          hint="Pick one to start; you can change every word later."
        >
          <div
            role="radiogroup"
            aria-label="Occasion"
            className="grid grid-cols-2 gap-2 sm:grid-cols-5"
          >
            {OCCASIONS.map((o) => {
              const Icon = OCCASION_ICONS[o.id];
              const on = d.occasion === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => chooseOccasion(o.id)}
                  className={`group flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                    on
                      ? 'border-[#fb6107] bg-[#fb6107]/[0.06] ring-2 ring-[#fb6107]/15'
                      : 'border-black/10 bg-white hover:border-black/25'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
                      on
                        ? 'bg-[#fb6107] text-snow'
                        : 'bg-cream text-black/70 group-hover:text-black'
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-extrabold text-black">{o.label}</span>
                  <span className="text-[11px] leading-snug text-black/55">{o.blurb}</span>
                </button>
              );
            })}
          </div>
        </Section>

        {/* Preview on phones and tablets */}
        <div className="lg:hidden">{preview}</div>

        {/* 2. Design */}
        <Section n={2} title="Design the card" hint="A photo, a layout, a font and a colour.">
          <div className={labelClass}>Photo</div>
          <div className="grid grid-cols-4 gap-2">
            {photoChoices.map((p) => (
              <button
                key={p.url}
                type="button"
                aria-pressed={d.photoUrl === p.url}
                onClick={() => {
                  upload.reset();
                  set('photoUrl', p.url);
                }}
                className={`overflow-hidden rounded-xl border-2 text-left transition ${
                  d.photoUrl === p.url
                    ? 'border-[#7cb518]'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              >
                <img
                  src={p.url.replace(/([?&]w=)\d+/, '$1400')}
                  alt=""
                  className="aspect-[4/3] w-full bg-cream object-cover"
                />
                <span className="block truncate bg-cream px-2 py-1 text-[10px] font-bold">
                  {p.label}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              disabled={upload.busy}
              className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-black/20 bg-cream/60 p-2 text-center text-[11px] font-bold text-black/70 transition hover:border-[#fb6107] hover:text-black disabled:opacity-60"
            >
              {upload.busy ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  {upload.status === 'preparing'
                    ? 'Preparing…'
                    : `${Math.round(upload.progress * 100)}%`}
                </>
              ) : (
                <>
                  <ImagePlus className="h-5 w-5" aria-hidden="true" />
                  Your own photo
                </>
              )}
            </button>
            <input
              ref={photoInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void upload.pick(file);
              }}
            />
          </div>
          {upload.status === 'error' && (
            <p role="alert" className="mt-2 text-xs font-semibold text-danger">
              {upload.error}{' '}
              {upload.canRetry && (
                <button type="button" onClick={upload.retry} className="font-extrabold underline">
                  Try again
                </button>
              )}
            </p>
          )}

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <div className={labelClass}>Layout</div>
              <div role="radiogroup" aria-label="Layout" className="grid grid-cols-3 gap-2">
                {LAYOUTS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    role="radio"
                    aria-checked={d.layout === l.id}
                    onClick={() => set('layout', l.id)}
                    className={`rounded-xl border p-1.5 text-center transition ${
                      d.layout === l.id
                        ? 'border-[#fb6107] ring-2 ring-[#fb6107]/15'
                        : 'border-black/10 hover:border-black/25'
                    }`}
                  >
                    <LayoutGlyph layout={l.id} accent={d.accent} />
                    <span className="mt-1 block text-[11px] font-extrabold text-black">
                      {l.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className={labelClass}>Headline font</div>
              <div role="radiogroup" aria-label="Headline font" className="grid grid-cols-3 gap-2">
                {FONTS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={d.font === f.id}
                    onClick={() => set('font', f.id)}
                    className={`flex flex-col items-center justify-center rounded-xl border px-1 py-2 transition ${
                      d.font === f.id
                        ? 'border-[#fb6107] ring-2 ring-[#fb6107]/15'
                        : 'border-black/10 hover:border-black/25'
                    }`}
                  >
                    <span
                      className="text-2xl leading-none text-black"
                      style={{ fontFamily: f.family, fontWeight: 700 }}
                    >
                      Aa
                    </span>
                    <span className="mt-1 text-[11px] font-extrabold text-black">{f.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className={labelClass}>Colour</div>
            <div role="radiogroup" aria-label="Card colour" className="flex flex-wrap gap-2.5">
              {accents.map((a) => (
                <button
                  key={a}
                  type="button"
                  role="radio"
                  aria-checked={d.accent === a}
                  aria-label={a}
                  onClick={() => set('accent', a)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full ring-offset-2 ring-offset-white transition ${
                    d.accent === a ? 'ring-2 ring-black' : 'hover:scale-110'
                  }`}
                  style={{ background: a }}
                >
                  {d.accent === a && <Check className="h-4 w-4 text-white" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </div>
        </Section>

        {/* 3. Words */}
        <Section n={3} title="Words on the card" hint="Start from our wording or write your own.">
          <div className="space-y-4">
            <div>
              <label htmlFor="cel-honoree" className={labelClass}>
                Who is it for?
              </label>
              <input
                id="cel-honoree"
                value={d.honoree}
                onChange={(e) => setHonoree(e.target.value)}
                placeholder={occasion.honoreeHint}
                maxLength={40}
                className={inputClass}
              />
              {!d.edited.includes('title') && (
                <p className="mt-1.5 text-[11px] text-black/50">Fills in the headline for you.</p>
              )}
            </div>
            <div>
              <label htmlFor="cel-title" className={labelClass}>
                Headline
              </label>
              <input
                id="cel-title"
                value={d.title}
                onChange={(e) => setText('title', e.target.value)}
                maxLength={80}
                aria-invalid={Boolean(errors.title)}
                className={inputClass}
              />
              <FieldError msg={errors.title} />
            </div>
            <div>
              <label htmlFor="cel-kicker" className={labelClass}>
                Top line
              </label>
              <input
                id="cel-kicker"
                value={d.kicker}
                onChange={(e) => setText('kicker', e.target.value)}
                maxLength={60}
                placeholder="e.g. You're invited to"
                className={inputClass}
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="cel-message" className={`${labelClass} mb-0`}>
                  Message
                </label>
                <button
                  type="button"
                  onClick={nextMessage}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#e15403] hover:text-[#fb6107]"
                >
                  <Shuffle className="h-3.5 w-3.5" aria-hidden="true" /> Try another
                </button>
              </div>
              <textarea
                id="cel-message"
                rows={3}
                value={d.message}
                onChange={(e) => setText('message', e.target.value)}
                maxLength={400}
                className={`${inputClass} resize-none`}
              />
            </div>
            <div>
              <label htmlFor="cel-host" className={labelClass}>
                Hosted by
              </label>
              <input
                id="cel-host"
                value={d.hostName}
                onChange={(e) => set('hostName', e.target.value)}
                maxLength={60}
                placeholder="Your name(s)"
                aria-invalid={Boolean(errors.hostName)}
                className={inputClass}
              />
              <FieldError msg={errors.hostName} />
            </div>

            {/* Optional lines */}
            <div>
              <div className={labelClass}>Add to the card</div>
              <div className="flex flex-wrap gap-2">
                {!d.showDress && (
                  <button
                    type="button"
                    onClick={() => focusField('dressCode')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-black/25 px-3.5 py-2 text-xs font-bold text-black/75 hover:border-[#fb6107] hover:text-black"
                  >
                    <Plus className="h-3.5 w-3.5" /> Dress code
                  </button>
                )}
                {!d.showNote && (
                  <button
                    type="button"
                    onClick={() => focusField('note')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-black/25 px-3.5 py-2 text-xs font-bold text-black/75 hover:border-[#fb6107] hover:text-black"
                  >
                    <Plus className="h-3.5 w-3.5" /> A short note
                  </button>
                )}
                {d.showDress && d.showNote && (
                  <span className="text-xs text-black/50">Both extra lines are on the card.</span>
                )}
              </div>
              <div
                data-state={d.showDress ? 'open' : 'closed'}
                inert={!d.showDress}
                className="motion-collapse"
              >
                <div>
                  <OptionalLine
                    id="cel-dress"
                    label="Dress code"
                    value={d.dressCode}
                    max={60}
                    ideas={DRESS_IDEAS}
                    onChange={(v) => set('dressCode', v)}
                    onRemove={() => setDraft((p) => ({ ...p, showDress: false, dressCode: '' }))}
                  />
                </div>
              </div>
              <div
                data-state={d.showNote ? 'open' : 'closed'}
                inert={!d.showNote}
                className="motion-collapse"
              >
                <div>
                  <OptionalLine
                    id="cel-note"
                    label="Short note"
                    value={d.note}
                    max={160}
                    ideas={NOTE_IDEAS}
                    onChange={(v) => set('note', v)}
                    onRemove={() => setDraft((p) => ({ ...p, showNote: false, note: '' }))}
                  />
                </div>
              </div>
            </div>
          </div>
        </Section>

        {/* 4. When & where */}
        <Section n={4} title="When and where">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto]">
            <div>
              <label htmlFor="cel-start" className={labelClass}>
                Date and start time
              </label>
              <input
                id="cel-start"
                type="datetime-local"
                value={d.start}
                onChange={(e) => set('start', e.target.value)}
                aria-invalid={Boolean(errors.start)}
                className={inputClass}
              />
              <FieldError msg={errors.start} />
            </div>
            <div>
              <label htmlFor="cel-end" className={labelClass}>
                Ends{' '}
                <span className="font-semibold normal-case tracking-normal text-black/45">
                  (optional)
                </span>
              </label>
              <input
                id="cel-end"
                type="time"
                value={d.endTime}
                onChange={(e) => set('endTime', e.target.value)}
                className={`${inputClass} sm:w-36`}
              />
            </div>
          </div>
          <div className="mt-4 max-w-xs">
            <label htmlFor="cel-zone" className={labelClass}>
              Time zone
            </label>
            <Select
              id="cel-zone"
              value={d.timeZone}
              onChange={(v) => set('timeZone', v)}
              options={TIME_ZONES}
            />
          </div>

          <div role="radiogroup" aria-label="Where" className="mt-5 grid grid-cols-2 gap-2">
            {[
              { online: false, label: 'In person', Icon: MapPin },
              { online: true, label: 'Video call', Icon: Video },
            ].map(({ online, label, Icon }) => (
              <button
                key={label}
                type="button"
                role="radio"
                aria-checked={d.isOnline === online}
                onClick={() => set('isOnline', online)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-bold transition ${
                  d.isOnline === online
                    ? 'border-[#fb6107] bg-[#fb6107]/[0.06] text-[#e15403]'
                    : 'border-black/10 text-black/70 hover:border-black/25'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {d.isOnline ? (
            <div className="mt-4">
              <label htmlFor="cel-where" className={labelClass}>
                Video call link
              </label>
              <input
                id="cel-where"
                type="url"
                value={d.onlineUrl}
                onChange={(e) => set('onlineUrl', e.target.value)}
                placeholder="https://meet.google.com/…"
                aria-invalid={Boolean(errors.where)}
                className={inputClass}
              />
              <p className="mt-1.5 text-[11px] text-black/50">
                Only shown to people with the invitation link.
              </p>
              <FieldError msg={errors.where} />
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="cel-where" className={labelClass}>
                  Venue or address
                </label>
                <input
                  id="cel-where"
                  value={d.venue}
                  onChange={(e) => set('venue', e.target.value)}
                  maxLength={160}
                  placeholder="e.g. Our home, 12 Palm Grove, Indiranagar, Bengaluru"
                  aria-invalid={Boolean(errors.where)}
                  className={inputClass}
                />
                <FieldError msg={errors.where} />
              </div>
              <div>
                <label htmlFor="cel-map" className={labelClass}>
                  Map link{' '}
                  <span className="font-semibold normal-case tracking-normal text-black/45">
                    (optional)
                  </span>
                </label>
                <input
                  id="cel-map"
                  type="url"
                  value={d.mapUrl}
                  onChange={(e) => set('mapUrl', e.target.value)}
                  placeholder="Paste a Google Maps link, or we search the address"
                  className={inputClass}
                />
              </div>
            </div>
          )}
        </Section>

        {/* 5. Guests */}
        <Section n={5} title="Guests and replies">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cel-plus" className={labelClass}>
                Each guest may bring
              </label>
              <Select
                id="cel-plus"
                value={String(d.plusOnes)}
                onChange={(v) => set('plusOnes', Number(v))}
                options={[
                  { value: '0', label: 'Just themselves' },
                  { value: '1', label: 'Up to 1 more person' },
                  { value: '2', label: 'Up to 2 more' },
                  { value: '3', label: 'Up to 3 more' },
                  { value: '5', label: 'Up to 5 more (families)' },
                ]}
              />
            </div>
            <div>
              <label htmlFor="cel-rsvp" className={labelClass}>
                Reply by{' '}
                <span className="font-semibold normal-case tracking-normal text-black/45">
                  (optional)
                </span>
              </label>
              <input
                id="cel-rsvp"
                type="date"
                value={d.rsvpBy}
                max={d.start.slice(0, 10) || undefined}
                onChange={(e) => set('rsvpBy', e.target.value)}
                aria-invalid={Boolean(errors.rsvpBy)}
                className={inputClass}
              />
              <FieldError msg={errors.rsvpBy} />
            </div>
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-2xl bg-limewash p-4">
            <Gift className="mt-0.5 h-5 w-5 shrink-0 text-olive" aria-hidden="true" />
            <div className="text-xs leading-relaxed text-black/75">
              <b className="text-black">Free, always.</b> No tickets and no fees. Your invitation is
              private: it is not listed on Pingvite, and only people with the link can open it.
              Guests reply with Going, Maybe or Can&apos;t make it, and only you see the full list.
            </div>
          </div>
        </Section>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          {saveError ? (
            <p role="alert" className="text-sm font-semibold text-danger">
              {saveError}
            </p>
          ) : (
            <span className="text-xs text-black/55">You can edit everything after sending.</span>
          )}
          <button
            type="button"
            onClick={submit}
            disabled={saving || upload.busy}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#fb6107] px-8 py-3.5 text-sm font-extrabold text-snow shadow-md transition hover:bg-[#e15403] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {saving
              ? 'Saving…'
              : upload.busy
                ? 'Finishing photo upload…'
                : editing
                  ? 'Save changes'
                  : 'Create invitation'}
          </button>
        </div>
      </div>

      {/* Live preview, beside the form on large screens */}
      <aside className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-24">{preview}</div>
      </aside>

      {/* Phones: jump back to the preview from anywhere in the form */}
      <button
        type="button"
        onClick={() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-black px-4 py-3 text-sm font-extrabold text-white shadow-2xl lg:hidden"
      >
        <Eye className="h-4 w-4" aria-hidden="true" /> Preview
      </button>
    </div>
  );
};

/** A tiny drawing of each layout, for the layout picker. */
const LayoutGlyph: React.FC<{ layout: CardLayout; accent: string }> = ({ layout, accent }) => (
  <svg viewBox="0 0 40 50" className="mx-auto h-14 w-auto" aria-hidden="true">
    <rect x="0.5" y="0.5" width="39" height="49" rx="4" fill="#fffaf2" stroke="#00000022" />
    {layout === 'classic' && (
      <>
        <rect x="0.5" y="0.5" width="39" height="22" rx="4" fill="#c9b8a6" />
        <rect x="10" y="27" width="20" height="3" rx="1.5" fill="#1d1813" />
        <rect x="14" y="33" width="12" height="2" rx="1" fill={accent} />
        <rect x="9" y="38" width="22" height="1.6" rx="0.8" fill="#1d181355" />
        <rect x="12" y="42" width="16" height="1.6" rx="0.8" fill="#1d181355" />
      </>
    )}
    {layout === 'bold' && (
      <>
        <rect x="0.5" y="0.5" width="39" height="49" rx="4" fill="#8a7a6a" />
        <rect x="0.5" y="25" width="39" height="24.5" rx="4" fill="#00000077" />
        <rect x="5" y="30" width="10" height="3" rx="1.5" fill={accent} />
        <rect x="5" y="36" width="24" height="3.4" rx="1.7" fill="#fff" />
        <rect x="5" y="42" width="18" height="1.6" rx="0.8" fill="#ffffffaa" />
      </>
    )}
    {layout === 'elegant' && (
      <>
        <rect
          x="3"
          y="3"
          width="34"
          height="44"
          rx="2"
          fill="none"
          stroke={accent}
          strokeOpacity="0.5"
        />
        <path d="M14 22 V12 a6 6 0 0 1 12 0 V22 Z" fill="#c9b8a6" />
        <rect x="11" y="27" width="18" height="3" rx="1.5" fill="#1d1813" />
        <rect x="16" y="33" width="8" height="1.2" rx="0.6" fill={accent} />
        <rect x="10" y="37" width="20" height="1.6" rx="0.8" fill="#1d181355" />
        <rect x="13" y="41" width="14" height="1.6" rx="0.8" fill="#1d181355" />
      </>
    )}
  </svg>
);

const OptionalLine: React.FC<{
  id: string;
  label: string;
  value: string;
  max: number;
  ideas: string[];
  onChange: (v: string) => void;
  onRemove: () => void;
}> = ({ id, label, value, max, ideas, onChange, onRemove }) => (
  <div className="mt-3 rounded-2xl border border-black/10 bg-cream/60 p-3">
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={max}
        placeholder={label}
        className={inputClass}
      />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${label.toLowerCase()}`}
        className="shrink-0 rounded-full p-2 text-black/50 hover:bg-black/5 hover:text-black"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
    <div className="mt-2 flex flex-wrap gap-1.5">
      {ideas.map((idea) => (
        <button
          key={idea}
          type="button"
          onClick={() => onChange(idea)}
          className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-black/70 ring-1 ring-black/10 hover:text-black hover:ring-[#fb6107]/50"
        >
          {idea}
        </button>
      ))}
    </div>
  </div>
);
