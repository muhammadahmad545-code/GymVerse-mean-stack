/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
// Competition red, the colour of a 25 kg plate.
        brand: {
          50: '#fdf1ef', 100: '#fbdfdb', 200: '#f6bdb6', 300: '#ef8f85', 400: '#ea6256',
          500: '#e03a2d', 600: '#cf2318', 700: '#ab1b12', 800: '#8a1a13', 900: '#6f1a15',
        },
        // Neutral greys: chalk at the light end, rubber flooring at the dark end.
        ink: {
          50: '#f3f4f2', 100: '#e9ebe9', 200: '#dcdfdd', 300: '#c4c9c8', 400: '#99a1a3',
          500: '#646c6f', 600: '#4c5356', 700: '#363c3e', 800: '#25292b', 900: '#17191a', 950: '#0f1112',
        },
        plate: { red: '#cf2318', blue: '#1b5fb8', yellow: '#f0b400', green: '#1a7f45' },
      },
      fontFamily: {
        sans: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Archivo', 'ui-sans-serif', 'system-ui', 'sans-serif'],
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
