/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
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
