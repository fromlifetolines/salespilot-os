/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--color-primary)',
        'primary-hover': 'var(--color-primary-hover)',
        'on-primary': 'var(--color-on-primary)',
        'accent-action': 'var(--color-accent-action)',
        canvas: 'var(--color-canvas)',
        'surface-1': 'var(--color-surface-1)',
        'surface-2': 'var(--color-surface-2)',
        ink: 'var(--color-ink)',
        'ink-muted': 'var(--color-ink-muted)',
        'ink-subtle': 'var(--color-ink-subtle)',
        hairline: 'var(--color-hairline)',
        'hairline-strong': 'var(--color-hairline-strong)',
        'semantic-success': 'var(--color-semantic-success)',
        'semantic-success-bg': 'var(--color-semantic-success-bg)',
        'semantic-warning': 'var(--color-semantic-warning)',
        'semantic-warning-bg': 'var(--color-semantic-warning-bg)',
        'semantic-error': 'var(--color-semantic-error)',
        'semantic-error-bg': 'var(--color-semantic-error-bg)',
        'semantic-error-border': 'var(--color-semantic-error-border)',
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans TC"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        xs: '4px',
        sm: '6px',
        md: '8px',
        lg: '12px',
      },
      boxShadow: {
        modal: '0 10px 30px -10px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};
