import React, { useState } from 'react';
import { Check, Copy, MessageCircle } from 'lucide-react';
import { getPingUrl } from '../lib/pings';

/** Ways to send a shortlist to friends. */
export const PingLink: React.FC<{ slug: string }> = ({ slug }) => {
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = getPingUrl(slug);
  const message = `Which of these are you in for? Vote here, no login needed: ${url}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(null), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      <input
        readOnly
        value={url}
        aria-label="Link to your shortlist"
        onFocus={(e) => e.target.select()}
        className="w-full rounded-xl border border-black/15 bg-[#F9F8F6] px-3.5 py-3 text-sm text-black focus:border-[#fb6107] focus:outline-none"
      />
      <div className="mt-3 flex flex-wrap gap-2.5">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#fb6107] px-5 py-3 text-sm font-extrabold text-white transition-colors hover:bg-[#e15403]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Send on WhatsApp
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-black/15 bg-white px-5 py-3 text-sm font-extrabold text-black transition-colors hover:border-[#fb6107]"
        >
          {copied ? (
            <Check className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4" aria-hidden="true" />
          )}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p className="mt-2 text-xs font-medium text-black/70" aria-live="polite">
        {copied === false && 'Copying is blocked here. Select the link above and copy it yourself.'}
      </p>
    </div>
  );
};
