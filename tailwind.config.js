/** @type {import('tailwindcss').Config} */
export default {
  // Le livrable ne scanne pas les écrans legacy non routés.
  content: ["./index.html", "./src/{App,main}.jsx", "./src/{context,lib,ui}/**/*.{js,jsx}", "./src/pages/*New.jsx"],
  theme: {
    extend: {
      colors: {
        ink: "#252824",
        paper: "#fbfaf7",
        sage: "#8e9c89",
        accent: "#bd7059",
      },
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        editorial: ["DM Sans", "sans-serif"],
      },
    },
  },
  plugins: [],
};
