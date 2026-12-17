import React from 'react';
import { Search } from 'lucide-react';
import { usePingvite } from '../context/PingviteContext';

/** Search for phones and tablets, where the top bar has no search box. */
export const MobileSearch: React.FC = () => {
  const { searchQuery, setSearchQuery } = usePingvite();
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        document.getElementById('upcoming-events')?.scrollIntoView();
      }}
      className="flex w-full max-w-xl items-center rounded-full border border-black/15 bg-white px-4 py-3 shadow-sm focus-within:border-[#fb6107] lg:hidden"
    >
      <Search className="mr-2 h-4 w-4 shrink-0 text-black/45" aria-hidden="true" />
      <input
        type="search"
        enterKeyHint="search"
        aria-label="Search events, artists, venues"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        placeholder="Search events, artists, venues..."
        className="w-full bg-transparent text-base text-black placeholder:text-black/55 focus:outline-none"
      />
    </form>
  );
};
