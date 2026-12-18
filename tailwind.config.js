/** A theme colour that keeps Tailwind's opacity modifiers, such as text-black/60. */
const v = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Dark mode follows a class on <html>, set before the page draws (see index.html).
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Theme colours: each is a CSS variable that swaps in dark mode (see index.css).
        // white is the page and card surface, black is text and lines.
        white: v('white'),
        black: v('black'),
        cream: v('cream'),
        canvas: v('canvas'),
        limewash: v('limewash'),
        warm: v('warm'),
        paper: v('paper'),
        olive: { DEFAULT: v('olive'), deep: v('olive-deep') },
        rust: v('rust'),
        danger: v('danger'),
        'sea-ink': v('sea-ink'),
        // Fixed colours for text and shades over photos and brand orange, in both themes.
        snow: 'rgb(255 255 255 / <alpha-value>)',
        ink: 'rgb(0 0 0 / <alpha-value>)',
        brand: {
          tangerine: '#fb6107',
          amber: '#fbb02d',
          sunburst: '#f3de2c',
          lime: '#7cb518',
          olive: '#5c8001',
        },
        surface: {
          white: '#FFFFFF',
          warm: '#F9F8F6',
          subtle: '#FAFAFA',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '20px',
        'card-lg': '24px',
      },
      boxShadow: {
        editorial: '0 4px 20px -2px rgba(0, 0, 0, 0.06), 0 2px 6px -1px rgba(0, 0, 0, 0.04)',
        'editorial-hover': '0 14px 34px -6px rgba(251, 97, 7, 0.12), 0 6px 16px -4px rgba(0, 0, 0, 0.08)',
      },
    },
  },
  plugins: [],
};
