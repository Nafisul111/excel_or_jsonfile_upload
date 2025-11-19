/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    screens: {
      'xl': "1120px",
      'lg': "1024px",
      'md': "960px",
      'smd': "820px",
      'sm': "720px",
      'sx': "600px",
      'xs': "460px",
      'xxs': "20px",

    },
    extend: {},
  },
  plugins: [],
}

