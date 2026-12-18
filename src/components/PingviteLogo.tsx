import React from 'react';

interface PingviteLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  /** White lettering, for dark photos. */
  onDark?: boolean;
}

export const PingviteLogo: React.FC<PingviteLogoProps> = ({
  size = 'md',
  showTagline = false,
  onDark = false,
}) => {
  const iconDim = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-2xl' : 'text-[22px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconDim} relative flex items-center justify-center rounded-2xl bg-[#fb6107] text-snow shadow-sm`}
      >
        <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M8 10.5C8 8.567 9.567 7 11.5 7H22.5C26.09 7 29 9.91 29 13.5C29 17.09 26.09 20 22.5 20H14.5V28.5C14.5 29.052 14.052 29.5 13.5 29.5H10.5C9.119 29.5 8 28.381 8 27V10.5Z"
            fill="currentColor"
          />
          <circle cx="22" cy="13.5" r="3" fill="#f3de2c" />
        </svg>
        <span
          className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 ${onDark ? 'border-ink' : 'border-white'} bg-[#7cb518]`}
          aria-hidden="true"
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-extrabold tracking-tight ${onDark ? 'text-snow' : 'text-black'}`}
        >
          Ping<span className="text-[#fb6107]">vite</span>
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-olive">
            pingvite.in
          </span>
        )}
      </div>
    </div>
  );
};
