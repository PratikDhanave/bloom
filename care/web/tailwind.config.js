/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Google-inspired white palette with Material Design 3 colors
        // Neutral grays
        google: {
          50: '#f8f9fa',   // Google white
          100: '#e9ecef',  // Google light gray
          200: '#dee2e6',  // Google border gray
          300: '#ced4da',
          400: '#6c757d',  // Google text gray
          500: '#212529',  // Google primary text
          600: '#1d1f21',  // Google dark text
          700: '#0f1111',
          800: '#0f1111',
          900: '#0f1111',
          // Google Blue (primary brand color) - extended scale
          50: '#e8f0fe',
          100: '#d2e3fc',
          200: '#b9d4f3',
          300: '#91bcff',
          400: '#64b0f0',
          500: '#4285f4',  // Google primary blue
          600: '#3b78e6',
          700: '#3367d6',
          800: '#2f57cb',
          900: '#1d43a3',
        },
        // Google Green
        googleSuccess: {
          50: '#e8f5e9',
          100: '#c8e6c9',
          200: '#a5d6a7',
          300: '#81c784',
          400: '#66bb6a',
          500: '#4caf50',  // Google green
          600: '#43a047',
          700: '#388e3c',
          800: '#2e7d32',
          900: '#1b5e20',
        },
        // Google Red
        googleDanger: {
          50: '#ffebee',
          100: '#ffcdd2',
          200: '#ef9a9a',
          300: '#e57373',
          400: '#ef5350',
          500: '#f44336',  // Google red
          600: '#f05634',
          700: '#e53935',
          800: '#d32f2f',
          900: '#c62828',
        },
        // Google Yellow/Amber
        googleWarning: {
          50: '#fff8e1',
          100: '#ffecb3',
          200: '#ffe082',
          300: '#ffd54f',
          400: '#ffca28',
          500: '#ffab00',  // Google amber
          600: '#f57c00',
          700: '#e65100',
          800: '#e65100',
          900: '#e65100',
        },
      },
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'monospace'],
      },
      keyframes: {
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(100%)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'slide-in': 'slide-in 0.25s ease-out',
      },
    },
  },
  plugins: [],
};