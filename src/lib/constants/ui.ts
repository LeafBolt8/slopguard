/**
 * Loopback host and port contract for the local dashboard.
 *
 * The dashboard is a single-machine appliance: it binds `127.0.0.1` and nothing
 * else. These values live here so the CLI, the server launcher and the tests
 * share one source of truth.
 */

export const UI_HOST = "127.0.0.1";

export const DEFAULT_UI_PORT = 3006;

/** The launcher opens the dashboard in the default browser unless `--no-open`. */
export const DEFAULT_OPEN_BROWSER = true;

/** Loopback probe used before the browser opens, and its bounded schedule. */
export const UI_READY_PROBE_PATH = "/api/audit";
export const UI_READY_TIMEOUT_MS = 30_000;
export const UI_READY_POLL_INTERVAL_MS = 250;

/** `cmd.exe /c start` must not hang a CLI that is already serving. */
export const BROWSER_OPEN_TIMEOUT_MS = 5_000;

export const MIN_TCP_PORT = 1;

export const MAX_TCP_PORT = 65_535;

/** Hostnames accepted as "this machine" by the API loopback guard. */
export const LOOPBACK_HOSTNAMES = ["127.0.0.1", "localhost", "::1", "[::1]"] as const;
