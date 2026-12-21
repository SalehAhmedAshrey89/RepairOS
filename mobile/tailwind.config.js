/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        ink: '#0B1014',
        charcoal: '#151C20',
        panel: '#1B252A',
        line: '#2D3A40',
        weld: '#43D9A3',
        amber: '#F0B429',
        danger: '#F97066',
        muted: '#A7B2B7',
      },
    },
  },
  plugins: [],
};
