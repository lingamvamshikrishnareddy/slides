/** @type {import('tailwindcss').Config} */
export default {
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f5ff',
          100: '#e0ecff',
          200: '#c7dcff',
          300: '#9ec2ff',
          400: '#699cff',
          500: '#3b74f6',
          600: '#2557eb',
          700: '#1d43d8',
          800: '#1e38af',
          900: '#1e338a',
          950: '#172154'
        },
        canvas: {
          bg: '#f8fafc',
          stage: '#ffffff',
          dark: '#0f172a'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
      }
    }
  },
  plugins: []
};
