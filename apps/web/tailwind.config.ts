import type { Config } from "tailwindcss";

// EdenFrame brand palette, sampled from the logo: near-black charcoal ground,
// warm cream type, electric lime accent ("Frame" + the open door panel).
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: "#0F0F12",
          950: "#0A0A0C",
          900: "#0F0F12",
          800: "#15151A",
          700: "#1C1C22",
          600: "#25252D",
          500: "#32323C",
        },
        cream: {
          DEFAULT: "#F5F2E8",
          muted: "#BDB9AE",
        },
        eden: {
          DEFAULT: "#C6F31C",
          soft: "#DAF86A",
          deep: "#9DC40C",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(198,243,28,0.35), 0 8px 30px -6px rgba(198,243,28,0.45)",
        card: "0 1px 0 0 rgba(245,242,232,0.04) inset, 0 20px 40px -24px rgba(0,0,0,0.8)",
      },
    },
  },
  plugins: [],
};

export default config;
