import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  Copy,
  Eye,
  Image as ImageIcon,
  Loader2,
  MousePointerClick,
  Pencil,
  Plus,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { TONES } from '../../components/Announcements';
import { CoverError, prepareCover, uploadCover } from '../../lib/coverUpload';
import { useAdmin, useAdminChange } from '../api';
import { fmtDateTime, fmtNum } from '../format';
import { Badge, Card, Loadable, PageHeader } from '../ui';

type Kind = 'text' | 'image';
type Tone = 'info' | 'promo' | 'warning';
type Status = 'draft' | 'live' | 'ended';

interface Announcement {
  id: string;
  kind: Kind;
  title: string;
  message: string;
  imageUrl: string | null;
  imageAlt: string;
  linkUrl: string | null;
  linkLabel: string;
  tone: Tone;
  status: Status;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
  views: number;
  dismissals: number;
  clicks: number;
}

interface Draft {
  id?: string;
  kind: Kind;
  title: string;
  message: string;
  imageUrl: string;
  imageAlt: string;
  linkUrl: string;
  linkLabel: string;
  tone: Tone;
  status: Status;
  startsAt: string;
  endsAt: string;
}

const EMPTY: Draft = {
  kind: 'text',
  title: '',
  message: '',
  imageUrl: '',
  imageAlt: '',
  linkUrl: '',
  linkLabel: '',
  tone: 'info',
  status: 'draft',
  startsAt: '',
  endsAt: '',
};

/** ISO time to the value a datetime-local field wants, in this device's time. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

function stateOf(a: Pick<Announcement, 'status' | 'startsAt' | 'endsAt'>) {
  const now = Date.now();
  if (a.status === 'draft') return { label: 'Draft', tone: 'plain' as const };
  if (a.status === 'ended') return { label: 'Ended', tone: 'plain' as const };
  if (a.startsAt && new Date(a.startsAt).getTime() > now)
    return { label: 'Scheduled', tone: 'warn' as const };
  if (a.endsAt && new Date(a.endsAt).getTime() <= now)
    return { label: 'Finished', tone: 'plain' as const };
  return { label: 'Live', tone: 'good' as const };
}

const TONE_OPTIONS: Array<{ value: Tone; label: string }> = [
  { value: 'info', label: 'News' },
  { value: 'promo', label: 'Offer' },
  { value: 'warning', label: 'Heads-up' },
];

export const AnnouncementsPage: React.FC = () => {
  const q = useAdmin<{ announcements: Announcement[] }>('announcements');
  const [editing, setEditing] = useState<Draft | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const open = (d: Draft) => {
    setEditing(d);
    requestAnimationFrame(() =>
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    );
  };

  return (
    <>
      <PageHeader
        title="Announcements"
        sub="Tell everyone who opens Pingvite. Text shows as a banner at the top; an image shows as a pop-up."
      >
        {!editing && (
          <button
            type="button"
            onClick={() => open({ ...EMPTY })}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-4 py-2 text-sm font-extrabold text-snow shadow-sm transition hover:bg-[#e15403]"
          >
            <Plus className="h-4 w-4" /> New announcement
          </button>
        )}
      </PageHeader>

      {editing && (
        <div ref={editorRef} className="mb-6 scroll-mt-6">
          <Editor key={editing.id ?? 'new'} initial={editing} onDone={() => setEditing(null)} />
        </div>
      )}

      <Loadable isPending={q.isPending} error={q.error} isFetching={q.isFetching}>
        {() => <List items={q.data!.announcements} onEdit={open} editingId={editing?.id} />}
      </Loadable>
    </>
  );
};

/* ---------- The list ---------- */

const List: React.FC<{ items: Announcement[]; onEdit: (d: Draft) => void; editingId?: string }> = ({
  items,
  onEdit,
  editingId,
}) => {
  const patch = useAdminChange<{ id: string; status: Status }>('announcements', 'PATCH');
  const remove = useAdminChange<{ params: { id: string } }>('announcements', 'DELETE');
  const err = patch.error ?? remove.error;

  if (!items.length) {
    return (
      <Card>
        <div className="py-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#fb6107]/10 text-[#e15403]">
            <Type className="h-5 w-5" />
          </div>
          <p className="font-extrabold">No announcements yet</p>
          <p className="mt-1 text-sm text-black/55">
            Post news, an offer, or a heads-up about maintenance.
          </p>
        </div>
      </Card>
    );
  }

  const toDraft = (a: Announcement, copy = false): Draft => ({
    id: copy ? undefined : a.id,
    kind: a.kind,
    title: a.title,
    message: a.message,
    imageUrl: a.imageUrl ?? '',
    imageAlt: a.imageAlt,
    linkUrl: a.linkUrl ?? '',
    linkLabel: a.linkLabel,
    tone: a.tone,
    status: copy ? 'draft' : a.status,
    startsAt: copy ? '' : toLocalInput(a.startsAt),
    endsAt: copy ? '' : toLocalInput(a.endsAt),
  });

  const live = items.filter((a) => stateOf(a).label === 'Live');
  const shownBanner = live.find((a) => a.kind === 'text');
  const shownPopup = live.find((a) => a.kind === 'image');

  return (
    <div className="space-y-3">
      {err && (
        <p
          role="alert"
          className="rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
        >
          {err.message}
        </p>
      )}
      {items.map((a) => {
        const s = stateOf(a);
        const hidden = s.label === 'Live' && a !== shownBanner && a !== shownPopup;
        const busy =
          (patch.isPending && patch.variables?.id === a.id) ||
          (remove.isPending && remove.variables?.params.id === a.id);
        const ToneIcon = (TONES[a.tone] ?? TONES.info).icon;
        return (
          <article
            key={a.id}
            className={`flex flex-col gap-4 rounded-[20px] border bg-white p-4 shadow-sm sm:flex-row sm:items-center ${
              editingId === a.id ? 'border-[#fb6107]' : 'border-black/10'
            } ${busy ? 'opacity-60' : ''}`}
          >
            {a.kind === 'image' && a.imageUrl ? (
              <img
                src={a.imageUrl}
                alt=""
                className="h-20 w-full shrink-0 rounded-xl bg-black/5 object-cover sm:w-32"
              />
            ) : (
              <div
                className={`flex h-20 w-full shrink-0 items-center justify-center rounded-xl sm:w-32 ${(TONES[a.tone] ?? TONES.info).wrap}`}
              >
                <ToneIcon className="h-6 w-6" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={s.tone}>{s.label}</Badge>
                <Badge>{a.kind === 'text' ? 'Banner' : 'Pop-up'}</Badge>
                {hidden && <Badge tone="warn">Waiting: a newer one is showing</Badge>}
              </div>
              <h3 className="mt-1.5 truncate font-extrabold">
                {a.title || a.message || a.imageAlt}
              </h3>
              {a.title && a.message && (
                <p className="line-clamp-1 text-sm text-black/60">{a.message}</p>
              )}
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-black/50">
                {(a.startsAt || a.endsAt) && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {a.startsAt ? fmtDateTime(a.startsAt) : 'Now'} →{' '}
                    {a.endsAt ? fmtDateTime(a.endsAt) : 'until ended'}
                  </span>
                )}
                <span>Created {fmtDateTime(a.createdAt)}</span>
              </p>
            </div>
            <dl className="flex shrink-0 gap-5 text-center text-xs">
              <div title="People who saw it">
                <dt className="flex items-center justify-center gap-1 text-black/50">
                  <Eye className="h-3.5 w-3.5" /> Seen
                </dt>
                <dd className="text-base font-extrabold tabular-nums">{fmtNum(a.views)}</dd>
              </div>
              <div title="People who closed it">
                <dt className="flex items-center justify-center gap-1 text-black/50">
                  <X className="h-3.5 w-3.5" /> Closed
                </dt>
                <dd className="text-base font-extrabold tabular-nums">{fmtNum(a.dismissals)}</dd>
              </div>
              <div title="People who clicked its link">
                <dt className="flex items-center justify-center gap-1 text-black/50">
                  <MousePointerClick className="h-3.5 w-3.5" /> Clicked
                </dt>
                <dd className="text-base font-extrabold tabular-nums">{fmtNum(a.clicks)}</dd>
              </div>
            </dl>
            <div className="flex shrink-0 flex-wrap gap-1.5 sm:flex-col sm:items-stretch">
              {a.status === 'live' ? (
                <ActionButton
                  onClick={() => patch.mutate({ id: a.id, status: 'ended' })}
                  disabled={busy}
                >
                  End now
                </ActionButton>
              ) : (
                <ActionButton
                  primary
                  onClick={() => patch.mutate({ id: a.id, status: 'live' })}
                  disabled={busy}
                >
                  {a.status === 'ended' ? 'Show again' : 'Go live'}
                </ActionButton>
              )}
              <div className="flex gap-1.5">
                <IconButton label="Edit" onClick={() => onEdit(toDraft(a))} disabled={busy}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="Copy as a new announcement"
                  onClick={() => onEdit(toDraft(a, true))}
                  disabled={busy}
                >
                  <Copy className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label="Delete"
                  danger
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm('Delete this announcement and its numbers? This cannot be undone.')
                    ) {
                      remove.mutate({ params: { id: a.id } });
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
          </article>
        );
      })}
      <p className="pt-2 text-xs text-black/50">
        One banner and one pop-up show at a time: the newest live one of each. Anyone who closes an
        announcement, or clicks its link, never sees it again on that device, even after you edit
        it. To reach them again, copy it as a new announcement.
      </p>
    </div>
  );
};

const ActionButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  children: React.ReactNode;
}> = ({ onClick, disabled, primary, children }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className={`rounded-full px-4 py-2 text-xs font-extrabold transition disabled:opacity-50 ${
      primary
        ? 'bg-[#fb6107] text-snow hover:bg-[#e15403]'
        : 'border border-black/15 text-black hover:border-black/40'
    }`}
  >
    {children}
  </button>
);

const IconButton: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, disabled, danger, children }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    disabled={disabled}
    className={`flex h-9 w-9 items-center justify-center rounded-full border border-black/10 transition disabled:opacity-50 ${
      danger ? 'text-danger hover:bg-danger/5' : 'text-black/70 hover:border-black/30'
    }`}
  >
    {children}
  </button>
);

/* ---------- The editor ---------- */

const field =
  'w-full rounded-xl border border-black/15 bg-white px-3 py-2.5 text-sm text-black outline-none transition placeholder:text-black/35 focus:border-[#fb6107] focus:ring-4 focus:ring-[#fb6107]/15';

const Label: React.FC<{ htmlFor: string; children: React.ReactNode; hint?: string }> = ({
  htmlFor,
  children,
  hint,
}) => (
  <label
    htmlFor={htmlFor}
    className="mb-1.5 flex items-baseline justify-between gap-2 text-xs font-bold text-black/70"
  >
    {children}
    {hint && <span className="font-semibold text-black/40">{hint}</span>}
  </label>
);

const Editor: React.FC<{ initial: Draft; onDone: () => void }> = ({ initial, onDone }) => {
  const [d, setD] = useState<Draft>(initial);
  const [upload, setUpload] = useState<{
    state: 'idle' | 'busy' | 'error';
    progress: number;
    error: string;
  }>({
    state: 'idle',
    progress: 0,
    error: '',
  });
  const [formError, setFormError] = useState('');
  const create = useAdminChange<Record<string, unknown>>('announcements', 'POST');
  const update = useAdminChange<Record<string, unknown>>('announcements', 'PATCH');
  const saving = create.isPending || update.isPending;
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((x) => ({ ...x, [k]: v }));
    setFormError('');
  };
  const isNew = !d.id;
  /** New ones and drafts are published by the main button; others are saved as they are. */
  const publishing = isNew || initial.status === 'draft';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onDone();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone, saving]);

  const pickFile = async (file: File) => {
    setUpload({ state: 'busy', progress: 0, error: '' });
    try {
      const prepared = await prepareCover(file);
      const url = await uploadCover(prepared.blob, (p) =>
        setUpload((u) => ({ ...u, progress: p }))
      );
      set('imageUrl', url);
      setUpload({ state: 'idle', progress: 1, error: '' });
    } catch (err) {
      setUpload({
        state: 'error',
        progress: 0,
        error: err instanceof CoverError ? err.message : 'The upload failed.',
      });
    }
  };

  const save = async (status: Status) => {
    setFormError('');
    if (d.kind === 'text' && !d.message.trim())
      return setFormError('Write the message for the banner.');
    if (d.kind === 'image' && !d.imageUrl) return setFormError('Add the image first.');
    if (d.kind === 'image' && !d.imageAlt.trim())
      return setFormError('Describe the image for people who cannot see it.');
    if (d.linkUrl && !d.linkLabel.trim())
      return setFormError('Add a short label for the link, like "See events".');
    const body = {
      ...d,
      status,
      startsAt: d.startsAt ? new Date(d.startsAt).toISOString() : null,
      endsAt: d.endsAt ? new Date(d.endsAt).toISOString() : null,
      linkUrl: d.linkUrl.trim() || null,
      imageUrl: d.kind === 'image' ? d.imageUrl : null,
    };
    try {
      if (isNew) await create.mutateAsync(body);
      else await update.mutateAsync(body);
      onDone();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save.');
    }
  };

  return (
    <Card
      title={isNew ? 'New announcement' : 'Edit announcement'}
      action={
        <button
          type="button"
          onClick={onDone}
          aria-label="Close the editor"
          className="flex h-8 w-8 items-center justify-center rounded-full text-black/60 transition hover:bg-black/[0.05]"
        >
          <X className="h-4 w-4" />
        </button>
      }
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save(publishing ? 'live' : d.status);
          }}
        >
          <fieldset>
            <legend className="mb-1.5 text-xs font-bold text-black/70">What kind?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    value: 'text',
                    label: 'Text banner',
                    hint: 'A strip at the top that people can close',
                    icon: Type,
                  },
                  {
                    value: 'image',
                    label: 'Image pop-up',
                    hint: 'Opens once when people visit',
                    icon: ImageIcon,
                  },
                ] as const
              ).map((k) => (
                <label
                  key={k.value}
                  className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${
                    d.kind === k.value
                      ? 'border-[#fb6107] bg-[#fb6107]/5'
                      : 'border-black/10 hover:border-black/25'
                  }`}
                >
                  <input
                    type="radio"
                    name="kind"
                    value={k.value}
                    checked={d.kind === k.value}
                    onChange={() => set('kind', k.value)}
                    className="sr-only"
                  />
                  <k.icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${d.kind === k.value ? 'text-[#e15403]' : 'text-black/50'}`}
                  />
                  <span>
                    <span className="block text-sm font-extrabold">{k.label}</span>
                    <span className="block text-xs text-black/55">{k.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {d.kind === 'image' && (
            <div className="space-y-3">
              <div>
                <span className="mb-1.5 block text-xs font-bold text-black/70">Image</span>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={upload.state === 'busy'}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-4 py-2 text-sm font-bold transition hover:border-black/40 disabled:opacity-60"
                  >
                    {upload.state === 'busy' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    {upload.state === 'busy'
                      ? `Uploading ${Math.round(upload.progress * 100)}%`
                      : d.imageUrl
                        ? 'Replace image'
                        : 'Upload image'}
                  </button>
                  <span className="text-xs text-black/45">JPG, PNG or WebP, up to 15 MB</span>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) pickFile(f);
                    }}
                  />
                </div>
                {upload.error && (
                  <p className="mt-1.5 text-xs font-semibold text-danger">{upload.error}</p>
                )}
              </div>
              <div>
                <Label htmlFor="ann-url">Or paste an image link</Label>
                <input
                  id="ann-url"
                  type="url"
                  inputMode="url"
                  value={d.imageUrl}
                  onChange={(e) => set('imageUrl', e.target.value.trim())}
                  placeholder="https://…"
                  className={field}
                />
              </div>
              <div>
                <Label htmlFor="ann-alt" hint={`${d.imageAlt.length}/160`}>
                  Describe the image
                </Label>
                <input
                  id="ann-alt"
                  value={d.imageAlt}
                  maxLength={160}
                  onChange={(e) => set('imageAlt', e.target.value)}
                  placeholder="For screen readers, e.g. Poster for the New Year sale"
                  className={field}
                />
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="ann-title" hint={`${d.title.length}/80 · optional`}>
              Headline
            </Label>
            <input
              id="ann-title"
              value={d.title}
              maxLength={80}
              onChange={(e) => set('title', e.target.value)}
              placeholder="e.g. New Year events are here"
              className={field}
            />
          </div>
          <div>
            <Label
              htmlFor="ann-message"
              hint={`${d.message.length}/280${d.kind === 'image' ? ' · optional' : ''}`}
            >
              Message
            </Label>
            <textarea
              id="ann-message"
              value={d.message}
              maxLength={280}
              rows={3}
              onChange={(e) => set('message', e.target.value)}
              placeholder="Keep it to a sentence or two."
              className={`${field} resize-y`}
            />
          </div>

          {d.kind === 'text' && (
            <fieldset>
              <legend className="mb-1.5 text-xs font-bold text-black/70">Look</legend>
              <div className="flex flex-wrap gap-2">
                {TONE_OPTIONS.map((t) => {
                  const T = TONES[t.value];
                  return (
                    <label
                      key={t.value}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        d.tone === t.value
                          ? 'border-black ring-2 ring-black/10'
                          : 'border-black/10 hover:border-black/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="tone"
                        value={t.value}
                        checked={d.tone === t.value}
                        onChange={() => set('tone', t.value)}
                        className="sr-only"
                      />
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full ${T.wrap}`}
                      >
                        <T.icon className="h-3 w-3" aria-hidden="true" />
                      </span>
                      {t.label}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div>
              <Label htmlFor="ann-link" hint="optional">
                Link
              </Label>
              <input
                id="ann-link"
                value={d.linkUrl}
                onChange={(e) => set('linkUrl', e.target.value.trim())}
                placeholder="/explore or https://…"
                className={field}
              />
            </div>
            <div>
              <Label htmlFor="ann-link-label">Button text</Label>
              <input
                id="ann-link-label"
                value={d.linkLabel}
                maxLength={30}
                onChange={(e) => set('linkLabel', e.target.value)}
                placeholder="See events"
                disabled={!d.linkUrl}
                className={`${field} disabled:bg-black/[0.03] disabled:text-black/40`}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="ann-start" hint="optional">
                Show from
              </Label>
              <input
                id="ann-start"
                type="datetime-local"
                value={d.startsAt}
                onChange={(e) => set('startsAt', e.target.value)}
                className={field}
              />
            </div>
            <div>
              <Label htmlFor="ann-end" hint="optional">
                Stop showing at
              </Label>
              <input
                id="ann-end"
                type="datetime-local"
                value={d.endsAt}
                min={d.startsAt || undefined}
                onChange={(e) => set('endsAt', e.target.value)}
                className={field}
              />
            </div>
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-xl bg-danger/10 px-3 py-2 text-sm font-semibold text-danger"
            >
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 border-t border-black/10 pt-4">
            <button
              type="submit"
              disabled={saving || upload.state === 'busy'}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-5 py-2.5 text-sm font-extrabold text-snow transition hover:bg-[#e15403] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {publishing
                ? d.startsAt && new Date(d.startsAt) > new Date()
                  ? 'Schedule'
                  : 'Publish now'
                : 'Save changes'}
            </button>
            {publishing && (
              <button
                type="button"
                disabled={saving || upload.state === 'busy'}
                onClick={() => save('draft')}
                className="rounded-full border border-black/15 px-5 py-2.5 text-sm font-bold transition hover:border-black/40 disabled:opacity-60"
              >
                Save as draft
              </button>
            )}
            <button
              type="button"
              onClick={onDone}
              className="px-3 py-2.5 text-sm font-bold text-black/60 hover:text-black"
            >
              Cancel
            </button>
          </div>
        </form>

        <div>
          <div className="mb-2 text-xs font-bold text-black/70">Preview</div>
          <Preview d={d} />
        </div>
      </div>
    </Card>
  );
};

/** What visitors will see, drawn in place rather than over the page. */
const Preview: React.FC<{ d: Draft }> = ({ d }) => {
  const tone = TONES[d.tone] ?? TONES.info;
  const empty = d.kind === 'text' ? !d.message && !d.title : !d.imageUrl;
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-black/10 bg-cream p-4"
      aria-label="Preview of the announcement"
    >
      {/* A sketch of the site behind it. */}
      <div className="mb-3 flex items-center justify-between rounded-xl bg-white px-3 py-2 shadow-sm">
        <span className="text-sm font-extrabold">Pingvite</span>
        <span className="flex gap-1.5">
          <span className="h-2 w-10 rounded-full bg-black/10" />
          <span className="h-2 w-10 rounded-full bg-black/10" />
        </span>
      </div>
      {empty ? (
        <p className="py-16 text-center text-sm text-black/45">
          {d.kind === 'text'
            ? 'Write a message to see the banner.'
            : 'Add an image to see the pop-up.'}
        </p>
      ) : d.kind === 'text' ? (
        <>
          <div className={`flex items-start gap-3 rounded-2xl px-4 py-3 shadow-xl ${tone.wrap}`}>
            <tone.icon className={`mt-0.5 h-5 w-5 shrink-0 ${tone.accent}`} aria-hidden="true" />
            <div className="min-w-0 flex-1 break-words text-sm leading-snug">
              {d.title && <span className="font-extrabold">{d.title} </span>}
              <span className="opacity-90">{d.message}</span>
            </div>
            {d.linkUrl && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-extrabold">
                {d.linkLabel || 'Link'} <ArrowRight className="h-3.5 w-3.5" />
              </span>
            )}
            <X className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-2" aria-hidden="true">
            <div className="h-24 rounded-xl bg-black/[0.06]" />
            <div className="grid grid-cols-3 gap-2">
              <div className="h-16 rounded-xl bg-black/[0.05]" />
              <div className="h-16 rounded-xl bg-black/[0.05]" />
              <div className="h-16 rounded-xl bg-black/[0.05]" />
            </div>
          </div>
        </>
      ) : (
        <div className="relative rounded-xl bg-ink/60 p-5">
          <div className="mx-auto max-w-sm overflow-hidden rounded-[20px] bg-white text-black shadow-2xl">
            <div className="relative">
              <img
                src={d.imageUrl}
                alt={d.imageAlt}
                className="max-h-72 w-full bg-black/5 object-contain"
              />
              <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink/70 text-snow">
                <X className="h-3.5 w-3.5" />
              </span>
            </div>
            {(d.title || d.message || d.linkUrl) && (
              <div className="p-4">
                {d.title && <div className="font-extrabold">{d.title}</div>}
                {d.message && <p className="mt-1 break-words text-sm text-black/70">{d.message}</p>}
                {d.linkUrl && (
                  <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#fb6107] px-4 py-2 text-xs font-extrabold text-snow">
                    {d.linkLabel || 'Link'} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
