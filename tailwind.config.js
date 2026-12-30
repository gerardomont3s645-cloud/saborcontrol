/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#faf7fd",
          100: "#f2eafd",
          200: "#e5d4fa",
          300: "#d0b2f2",
          400: "#b384e6",
          500: "#9254d1",
          600: "#6324ab",
          700: "#541c91",
          800: "#451777",
          900: "#37135f"
        },
        orange: "#ff7633",
        ink: "#1c1528",
        mutedink: "#5a5066",
        canvas: "#fcfafc",
        line: "#ebe5ef",
        rosepromo: "#a42e55"
      }
    }
  },
  plugins: []
};
