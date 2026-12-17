import React from 'react';

/** Hand-drawn green line. The parent must be positioned; pass its offset and height. */
export const BrushStroke: React.FC<{ className: string }> = ({ className }) => (
  <svg
    viewBox="0 0 220 12"
    preserveAspectRatio="none"
    className={`pointer-events-none absolute left-0 w-full text-[#7cb518] ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path d="M2 9C55 3 140 2 218 8" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
  </svg>
);

/** Puts the green line under the key words of a heading. */
export const Underlined: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="relative inline-block whitespace-nowrap">
    {children}
    <BrushStroke className="-bottom-1.5 h-2" />
  </span>
);
