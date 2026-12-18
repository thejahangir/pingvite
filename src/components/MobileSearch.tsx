import React from 'react';
import { SearchBox } from './SearchBox';

/** Search for phones and tablets, where the top bar has no search box. */
export const MobileSearch: React.FC = () => (
  <div className="w-full max-w-xl text-black lg:hidden">
    <SearchBox
      className="rounded-full border border-black/15 bg-white px-4 py-3 shadow-sm focus-within:border-[#fb6107]"
      inputClassName="text-base placeholder:text-black/55"
    />
  </div>
);
