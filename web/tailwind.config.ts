/** @type {import('tailwindcss').Config} */
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        bengali: ["var(--font-bengali)", "var(--font-sans)", "sans-serif"]
      },
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-2": "rgb(var(--surface-2) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        faint: "rgb(var(--faint) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        brand: {
          DEFAULT: "rgb(var(--brand) / <alpha-value>)",
          hover: "rgb(var(--brand-hover) / <alpha-value>)",
          ink: "rgb(var(--brand-ink) / <alpha-value>)",
          contrast: "rgb(var(--brand-contrast) / <alpha-value>)",
          soft: "rgb(var(--brand-soft) / <alpha-value>)"
        },
        accent: "rgb(var(--accent) / <alpha-value>)",
        "accent-ink": "rgb(var(--accent-ink) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        "success-soft": "rgb(var(--success-soft) / <alpha-value>)",
        danger: "rgb(var(--danger) / <alpha-value>)"
      },
      borderRadius: {
        xl: "0.75rem",
        "2xl": "1rem"
      },
      boxShadow: {
        card: "0 1px 2px rgb(var(--shadow) / 0.04)",
        search: "0 1px 2px rgb(var(--shadow) / 0.04), 0 12px 32px rgb(var(--shadow) / 0.06)",
        pop: "0 8px 30px rgb(var(--shadow) / 0.14), 0 2px 8px rgb(var(--shadow) / 0.08)",
        sheet: "0 -8px 40px rgb(var(--shadow) / 0.22)"
      },
      transitionTimingFunction: {
        "out-quint": "cubic-bezier(0.22, 1, 0.36, 1)"
      },
      keyframes: {
        shimmer: {
          "100%": { transform: "translateX(100%)" }
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" }
        },
        "fade-up": {
          from: { opacity: "0", transform: "translateY(6px)" },
          to: { opacity: "1", transform: "translateY(0)" }
        },
        rise: {
          from: { opacity: "0", transform: "translateY(18px)" },
          to: { opacity: "1", transform: "translateY(0)" }
        },
        "sheet-up": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" }
        },
        "pop-in": {
          "0%": { transform: "scale(0.82)" },
          "60%": { transform: "scale(1.12)" },
          "100%": { transform: "scale(1)" }
        }
      },
      animation: {
        shimmer: "shimmer 1.4s infinite",
        "fade-in": "fade-in 0.2s ease-out",
        "fade-up": "fade-up 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        rise: "rise 0.6s cubic-bezier(0.22, 1, 0.36, 1) both",
        "sheet-up": "sheet-up 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
        "pop-in": "pop-in 0.26s cubic-bezier(0.22, 1, 0.36, 1)"
      }
    }
  },
  plugins: []
};
