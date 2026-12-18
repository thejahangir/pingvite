import { useEffect, useSyncExternalStore } from 'react';
import { trackFeature } from './track';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

/** Also read by the script in index.html, which applies the theme before the page draws. */
const STORAGE_KEY = 'pingvite_theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';
/** The browser bar colour for each theme; matches --c-white in index.css. */
const BAR_COLOUR: Record<Theme, string> = { light: '#ffffff', dark: '#1a1816' };

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function readChoice(): ThemeChoice {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    // Light unless the visitor picked dark, or picked following their device.
    return saved === 'dark' || saved === 'system' ? saved : 'light';
  } catch {
    return 'light';
  }
}

function resolve(choice: ThemeChoice): Theme {
  if (choice !== 'system') return choice;
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

/** Puts the theme on the page: the class Tailwind reads, and the browser bar colour. */
function apply(theme: Theme) {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  // Nothing to do, and pausing transitions would cut short any panel opening now.
  if (
    root.classList.contains('dark') === (theme === 'dark') &&
    meta?.getAttribute('content') === BAR_COLOUR[theme]
  ) {
    return;
  }
  // Colours switch at once rather than animating every element.
  root.classList.add('theme-switching');
  root.classList.toggle('dark', theme === 'dark');
  meta?.setAttribute('content', BAR_COLOUR[theme]);
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.classList.remove('theme-switching'))
  );
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const media = window.matchMedia(DARK_QUERY);
  const onSystemChange = () => {
    if (readChoice() === 'system') {
      apply(resolve('system'));
      listener();
    }
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    apply(resolve(readChoice()));
    listener();
  };
  media.addEventListener('change', onSystemChange);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    media.removeEventListener('change', onSystemChange);
    window.removeEventListener('storage', onStorage);
  };
}

const snapshot = () => `${readChoice()}:${resolve(readChoice())}`;

export function setThemeChoice(choice: ThemeChoice) {
  trackFeature('theme_change', choice);
  try {
    localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  apply(resolve(choice));
  notify();
}

/** The visitor's choice (light, dark or follow the device) and the theme in use now. */
export function useTheme(): { choice: ThemeChoice; theme: Theme } {
  const value = useSyncExternalStore(subscribe, snapshot, () => 'light:light');
  const [choice, theme] = value.split(':') as [ThemeChoice, Theme];
  // Keeps the browser bar colour right on first load.
  useEffect(() => apply(theme), [theme]);
  return { choice, theme };
}
