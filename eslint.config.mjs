// Enforce React rules for new code. Existing effect violations are tracked by ESLint's suppression file.
import nextVitals from "eslint-config-next/core-web-vitals";

const config = [
  { ignores: [".local/**", "coverage/**", "test-results/**", "playwright-report/**"] },
  ...nextVitals,
  {
    files: ["src/Components/ui/**/*.{js,jsx}", "src/Components/short-interest/**/*.{js,jsx}"],
    rules: { "no-undef": "error", "no-unused-vars": "error" },
  },
];

export default config;
