const plugin = require('tailwindcss/plugin');

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    './pages/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        background: '#090B0A',
        card: '#111513',
        accent: '#B6F36B',
        primary: '#F5F7F4',
        secondary: '#A2AAA4',
        border: '#29312B',
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui'],
      },
      boxShadow: {
        neon: '0 0 8px #B6F36B',
      },
    },
  },
  plugins: [
    plugin(function ({ addUtilities }) {
      addUtilities({
        '.no-scrollbar::-webkit-scrollbar': { display: 'none' },
        '.no-scrollbar': { '-ms-overflow-style': 'none', 'scrollbar-width': 'none' },
      });
    }),
  ],
};
