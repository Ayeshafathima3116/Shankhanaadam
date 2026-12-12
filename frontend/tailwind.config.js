/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        palette: {
          sand: '#E8D5B5',
          cream: '#F7F1E5',
          brown: '#8A5A2A',
          maroon: '#71352D',
          gold: '#C49B43',
        },
        gandham: {
          50: '#F7F1E5',
          100: '#F2E5CF',
          200: '#E8D5B5',
          300: '#DCBE8F',
          400: '#C49B43',
        },
        sandal: {
          400: '#A67342',
          500: '#8A5A2A',
          600: '#764B22',
          700: '#5F3B19',
          800: '#492C11',
          900: '#361E0B',
        },
        // Primary ink & deep sanctum anchor (warm sandal-maroon, zero cold blue)
        navy: {
          950: '#361E13',
          900: '#4D2B1B',
          850: '#5E3622',
          800: '#71352D',
          700: '#8A5A2A',
        },
        maroon: {
          950: '#461E19',
          900: '#5A2821',
          800: '#71352D',
          700: '#8A5A2A',
        },
        gold: {
          100: '#F7F1E5',
          200: '#E8D5B5',
          300: '#E0BE71',
          400: '#D1AA56',
          500: '#C49B43',
          600: '#9E782B',
          700: '#79591C',
        },
        ivory: {
          50: '#F7F1E5',
          100: '#EFE3CF',
          200: '#E8D5B5',
          300: '#D4B98D',
        },
        saffron: {
          300: '#E8C57B',
          400: '#D7AE5A',
          500: '#C49B43',
          600: '#8A5A2A',
          700: '#6E451E',
        },
      },
      fontFamily: {
        display: ['"Cinzel"', 'Georgia', 'serif'],
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        telugu: ['"Noto Serif Telugu"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 30px -10px rgba(113, 53, 45, 0.14)',
        elevated: '0 20px 50px -15px rgba(70, 30, 25, 0.24)',
        gold: '0 8px 25px -6px rgba(196, 155, 67, 0.36)',
      },
      backgroundImage: {
        'temple-lattice':
          'radial-gradient(circle at 1px 1px, rgba(196, 155, 67, 0.18) 1px, transparent 0)',
      },
      backgroundSize: {
        lattice: '26px 26px',
      },
    },
  },
  plugins: [],
};
