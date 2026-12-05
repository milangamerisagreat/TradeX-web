/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: { sans: ['Manrope', 'system-ui', 'Segoe UI', 'Roboto', 'sans-serif'] },
      colors: {
        brand: { DEFAULT: '#2563EB', dark: '#1D4ED8', soft: '#DBEAFE' },
        profit: { DEFAULT: '#16A34A', soft: '#DCFCE7' },
        loss: { DEFAULT: '#DC2626', soft: '#FEE2E2' },
        night: { DEFAULT: '#0B1220', card: '#111A2E', line: '#1E293B' },
      },
    },
  },
  plugins: [],
};
