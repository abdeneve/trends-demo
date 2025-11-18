import type { Config } from "tailwindcss";
import forms from "@tailwindcss/forms";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        background: "#020617",
        surface: "#0f172a",
        muted: "#94a3b8",
        accent: "#6366f1",
        success: "#22c55e",
        warn: "#facc15",
        danger: "#f87171",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        panel: "0 25px 50px -12px rgba(15, 23, 42, 0.55)",
      },
      borderRadius: {
        xl: "1rem",
      },
      maxWidth: {
        container: "1100px",
        "content-xl": "min(1600px, calc(100vw - 4rem))",
        "content-2xl": "min(1800px, calc(100vw - 6rem))",
      },
      gridTemplateColumns: {
        cards: "repeat(auto-fit, minmax(260px, 1fr))",
      },
    },
  },
  plugins: [forms()],
};

export default config;
