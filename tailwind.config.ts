import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: "#090914",
        charcoal: "#111226",
        slatecard: "#171936",
        violetAccent: {
          DEFAULT: "#8B5CF6",
          bright: "#A78BFA",
          muted: "rgba(139, 92, 246, 0.16)",
        },
        electric: {
          DEFAULT: "#3B82F6",
          bright: "#60A5FA",
          muted: "rgba(59, 130, 246, 0.16)",
        },
        cyanAccent: {
          DEFAULT: "#38BDF8",
          soft: "#A5B4FC",
        },
        // Keep legacy token keys mapped cohesively to the Midnight Purple & Electric Blue palette
        spotify: {
          DEFAULT: "#8B5CF6",
          bright: "#38BDF8",
          muted: "rgba(139, 92, 246, 0.16)",
        },
        blurple: {
          DEFAULT: "#3B82F6",
          bright: "#A5B4FC",
          muted: "rgba(59, 130, 246, 0.16)",
        },
        tunesimo: "#A855F7",
        statsfm: "#38BDF8",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        nameModern: ["var(--font-modern)", "system-ui", "sans-serif"],
        nameSakura: ["var(--font-sakura)", "cursive", "sans-serif"],
        nameMedieval: ["var(--font-medieval)", "serif"],
        name8bit: ["var(--font-8bit)", "monospace"],
        nameEditorial: ["var(--font-editorial)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glowGreen: "0 0 28px -6px rgba(139, 92, 246, 0.52)",
        glowBlurple: "0 0 28px -6px rgba(59, 130, 246, 0.5)",
        glowVioletBlue:
          "0 10px 30px -8px rgba(139, 92, 246, 0.45), 0 8px 24px -10px rgba(59, 130, 246, 0.42)",
      },
    },
  },
  plugins: [],
};

export default config;
