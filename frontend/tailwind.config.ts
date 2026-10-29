import type { Config } from "tailwindcss";

// "Exercise book" palette: ink, paper, grid, margin rule, graphite.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#1C2B5A", soft: "#2E4180", faint: "#5468A8" },
        paper: { DEFAULT: "#FBFCFE", tint: "#EEF2FA", deep: "#E3E9F4" },
        margin: { DEFAULT: "#C8433A", soft: "#F6DEDB" },
        graphite: { DEFAULT: "#5B6475", light: "#8A93A6" },
        leaf: { DEFAULT: "#2F7D5B", soft: "#DDEFE6" },
        sun: { DEFAULT: "#B7791F", soft: "#FBF0DA" },
      },
      fontFamily: {
        display: ['"Unbounded"', "system-ui", "sans-serif"],
        sans: ['"Golos Text"', "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
      },
      borderRadius: { ctl: "10px", panel: "14px" },
      maxWidth: { prose: "68ch" },
    },
  },
  plugins: [],
} satisfies Config;
