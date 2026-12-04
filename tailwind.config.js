/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ivory: "#faf7f2", ink: "#14110f", gold: "#b8955a", sand: "#e8e0d2", mute: "#7a7167" },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: { card: "0 1px 2px rgba(20,17,15,.04), 0 14px 32px -14px rgba(20,17,15,.14)" },
    },
  },
  plugins: [],
};
