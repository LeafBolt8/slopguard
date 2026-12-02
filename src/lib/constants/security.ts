/**
 * Security, scoring and storage constants.
 *
 * Zero magic numbers elsewhere in the codebase: scanners, the CLI and the store
 * import every threshold from this module.
 */

export const EXIT_CODES = {
  PASS: 0,
  POLICY_VIOLATION: 1,
  RUNTIME_ERROR: 2,
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];

export const RISK_THRESHOLDS = {
  LOW_MAX: 24,
  MEDIUM_MAX: 59,
  HIGH_MAX: 79,
  CRITICAL_MIN: 80,
  BLOCK_MIN: 60,
} as const;

export const SUPPLY_CHAIN_WEIGHTS = {
  NON_EXISTENT_PACKAGE: 95,
  DANGEROUS_LIFECYCLE_SCRIPT: 45,
  TYPOSQUAT_PROXIMITY: 35,
  NEW_PACKAGE_AGE: 25,
  LOW_WEEKLY_DOWNLOADS: 20,
  SINGLE_MAINTAINER: 10,
  MISSING_REPOSITORY: 10,
} as const;

export const RISK_SCORE_MIN = 0;
export const RISK_SCORE_MAX = 100;

export const BLOCKED_STAGED_FILES = {
  patterns: [".env", ".env.*", "*.pem", "*.key", "*.p12", "*.pfx", "id_rsa", "id_ed25519"],
  allowlist: [".env.example", ".env.sample", ".env.template"],
} as const;

export const ENTROPY_CONFIG = {
  ENTROPY_MIN_LENGTH: 20,
  ENTROPY_THRESHOLD_BITS: 3.8,
  MAX_SCAN_LINE_LENGTH: 4096,
} as const;

export const LIFECYCLE_SCRIPT_NAMES = ["preinstall", "install", "postinstall"] as const;

export const DANGEROUS_LIFECYCLE_PATTERNS = [
  "curl",
  "wget",
  "bash",
  "sh",
  "powershell",
  "pwsh",
  "cmd.exe",
  "eval",
  "Function(",
  "child_process",
  "Buffer.from",
  "process.env",
] as const;

export const GIT_MAX_BUFFER_BYTES = 10 * 1024 * 1024;

export const PRE_COMMIT_HOOK_FILENAME = "pre-commit";
export const HOOK_FILE_MODE = 0o755;
export const SLOPGUARD_HOOK_MARKER = "SlopGuard pre-commit gatekeeper";

/** Identifier names whose assigned literal is checked for high entropy (SG-SEC-010). */
export const SENSITIVE_ASSIGNMENT_IDENTIFIERS = [
  "token",
  "secret",
  "password",
  "passwd",
  "api_key",
  "apikey",
  "private_key",
  "credential",
  "auth_token",
] as const;

/** Lowercase markers that make an assigned literal a documented dummy value. */
export const DUMMY_SECRET_MARKERS = [
  "changeme",
  "dummy",
  "example",
  "sample",
  "your_",
  "test_token",
  "xxx",
] as const;

export const MAX_AUDIT_RECORDS = 500;
export const MAX_BENCHMARK_RUNS = 20;

export const AUDIT_SCHEMA_VERSION = "1.0.0";

export const NPM_REGISTRY_ORIGIN = "https://registry.npmjs.org";

export const MAX_PACKAGE_NAME_LENGTH = 214;
export const NEW_PACKAGE_AGE_DAYS = 30;
export const LOW_DOWNLOAD_THRESHOLD = 100;
export const TYPOSQUAT_MAX_DISTANCE = 2;
export const TYPOSQUAT_MIN_DISTANCE = 1;

/** Hard ceiling on a single registry response body; anything larger is aborted. */
export const MAX_REGISTRY_RESPONSE_BYTES = 262_144;

/** Per-request ceiling for the live registry adapter. */
export const REGISTRY_REQUEST_TIMEOUT_MS = 5_000;

/**
 * Replay clock for `--offline` runs. The mock registry pins every fixture date
 * against this instant and the scanner scores package age against it, so an
 * offline report is byte-identical on any day.
 */
export const MOCK_REGISTRY_REFERENCE_DATE = "2026-11-30T00:00:00.000Z";

export const MS_PER_DAY = 86_400_000;

/** Canonical popular npm packages used as the typosquat proximity corpus. */
export const TOP_NPM_CORPUS = [
  "react",
  "react-dom",
  "next",
  "vue",
  "svelte",
  "angular",
  "express",
  "fastify",
  "koa",
  "hapi",
  "lodash",
  "underscore",
  "ramda",
  "axios",
  "node-fetch",
  "got",
  "commander",
  "yargs",
  "chalk",
  "picocolors",
  "debug",
  "dotenv",
  "zod",
  "yup",
  "joi",
  "ajv",
  "typescript",
  "ts-node",
  "tsx",
  "esbuild",
  "webpack",
  "rollup",
  "vite",
  "vitest",
  "jest",
  "mocha",
  "chai",
  "supertest",
  "playwright",
  "eslint",
  "prettier",
  "postcss",
  "tailwindcss",
  "sass",
  "autoprefixer",
  "mongoose",
  "sequelize",
  "prisma",
  "pg",
  "mysql2",
  "redis",
  "ioredis",
  "jsonwebtoken",
  "bcrypt",
  "bcryptjs",
  "passport",
  "helmet",
  "cors",
  "ws",
  "socket.io",
  "glob",
  "minimatch",
  "semver",
  "uuid",
  "nanoid",
  "dayjs",
  "date-fns",
  "moment",
  "luxon",
  "cheerio",
  "puppeteer",
  "sharp",
  "nodemailer",
  "stripe",
  "openai",
] as const;

export type TopNpmPackage = (typeof TOP_NPM_CORPUS)[number];
