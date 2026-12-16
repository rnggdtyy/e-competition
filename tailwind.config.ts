import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          DEFAULT: "#1d9bf0",
          hover: "#1484d1",
          soft: "#eaf5fe",
          text: "#0c6bbd",
        },
        topbar: "#2c2f36",
      },
      boxShadow: {
        card: "0 2px 10px rgba(15, 23, 42, 0.04)",
        "card-hover": "0 8px 24px rgba(15, 23, 42, 0.07)",
        auth: "0 18px 48px rgba(15, 23, 42, 0.08), 0 2px 8px rgba(15, 23, 42, 0.03)",
        pop: "0 14px 36px rgba(15, 23, 42, 0.14)",
        "blue-glow": "0 8px 22px rgba(29, 155, 240, 0.32)",
      },
    },
  },
  plugins: [],
};

export default config;
