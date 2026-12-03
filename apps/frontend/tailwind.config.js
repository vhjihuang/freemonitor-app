module.exports = {
    darkMode: ['class'],
    content: [
    './src/app/**/*.{js,jsx,ts,tsx}',
    './src/components/**/*.{js,jsx,ts,tsx}',
  ],
  future: {
    hoverOnlyWhenSupported: true,
  },
  theme: {
  	extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
  		borderRadius: {
  			lg: 'var(--radius)',
        md: '0.5rem',
        sm: '0.375rem'
  		},
  		colors: {
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			success: 'hsl(var(--success))',
  			warning: 'hsl(var(--warning))',
  			'warning-foreground': 'hsl(var(--warning-foreground))',
  			info: 'hsl(var(--info))',
  			danger: 'hsl(var(--danger))',
  			highlight: 'hsl(var(--highlight))',
  			'highlight-foreground': 'hsl(var(--highlight-foreground))',
  			'severity-error': 'hsl(var(--severity-error))',
  			'success-badge': 'hsl(var(--success-badge))',
  			'warning-badge': 'hsl(var(--warning-badge))',
  			'danger-badge': 'hsl(var(--danger-badge))',
  			'success-foreground': 'hsl(var(--success-foreground))',
  			'danger-foreground': 'hsl(var(--danger-foreground))',
  			'surface-invert': 'hsl(var(--surface-invert))',
  			'surface-invert-foreground': 'hsl(var(--surface-invert-foreground))',
  			'surface-invert-muted': 'hsl(var(--surface-invert-muted))',
  			'surface-invert-accent': 'hsl(var(--surface-invert-accent))',
  			'surface-invert-accent-start': 'hsl(var(--surface-invert-accent-start))',
  			'surface-invert-link': 'hsl(var(--surface-invert-link))',
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
  	}
  },
  plugins: [
    require("tailwindcss-animate"),
    function({ addBase, addComponents, addUtilities, theme }) {
      addUtilities({
        '.scrollbar-hide': {
          '-ms-overflow-style': 'none',
          'scrollbar-width': 'none',
          '&::-webkit-scrollbar': {
            display: 'none'
          }
        },
        '.scrollbar-thin': {
          'scrollbar-width': 'thin',
          '&::-webkit-scrollbar': {
            width: '6px',
            height: '6px'
          }
        }
      })
    }
  ],
  corePlugins: {
    preflight: true,
  },
}