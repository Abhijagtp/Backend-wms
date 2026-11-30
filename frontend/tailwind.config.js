/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0b1220', sidebar: '#0f1929', panel: '#111c2d', surface: '#19283b', elevated: '#213149', line: '#26374d', cyan: '#22d3ee', muted: '#94a3b8',
      },
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
