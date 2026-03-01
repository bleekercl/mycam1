/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}', './store/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        shell: '#0f131c',
        panel: '#151b27',
        panelElevated: '#1a2434',
        borderSubtle: 'rgba(255,255,255,0.08)',
        accent: '#3bc8b6',
        accentSoft: '#2ba99a',
        warn: '#ffb347'
      },
      boxShadow: {
        panel: '0 10px 35px rgba(0,0,0,0.35)'
      }
    }
  },
  plugins: []
};
