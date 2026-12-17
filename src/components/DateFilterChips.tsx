import React from 'react';
import { CalendarDays, X } from 'lucide-react';
import { toDateKey, type DateFilter } from '../lib/dateFilter';

const PRESETS = [
  { id: 'any', label: 'Any date' },
  { id: 'today', label: 'Today' },
  { id: 'weekend', label: 'This weekend' },
  { id: 'month', label: 'This month' },
] as const;

export const chipClass = (active: boolean) =>
  `inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-2 text-xs font-bold transition ${
    active
      ? 'border-black bg-black text-white'
      : 'border-black/15 bg-white text-black hover:border-[#fb6107] hover:text-[#fb6107]'
  }`;

interface DateFilterChipsProps {
  value: DateFilter;
  onChange: (value: DateFilter) => void;
}

export const DateFilterChips: React.FC<DateFilterChipsProps> = ({ value, onChange }) => {
  const picked = typeof value === 'object' ? value.on : '';
  const pickedLabel =
    picked &&
    new Date(`${picked}T00:00:00`).toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });

  return (
    <>
      {PRESETS.map((preset) => (
        <button
          key={preset.id}
          type="button"
          aria-pressed={value === preset.id}
          onClick={() => onChange(preset.id)}
          className={chipClass(value === preset.id)}
        >
          {preset.label}
        </button>
      ))}

      {/* The real date input sits invisibly on top of the chip. */}
      <span
        className={`relative ${chipClass(Boolean(picked))} focus-within:ring-2 focus-within:ring-[#fb6107] focus-within:ring-offset-2`}
      >
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        {pickedLabel || 'Pick a date'}
        <input
          type="date"
          aria-label="Pick a date"
          value={picked}
          min={toDateKey(new Date())}
          onChange={(e) => onChange(e.target.value ? { on: e.target.value } : 'any')}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              // Older browsers open their own picker.
            }
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </span>
      {picked && (
        <button
          type="button"
          aria-label="Clear date"
          onClick={() => onChange('any')}
          className="-ml-1 shrink-0 rounded-full p-1.5 text-black/60 hover:bg-black/5 hover:text-black"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </>
  );
};
