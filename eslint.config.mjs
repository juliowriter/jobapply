import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // New in eslint-config-next 16 (React Compiler rules). They flag existing,
    // working patterns (fetch-on-mount effects, functions declared below the
    // effect that calls them). Kept visible as warnings to fix incrementally.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  {
    files: ["tailwind.config.ts"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  globalIgnores([
    ".next/**", ".next-staging/**", ".next-previous/**", ".next-failed/**",
    "out/**", "build/**", "next-env.d.ts", "drizzle/**",
  ]),
]);
