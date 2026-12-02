/**
 * Loopback host and port contract for the local dashboard.
 *
 * The dashboard is a single-machine appliance: it binds `127.0.0.1` and nothing
 * else. These values live here so the CLI, the server launcher and the tests
 * share one source of truth.
 */

export const UI_HOST = "127.0.0.1";

export const DEFAULT_UI_PORT = 3005;

export const MIN_TCP_PORT = 1;

export const MAX_TCP_PORT = 65_535;

/** Hostnames accepted as "this machine" by the API loopback guard. */
export const LOOPBACK_HOSTNAMES = ["127.0.0.1", "localhost", "::1", "[::1]"] as const;
