/** @type {import('tailwindcss').Config} */
const plugin = require('tailwindcss/plugin');
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sabon: ['"Sabon LT Std Roman"', '"Noto Serif TC"', 'serif'],
        sabonB: ['"Sabon LT Std Bold"', '"Noto Serif TC"', 'serif'],
        sabonI: ['"Sabon LT Std Italic"', '"Noto Serif TC"', 'serif'],
        sabonBI: ['"Sabon LT Std Bold Italic"', '"Noto Serif TC"', 'serif'],
        noto: ['"Noto Serif TC"', 'serif'],
        body: [
          '"Noto Serif TC"', // 中文優先
          '"Sabon LT Std Roman"', // 英文 fallback
          'serif'
        ],
      },
      fontSize: {
        h1: '58px',
        h2: '48px',
        h3: '36px',
        h4: '32px',
        h5: '24px',
        h6: '18px',
        h7: '14px',
        h8: '12px',
        p: '10px'
      },
      colors: {
        red: '#730202',
        michelin: '#BB2637',
        deep_red: '#400505',
        deep_brown: '#36291E',
        beige: '#D8CEC6',
        brown: '#59493B',
        danger: '#FF0004',
        board_l: '#BDB0A5',
        board_d: 'rgba(89,73,59,0.5)',
        alert: 'rgba(255,255,255,0.7)',
        cant_use: '#C75C68'
      },
      dropShadow: {
        btn_shadow: '5px 5px 4px rgba(0,0,0,0.5)',
      },
      borderRadius: {
        radius_10: '10px',
        radius_5: '5px'
      },
      screens: {
        '980': '980px',
        '580': '580px'
      }
    },
  },
  plugins: [
    plugin(function ({ addComponents }) {
      addComponents({
        '.the_charrts': {
          '@apply text-h8 sm:text-h7 md:text-h6 w-8 min-h-32 text-h6 sm:w-10 sm:min-h-36 sm:text-[20px] md:w-12 md:min-h-40 md:text-[22px] lg:text-h5 lg:w-14 lg:min-h-44 rounded-sm sm:rounded-md md:rounded-lg fixed right-5 overflow-hidden items-center justify-items-center font-noto font-bold text-deep_brown duration-300 ease-in-out': {},
        },
        '.icon': {
          '@apply absolute inset-0 w-full h-full transition-opacity duration-300 ease-in-out': {},
        },
        '.news-btn': {
          '@apply fixed left-5 overflow-hidden': {},
        },
        '.icon-btn-rwd': {
          '@apply w-[40px] h-[40px] sm:w-[43px] sm:h-[43px] md:w-[45px] md:h-[45px] lg:w-[50px] lg:h-[50px]': {},
        },
        '.btn-classic': {
          '@apply text-h8 sm:text-h7 md:text-h6 font-noto font-bold text-white bg-[#BB2637] hover:bg-[#730202] drop-shadow-btn_shadow rounded-[5px] md:rounded-[10px] duration-300 ease-in-out': {},
        },
        '.btn-login': {
          '@apply text-h8 sm:text-h7 md:text-h6 font-noto font-bold text-white bg-[#BB2637] hover:bg-[#730202] drop-shadow-btn_shadow rounded-radius_5 duration-300 ease-in-out flex h-fit py-[3px] items-center justify-center': {},
        },
        '.text-box': {
          '@apply text-h8 sm:text-h7 md:text-h6 w-full rounded-radius_5 text-end text-black placeholder-beige h-fit px-2 py-[2px] border-[3px] focus:outline-none focus:ring-2 focus:ring-board_l focus:border-board_l': {},
        },
        '.label-box': {
          '@apply flex w-full gap-2 justify-center items-center text-h8 sm:text-h7 md:text-h6': {},
        },
        '.password-dot': {
          'font-family': '"BigDotOnly", inherit',
          '-webkit-text-security': 'disc',
        },
        '.link': {
          '@apply text-board_l underline hover:text-michelin ease-in-out duration-300': {},
        },
        '.all-restaurant': {
          '@apply text-white border-2 border-white text-h7 md:text-[16px] lg:text-h6 rounded-[10px] px-[25px] py-[7px] drop-shadow-[2px_2px_2px_rgba(255,255,255,1)] shadow-inner shadow-white/30 hover:text-gray-400 hover:border-gray-400 duration-300 ease-in-out': {},
        },
        '.all-restaurant-phone': {
          '@apply opacity-100 hover:opacity-80 duration-300 ease-in-out': {},
        }
      })
    })
  ],
};
