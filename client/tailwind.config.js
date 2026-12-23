// Surfaces, text and lines read CSS variables (styles.scss), so a white board or a printed page can switch back to light.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;
const scale = (kind, steps) => Object.fromEntries(steps.map((n) => [n, v(`${kind}-${n}`)]));
const tint = (name, steps) => Object.fromEntries(steps.map((n) => [n, v(name)]));
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const DARK = [600, 700, 800, 900];

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
// Volt: the accent. Bright on charcoal, always with near-black text on top of it.
        brand: {
          50: '#f8ffe3', 100: '#efffba', 200: '#e3ff85', 300: '#d8ff57', 400: '#d0ff3f',
          500: '#c6fa28', 600: '#b6ea14', 700: '#8fbc00', 800: '#4f6800', 900: '#2b3900',
        },
        // Neutral greys: chalk at the light end, rubber flooring at the dark end.
        ink: {
          50: '#f3f4f2', 100: '#e9ebe9', 200: '#dcdfdd', 300: '#c4c9c8', 400: '#99a1a3',
          500: '#646c6f', 600: '#4c5356', 700: '#363c3e', 800: '#25292b', 900: '#17191a', 950: '#0f1112',
        },
        // Always the same, on any surface.
        paper: '#ffffff', coal: '#0f1112', steel: '#a3aaad',
        plate: { red: '#cf2318', blue: '#1b5fb8', yellow: '#f0b400', green: '#1a7f45' },
      },
      backgroundColor: {
        white: v('surface'),
        ink: scale('bg', STEPS),
        brand: tint('tint-volt', [50, 100]), red: tint('tint-red', [50, 100]),
        emerald: tint('tint-green', [50, 100]), amber: tint('tint-amber', [50, 100]),
      },
      textColor: {
        ink: scale('text', STEPS),
        brand: tint('text-volt', DARK), red: tint('text-red', DARK),
        emerald: tint('text-green', DARK), amber: tint('text-amber', DARK),
      },
      borderColor: {
        ink: scale('line', STEPS),
        brand: tint('line-volt', [100, 200]), red: tint('line-red', [100, 200, 300]),
        emerald: tint('line-green', [100, 200]), amber: tint('line-amber', [100, 200, 300]),
      },
      fontFamily: {
        sans: ['Barlow', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Saira', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      maxWidth: { page: '84rem' },
      keyframes: {
        'fade-up': { '0%': { opacity: '0', transform: 'translateY(18px)' }, '100%': { opacity: '1', transform: 'none' } },
      },
      animation: {
        'fade-up': 'fade-up 0.7s cubic-bezier(0.16, 1, 0.3, 1) both',
      },
      boxShadow: {
        lift: '0 24px 48px -28px rgba(15, 17, 18, 0.45)',
      },
    },
  },
  plugins: [],
};
