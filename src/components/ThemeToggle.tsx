import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { setThemeChoice, useTheme, type ThemeChoice } from '../lib/theme';

const CHOICES: Array<{ id: ThemeChoice; label: string; Icon: typeof Sun }> = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'Same as device', Icon: Monitor },
];

/** The same three choices as a row of buttons, for the phone menu. */
export const ThemeSwitch: React.FC = () => {
  const { choice } = useTheme();
  return (
    <div role="radiogroup" aria-label="Theme" className="flex rounded-full bg-cream p-1">
      {CHOICES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={choice === id}
          onClick={() => setThemeChoice(id)}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-xs font-bold transition ${
            choice === id ? 'bg-white text-black shadow-sm' : 'text-black/60'
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {id === 'system' ? 'Device' : label}
        </button>
      ))}
    </div>
  );
};
