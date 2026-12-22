/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        ink: {
          950: '#080b0f',
          900: '#0c1117',
          850: '#10161e',
          800: '#141c26',
          700: '#1c2733',
          600: '#283645',
          500: '#3a4c60',
        },
        lime: {
          450: '#b7f04a',
        },
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(183,240,74,0.18), 0 12px 40px -12px rgba(183,240,74,0.25)',
        panel: '0 20px 50px -30px rgba(0,0,0,0.9)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'slide-up': {
          from: { transform: 'translateY(12px)', opacity: '0' },
          to: { transform: 'translateY(0)', opacity: '1' },
        },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out',
        'slide-in-right': 'slide-in-right 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        'slide-up': 'slide-up 220ms ease-out',
      },
    },
  },
  plugins: [],
}
