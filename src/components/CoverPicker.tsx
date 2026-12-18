import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ImagePlus,
  Link2,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { CoverError, prepareCover, uploadCover, type PreparedCover } from '../lib/coverUpload';
import type { CoverPhoto } from '../data/coverPhotos';
import type { CategoryDTO } from '../types/pingvite';
import { trackFeature } from '../lib/track';

type Status = 'idle' | 'preparing' | 'uploading' | 'error';

/**
 * The cover photo's upload, kept by the page so it carries on
 * while the host moves to the next step of the form.
 */
export function useCoverUpload(onUploaded: (url: string) => void) {
  const [status, setStatus] = useState<Status>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [isSmall, setIsSmall] = useState(false);
  /** Shown at once from the device, before the upload finishes. */
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  /** The address of the host's own photo, once saved. */
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const pending = useRef<PreparedCover | null>(null);
  const attempt = useRef(0);
  const onUploadedRef = useRef(onUploaded);
  onUploadedRef.current = onUploaded;

  useEffect(
    () => () => {
      if (localPreview) URL.revokeObjectURL(localPreview);
    },
    [localPreview]
  );

  const send = useCallback(async (cover: PreparedCover) => {
    const id = ++attempt.current;
    setStatus('uploading');
    setProgress(0);
    setError('');
    try {
      const url = await uploadCover(cover.blob, (f) => id === attempt.current && setProgress(f));
      if (id !== attempt.current) return;
      pending.current = null;
      setUploadedUrl(url);
      setStatus('idle');
      trackFeature('cover_upload');
      onUploadedRef.current(url);
    } catch (err) {
      if (id !== attempt.current) return;
      setStatus('error');
      setError(err instanceof Error ? err.message : 'We could not save your photo.');
    }
  }, []);

  const pick = useCallback(
    async (file: File) => {
      const id = ++attempt.current;
      setStatus('preparing');
      setError('');
      try {
        const cover = await prepareCover(file);
        if (id !== attempt.current) return;
        pending.current = cover;
        setIsSmall(cover.isSmall);
        setLocalPreview(URL.createObjectURL(cover.blob));
        await send(cover);
      } catch (err) {
        if (id !== attempt.current) return;
        setStatus('error');
        setError(err instanceof CoverError ? err.message : 'This photo could not be opened.');
      }
    },
    [send]
  );

  const retry = useCallback(() => {
    if (pending.current) void send(pending.current);
  }, [send]);

  /** Stops waiting on an upload, when the host picks something else. */
  const reset = useCallback(() => {
    attempt.current++;
    pending.current = null;
    setStatus('idle');
    setError('');
    setIsSmall(false);
  }, []);

  return {
    status,
    progress,
    error,
    isSmall,
    localPreview,
    uploadedUrl,
    canRetry: status === 'error' && pending.current !== null,
    busy: status === 'preparing' || status === 'uploading',
    pick,
    retry,
    reset,
  };
}

type Upload = ReturnType<typeof useCoverUpload>;

interface CoverPickerProps {
  value: string;
  onChange: (url: string) => void;
  presets: CoverPhoto[];
  /** The event's category: its photos are suggested first. */
  category: string;
  categories: CategoryDTO[];
  upload: Upload;
}

export const CoverPicker: React.FC<CoverPickerProps> = ({
  value,
  onChange,
  presets,
  category,
  categories,
  upload,
}) => {
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const suggested = presets.filter((p) => p.category === category);
  const chosenElsewhere = presets.some((p) => p.url === value && p.category !== category);
  const [showAll, setShowAll] = useState(false);
  // After a category change, a photo chosen from another category stays in view.
  useEffect(() => {
    if (chosenElsewhere) setShowAll(true);
    // Only when the category changes, so Hide still works afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);
  const categoryName = categories.find((c) => c.slug === category)?.name ?? 'this category';
  const otherGroups = categories
    .filter((c) => c.slug !== category)
    .map((c) => ({ ...c, photos: presets.filter((p) => p.category === c.slug) }))
    .filter((g) => g.photos.length > 0);
  const otherCount = otherGroups.reduce((n, g) => n + g.photos.length, 0);

  const tile = (photo: { label: string; url: string }, lazy = false) => (
    <button
      key={photo.url}
      type="button"
      onClick={() => choose(photo.url)}
      aria-pressed={value === photo.url}
      className={`overflow-hidden rounded-xl border-2 text-left transition ${
        value === photo.url ? 'border-[#7cb518]' : 'border-transparent opacity-80 hover:opacity-100'
      }`}
    >
      <img
        src={photo.url.replace(/([?&]w=)\d+/, '$1400')}
        alt=""
        loading={lazy ? 'lazy' : undefined}
        className="h-14 w-full bg-cream object-cover"
      />
      <div className="truncate bg-cream px-2 py-1 text-[10px] font-bold">{photo.label}</div>
    </button>
  );

  const isOwn = upload.uploadedUrl !== null && value === upload.uploadedUrl;
  const isPreset = presets.some((p) => p.url === value);
  const working = upload.busy || upload.status === 'error';
  // While their photo uploads, or if it failed, show it from the device.
  const previewSrc = (working || isOwn) && upload.localPreview ? upload.localPreview : value;

  const choose = (url: string) => {
    upload.reset();
    onChange(url);
  };

  const onFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (file) void upload.pick(file);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="block text-xs font-extrabold uppercase tracking-wider text-black/70">
          Cover photo
        </span>
        <span className="text-[11px] text-black/50">Shown on the event page and in lists</span>
      </div>

      {/* Preview, which is also the drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFiles(e.dataTransfer.files);
        }}
        className={`relative aspect-[16/9] overflow-hidden rounded-2xl border-2 bg-cream transition ${
          dragging ? 'border-dashed border-[#fb6107]' : 'border-transparent'
        }`}
      >
        {previewSrc ? (
          <img src={previewSrc} alt="Cover preview" className="h-full w-full object-cover" />
        ) : null}

        {/* Status over the photo */}
        {upload.busy && (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 to-transparent p-4 pt-10 text-snow">
            <div className="flex items-center gap-2 text-xs font-bold" role="status">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {upload.status === 'preparing'
                ? 'Preparing your photo…'
                : `Uploading… ${Math.round(upload.progress * 100)}%`}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-snow/25">
              <div
                className="h-full rounded-full bg-[#fb6107] transition-[width] duration-200"
                style={{
                  width: `${upload.status === 'preparing' ? 5 : Math.max(5, upload.progress * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
        {isOwn && !upload.busy && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink/60 px-2.5 py-1 text-[11px] font-bold text-snow backdrop-blur-sm">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Your photo
          </span>
        )}
        {dragging && (
          <div className="absolute inset-0 grid place-items-center bg-ink/50 text-sm font-extrabold text-snow">
            Drop your photo here
          </div>
        )}
      </div>

      {upload.status === 'error' && (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-danger/10 px-3 py-2 text-xs font-semibold text-danger"
        >
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {upload.error}
          </span>
          {upload.canRetry && (
            <button
              type="button"
              onClick={upload.retry}
              className="inline-flex items-center gap-1 font-extrabold underline underline-offset-2"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try again
            </button>
          )}
        </div>
      )}
      {isOwn && upload.isSmall && !upload.busy && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rust">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          This photo is quite small and may look soft on large screens.
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          disabled={upload.busy}
          className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[#fb6107] hover:text-snow disabled:opacity-50"
        >
          {isOwn ? (
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          {isOwn ? 'Change photo' : 'Upload your photo'}
        </button>
        <span className="text-xs text-black/55">
          JPG, PNG or WebP up to 15 MB. Landscape, 1600 px wide or more, looks best.
          <span className="hidden sm:inline"> You can also drag it onto the preview.</span>
        </span>
      </div>

      <div className="mt-4 text-[11px] font-extrabold uppercase tracking-wider text-black/55">
        Or pick one of ours
        <span className="font-bold normal-case tracking-normal text-black/45">
          {' '}
          · suggested for {categoryName}
        </span>
      </div>
      <div className={`mt-2 grid grid-cols-3 gap-2 ${upload.uploadedUrl ? 'sm:grid-cols-4' : ''}`}>
        {upload.uploadedUrl && tile({ label: 'Your photo', url: upload.uploadedUrl })}
        {suggested.map((photo) => tile(photo))}
      </div>

      {otherCount > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            aria-expanded={showAll}
            aria-controls="cover-all-photos"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-black/65 hover:text-black"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-200 ${showAll ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
            {showAll ? 'Hide other photos' : `More photos (${otherCount})`}
          </button>
          <div
            id="cover-all-photos"
            data-state={showAll ? 'open' : 'closed'}
            inert={!showAll}
            className="motion-collapse"
          >
            <div>
              <div className="space-y-3 pt-3">
                {otherGroups.map((group) => (
                  <div key={group.slug}>
                    <div className="mb-1.5 text-[11px] font-bold text-black/55">{group.name}</div>
                    <div className="grid grid-cols-3 gap-2">
                      {group.photos.map((photo) => tile(photo, true))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      <button
        type="button"
        onClick={() => setShowLink((v) => !v)}
        aria-expanded={showLink}
        aria-controls="cover-link"
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-black/65 hover:text-black"
      >
        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
        {showLink ? 'Hide image link' : 'Use an image link instead'}
      </button>
      <div
        id="cover-link"
        data-state={showLink ? 'open' : 'closed'}
        inert={!showLink}
        className="motion-collapse"
      >
        <div>
          <input
            type="url"
            value={isOwn || isPreset ? '' : value}
            onChange={(e) => choose(e.target.value)}
            placeholder="https://…"
            aria-label="Image link"
            className="mt-2 w-full rounded-xl border border-black/15 bg-white px-3.5 py-2 text-xs text-black focus:border-[#fb6107] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
