import React, { useEffect } from 'react';
import { CalendarDays, Clock, MapPin, Shirt, Sparkles, Video } from 'lucide-react';
import type { CelebrationDTO, CelebrationInput } from '../../types/pingvite';
import { formatCelebrationDate, loadCardFonts } from '../../lib/celebrations';

/** Fields a host can tap on the preview to edit. */
export type CardField =
  'kicker' | 'title' | 'message' | 'hostName' | 'when' | 'where' | 'dressCode' | 'note';

type CardData = Pick<
  CelebrationInput,
  | 'design'
  | 'kicker'
  | 'title'
  | 'message'
  | 'hostName'
  | 'startsAt'
  | 'endsAt'
  | 'timeZone'
  | 'isOnline'
  | 'venue'
  | 'dressCode'
  | 'note'
>;

interface CelebrationCardProps {
  data: CardData | CelebrationDTO;
  /** Makes each piece of text a button that jumps to its field. */
  onFieldClick?: (field: CardField) => void;
  /** Hides the details block, for small thumbnails. */
  compact?: boolean;
  className?: string;
}

const TITLE_FONT = {
  modern: { fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif', fontWeight: 800, scale: 1 },
  serif: { fontFamily: '"Playfair Display", Georgia, serif', fontWeight: 700, scale: 1.02 },
  script: {
    fontFamily: '"Dancing Script", "Brush Script MT", cursive',
    fontWeight: 700,
    scale: 1.28,
  },
} as const;

/** Paper and ink of the card: fixed, so the card looks the same in light and dark mode. */
const PAPER = '#fffaf2';
const INK = '#1d1813';

/**
 * The invitation card. Its text scales with its width (container query units),
 * so the same card works as a thumbnail, a preview and the full invitation.
 */
export const CelebrationCard: React.FC<CelebrationCardProps> = ({
  data,
  onFieldClick,
  compact = false,
  className = '',
}) => {
  useEffect(loadCardFonts, []);
  const { design } = data;
  const font = TITLE_FONT[design.font];
  const accent = design.accent;
  const hasDate = Boolean(data.startsAt);
  const when = hasDate ? formatCelebrationDate(data) : null;

  /** A piece of text; tappable while editing. */
  const Field = ({
    name,
    className: cls = '',
    style,
    children,
  }: {
    name: CardField;
    className?: string;
    style?: React.CSSProperties;
    children: React.ReactNode;
  }) =>
    onFieldClick ? (
      <span
        role="button"
        tabIndex={0}
        aria-label={`Edit ${name === 'hostName' ? 'host' : name}`}
        onClick={() => onFieldClick(name)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onFieldClick(name);
          }
        }}
        style={style}
        className={`cursor-text rounded-[0.6cqw] outline-offset-[0.6cqw] transition hover:outline hover:outline-1 hover:outline-dashed hover:outline-current focus-visible:outline focus-visible:outline-2 focus-visible:outline-current ${cls}`}
      >
        {children}
      </span>
    ) : (
      <span style={style} className={cls}>
        {children}
      </span>
    );

  const title = (
    <Field
      name="title"
      className="block break-words leading-[1.05]"
      style={{
        fontFamily: font.fontFamily,
        fontWeight: font.fontWeight,
        fontSize: `${8.6 * font.scale}cqw`,
      }}
    >
      {data.title || 'Your headline'}
    </Field>
  );

  const details = !compact && (
    <div className="space-y-[1.2cqw] text-[3.1cqw] font-semibold leading-snug">
      {when && (
        <Field name="when" className="flex items-center gap-[1.6cqw]">
          <CalendarDays className="h-[3.6cqw] w-[3.6cqw] shrink-0" style={{ color: accent }} />
          <span>{when.day}</span>
        </Field>
      )}
      {when && (
        <Field name="when" className="flex items-center gap-[1.6cqw]">
          <Clock className="h-[3.6cqw] w-[3.6cqw] shrink-0" style={{ color: accent }} />
          <span>
            {when.times} {when.zone}
          </span>
        </Field>
      )}
      <Field name="where" className="flex items-center gap-[1.6cqw]">
        {data.isOnline ? (
          <Video className="h-[3.6cqw] w-[3.6cqw] shrink-0" style={{ color: accent }} />
        ) : (
          <MapPin className="h-[3.6cqw] w-[3.6cqw] shrink-0" style={{ color: accent }} />
        )}
        <span className="line-clamp-2">
          {data.isOnline ? 'Online · link on the invite' : data.venue || 'Add a venue'}
        </span>
      </Field>
      {data.dressCode && (
        <Field name="dressCode" className="flex items-center gap-[1.6cqw]">
          <Shirt className="h-[3.6cqw] w-[3.6cqw] shrink-0" style={{ color: accent }} />
          <span>Dress code: {data.dressCode}</span>
        </Field>
      )}
    </div>
  );

  const message = data.message && !compact && (
    <Field
      name="message"
      className="block whitespace-pre-line text-[3.4cqw] leading-relaxed opacity-85"
    >
      <span className="line-clamp-4">{data.message}</span>
    </Field>
  );

  const note = data.note && !compact && (
    <Field
      name="note"
      className="flex items-center justify-center gap-[1.2cqw] text-[2.8cqw] font-bold italic"
    >
      <Sparkles className="h-[3cqw] w-[3cqw] shrink-0" style={{ color: accent }} />
      {data.note}
    </Field>
  );

  const host = data.hostName && !compact && (
    <Field
      name="hostName"
      className="block text-[2.8cqw] font-bold uppercase tracking-[0.18em] opacity-70"
    >
      Hosted by {data.hostName}
    </Field>
  );

  const kicker = data.kicker && (
    <Field name="kicker" className="block text-[3cqw] font-extrabold uppercase tracking-[0.2em]">
      {data.kicker}
    </Field>
  );

  const photo = (cls: string) => (
    <img src={design.photoUrl} alt="" draggable={false} className={`object-cover ${cls}`} />
  );

  let body: React.ReactNode;
  if (design.layout === 'bold') {
    body = (
      <div className="relative h-full" style={{ color: '#fff' }}>
        {photo('absolute inset-0 h-full w-full')}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
        <div className="absolute inset-x-0 bottom-0 space-y-[2.6cqw] p-[7cqw]">
          {data.kicker && (
            <span
              className="inline-block rounded-full px-[2.6cqw] py-[1cqw] text-[2.7cqw]"
              style={{ background: accent, color: '#fff' }}
            >
              {kicker}
            </span>
          )}
          {title}
          {message}
          <div className="h-px w-[14cqw]" style={{ background: accent }} />
          {details}
          {note && <div className="flex">{note}</div>}
          {host}
        </div>
      </div>
    );
  } else if (design.layout === 'elegant') {
    body = (
      <div className="relative h-full p-[4cqw]" style={{ background: PAPER, color: INK }}>
        <div
          className="flex h-full flex-col items-center rounded-[2cqw] border px-[6cqw] pb-[5cqw] pt-[6cqw] text-center"
          style={{
            borderColor: `${accent}66`,
            boxShadow: `inset 0 0 0 1.2cqw ${PAPER}, inset 0 0 0 1.4cqw ${accent}33`,
          }}
        >
          <div
            className="aspect-[4/5] w-[38cqw] shrink-0 overflow-hidden rounded-t-full border-[0.8cqw]"
            style={{ borderColor: `${accent}55` }}
          >
            {photo('h-full w-full')}
          </div>
          <div className="mt-[4cqw] flex min-h-0 flex-1 flex-col items-center justify-between gap-[2.2cqw]">
            <div className="space-y-[2cqw]">
              <div style={{ color: accent }}>{kicker}</div>
              {title}
              {message}
            </div>
            {!compact && (
              <div className="flex flex-col items-center gap-[1.6cqw]">
                <div className="flex items-center gap-[2cqw]" style={{ color: accent }}>
                  <span className="h-px w-[8cqw] bg-current" />
                  <span className="text-[2.6cqw]">✦</span>
                  <span className="h-px w-[8cqw] bg-current" />
                </div>
                <div className="flex flex-col items-center">{details}</div>
                {note}
                {host}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  } else {
    // classic
    body = (
      <div className="flex h-full flex-col" style={{ background: PAPER, color: INK }}>
        <div className="relative h-[46%] shrink-0">
          {photo('h-full w-full')}
          <svg
            viewBox="0 0 100 10"
            preserveAspectRatio="none"
            className="absolute -bottom-px left-0 h-[5cqw] w-full"
            aria-hidden="true"
          >
            <path d="M0 10 C 25 0, 75 0, 100 10 Z" fill={PAPER} />
          </svg>
        </div>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-[2cqw] px-[7cqw] pb-[6cqw] pt-[2.5cqw] text-center">
          <div className="space-y-[1.8cqw]">
            <div style={{ color: accent }}>{kicker}</div>
            {title}
            {message}
          </div>
          {!compact && (
            <div className="flex w-full flex-col items-center gap-[1.8cqw]">
              <div className="h-[0.5cqw] w-[12cqw] rounded-full" style={{ background: accent }} />
              <div className="flex flex-col items-center">{details}</div>
              {note}
              {host}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[4/5] w-full overflow-hidden rounded-[4.5%/3.6%] shadow-2xl ring-1 ring-black/10 ${className}`}
      style={{ containerType: 'inline-size' }}
    >
      {/* Container units need a sized parent: this inner box takes the card's size. */}
      <div
        className="absolute inset-0 select-none"
        style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
      >
        {body}
      </div>
    </div>
  );
};
