import type { Config } from "tailwindcss";

// Clean CRM palette: white surfaces on a light-grey canvas, slate text (ink), one blue accent (brand), red for danger (margin).
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0F172A", soft: "#334155", faint: "#64748B" },
        paper: { DEFAULT: "#FFFFFF", tint: "#F4F6FA", deep: "#E4E7EC" },
        brand: { DEFAULT: "#2563EB", deep: "#1D4ED8", soft: "#EFF4FF" },
        margin: { DEFAULT: "#DC2626", soft: "#FEE2E2" },
        graphite: { DEFAULT: "#64748B", light: "#94A3B8" },
        leaf: { DEFAULT: "#15803D", soft: "#DCFCE7" },
        sun: { DEFAULT: "#B45309", soft: "#FEF3C7" },
      },
      fontFamily: {
        display: ['"Golos Text"', "system-ui", "sans-serif"],
        sans: ['"Golos Text"', "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1rem" }],
      },
      borderRadius: { ctl: "8px", panel: "12px" },
      maxWidth: { prose: "68ch" },
    },
  },
  plugins: [],
} satisfies Config;
