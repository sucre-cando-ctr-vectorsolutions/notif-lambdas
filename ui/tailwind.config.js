export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'vector-primary': 'var(--lumo-primary-color)',
        'vector-primary-contrast': 'var(--lumo-primary-contrast-color)',
        'vector-error': 'var(--lumo-error-color)',
        'vector-warning': 'var(--lumo-warning-color)',
        'vector-success': 'var(--lumo-success-color)',
      }
    },
  },
  plugins: [],
}
