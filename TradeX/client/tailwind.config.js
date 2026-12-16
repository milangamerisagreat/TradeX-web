/** @type {import('tailwindcss').Config} */
// UI THEME: glass design system, ONE theme colour (azure blue).
// Colours that change between light and dark are CSS variables (see src/index.css),
// so existing classes like `bg-brand` or `border-line` re-theme automatically.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Sora', 'Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: { DEFAULT: 'rgb(var(--brand) / <alpha-value>)', dark: 'rgb(var(--brand-dark) / <alpha-value>)', soft: 'rgb(var(--brand-soft) / <alpha-value>)' },
        profit: { DEFAULT: '#16A34A', soft: 'rgba(34,197,94,0.16)' },
        loss: { DEFAULT: '#E11D48', soft: 'rgba(244,63,94,0.15)' },
        // Semantic surface tokens (full colour values, defined per theme in index.css)
        line: 'var(--line)',
        hover: 'var(--hover)',
        soft: 'var(--soft)',
        glass: 'var(--glass)',
      },
      boxShadow: {
        glass: 'var(--shadow)',
        glow: 'var(--glow)',
      },
      backdropBlur: { xs: '4px' },
    },
  },
  plugins: [],
};
