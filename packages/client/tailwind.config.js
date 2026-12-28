/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        felt: {
          DEFAULT: '#125b43',
          dark: '#0a3d2c',
          light: '#1c785a',
        },
        gold: {
          DEFAULT: '#e8b954',
          light: '#fae09e',
          dark: '#b38222',
        },
      },
    },
  },
  plugins: [],
};
