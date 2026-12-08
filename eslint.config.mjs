import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Existing operational forms intentionally reset derived UI state when
      // a drawer or preview changes lifecycle. Review these patterns separately
      // before adopting the newer React Compiler diagnostic as a hard error.
      "react-hooks/set-state-in-effect": "off"
    }
  },
  {
    files: ["backend/types/database-types.ts"],
    rules: {
      "@typescript-eslint/no-empty-object-type": "off"
    }
  },
  globalIgnores([".agents/**", ".next/**", "out/**", "build/**", "design-system/**", "next-env.d.ts", "node_modules/**"])
]);
