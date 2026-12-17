/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        serif: ['Cormorant Garamond', 'serif'],
      },
      colors: {
        wine: {
          950: '#1a0714',
          900: '#240a1d',
          850: '#2b0918',
          800: '#3d0c22',
          700: '#4a0e2e',
          600: '#591130',
        },
        plum: {
          900: '#2b0f26',
          800: '#3b1332',
          700: '#4d193d',
        },
        dustyrose: {
          700: '#702945',
          600: '#8a3b58',
          400: '#b86b88',
        },
        silver: {
          100: '#f3eff2',
          200: '#e2d9df',
          300: '#d8dce3',
          400: '#9aa1ad',
          500: '#7a8290',
        },
      },
    },
  },
  plugins: [],
};
