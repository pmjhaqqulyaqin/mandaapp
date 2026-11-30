/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx}"
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
        },
        background: {
          light: '#FFFFFF',
          dark: '#0A0A0A',
          'dark-elevated': '#111111',
          'dark-surface': '#1A1A1A',
        },
        text: {
          primary: '#111827',
          secondary: '#6B7280',
          darkPrimary: '#F9FAFB',
          darkSecondary: '#9CA3AF',
        },
        border: {
          light: '#E5E7EB',
          dark: '#374151',
        },
        brand: {
          DEFAULT: '#188e63',
          hover: '#157a56',
        },
        success: '#10B981',
        warning: '#F59E0B',
        error: '#EF4444',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        heading: ['"Space Grotesk"', 'sans-serif'],
      },
      keyframes: {
        pan: {
          '0%': { backgroundPosition: '0% 100%' },
          '50%': { backgroundPosition: '100% 100%' },
          '100%': { backgroundPosition: '0% 100%' },
        },
      },
      animation: {
        'pan-slow': 'pan 80s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
