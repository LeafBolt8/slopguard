import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      ".agents/**",
      ".claude/**",
      "playwright-report/**",
      "test-results/**",
      "next-env.d.ts",
    ],
  },
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  // Untrusted text reaches a terminal only through the sanitizer. Core kernels,
  // every future detection module and the CLI must call safeWriteStdout /
  // safeWriteStderr instead of touching the raw streams.
  {
    files: ["src/lib/core/**/*.ts", "src/lib/modules/**/*.ts", "src/cli/**/*.ts"],
    ignores: ["src/lib/core/terminal-sanitizer.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='stdout'][property.name='write']",
          message:
            "Write terminal output with safeWriteStdout from @/lib/core/terminal-sanitizer, never process.stdout.write.",
        },
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='stderr'][property.name='write']",
          message:
            "Write terminal output with safeWriteStderr from @/lib/core/terminal-sanitizer, never process.stderr.write.",
        },
      ],
    },
  },
];

export default config;
