import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#121212",
        charcoal: "#18181b",
        slatecard: "#1e1f24",
        spotify: {
          DEFAULT: "#1DB954",
          bright: "#1ed760",
          muted: "rgba(29, 185, 84, 0.16)",
        },
        blurple: {
          DEFAULT: "#5865F2",
          bright: "#7289da",
          muted: "rgba(88, 101, 242, 0.16)",
        },
        tunesimo: "#ec4899",
        statsfm: "#1DB954",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glowGreen: "0 0 28px -6px rgba(29, 185, 84, 0.45)",
        glowBlurple: "0 0 28px -6px rgba(88, 101, 242, 0.45)",
      },
    },
  },
  plugins: [],
};

export default config;
