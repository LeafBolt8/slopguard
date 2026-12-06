/**
 * `/api/project/*` handlers.
 *
 * Kept out of the route files so the whole decision table — method, loopback
 * origin, content type, payload shape, path validation, persistence — is
 * unit-testable without a Next runtime. The routes are thin NextResponse
 * wrappers that always answer with `Cache-Control: no-store`.
 */

import { isLoopbackRequest } from "@/lib/api/loopback";
import {
  getShellNpmGuardStatus,
  installShellNpmGuard,
  type ShellNpmGuardStatus,
} from "@/lib/project/shell-guard";
import {
  discoverLocalProjects,
  executeProjectAction,
  isProjectAction,
  openNativeFolderDialog,
  ProjectActionError,
  type ExecuteProjectActionInput,
} from "@/lib/project/project-actions";
import {
  getProjectsProtectionStatus,
  toSystemTerminalGuardStatus,
} from "@/lib/project/project-status";
import type {
  DiscoveredProject,
  ProjectActionResult,
  ProjectsProtectionStatus,
} from "@/types/slopguard";

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_FORBIDDEN = 403;
const HTTP_METHOD_NOT_ALLOWED = 405;
const HTTP_UNSUPPORTED_MEDIA_TYPE = 415;
const HTTP_INTERNAL_ERROR = 500;

const JSON_CONTENT_TYPE_PREFIX = "application/json";

export interface ProjectApiResult {
  status: number;
  body: Record<string, unknown>;
}

export interface ProjectHandlerOptions {
  /** Injected so every branch is testable without touching the filesystem. */
  discover?: (baseDirectory?: string) => DiscoveredProject[];
  browse?: (initialDirectory?: string) => ReturnType<typeof openNativeFolderDialog>;
  execute?: (input: ExecuteProjectActionInput) => Promise<ProjectActionResult>;
}

function refused(status: number, error: string): ProjectApiResult {
  return { status, body: { error } };
}

function requireLoopback(request: Request): ProjectApiResult | null {
  if (!isLoopbackRequest(request)) {
    return refused(HTTP_FORBIDDEN, "the project API is loopback-only");
  }

  return null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  return value as Record<string, unknown>;
}

type JsonBody =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; result: ProjectApiResult };

/** POST routes are JSON-only; the body may be `{}` but never another format. */
async function readJsonObjectBody(request: Request): Promise<JsonBody> {
  const contentType = request.headers.get("content-type") ?? "";
  const rawBody = await request.text();

  if (
    rawBody.trim().length > 0 &&
    !contentType.trim().toLowerCase().startsWith(JSON_CONTENT_TYPE_PREFIX)
  ) {
    return {
      ok: false,
      result: refused(HTTP_UNSUPPORTED_MEDIA_TYPE, "the request body must be application/json"),
    };
  }

  if (rawBody.trim().length === 0) {
    return { ok: true, value: {} };
  }

  let payload: unknown;

  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { ok: false, result: refused(HTTP_BAD_REQUEST, "the request body must be valid JSON") };
  }

  const record = asRecord(payload);

  if (record === null) {
    return { ok: false, result: refused(HTTP_BAD_REQUEST, "the request body must be a JSON object") };
  }

  return { ok: true, value: record };
}

export interface ShellGuardHandlerOptions {
  status?: () => ShellNpmGuardStatus;
  install?: () => ShellNpmGuardStatus;
}

/**
 * `POST /api/project/shell-guard`: read or turn on the terminal auto-guard.
 *
 * The HTTP surface intentionally accepts no root: status and install always use
 * the real home directory, and only unit tests inject an alternative.
 */
export async function handleProjectShellGuard(
  request: Request,
  options: ShellGuardHandlerOptions = {},
): Promise<ProjectApiResult> {
  if (request.method !== "POST") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only POST is supported");
  }

  const forbidden = requireLoopback(request);

  if (forbidden !== null) {
    return forbidden;
  }

  const body = await readJsonObjectBody(request);

  if (!body.ok) {
    return body.result;
  }

  const action = body.value["action"];

  if (action !== "status" && action !== "install") {
    return refused(HTTP_BAD_REQUEST, "action must be status or install");
  }

  try {
    // Both branches answer in `SystemTerminalGuardStatus`: the install result
    // carries `writtenPaths`, and neither shape names `gitBashConfigured`, so
    // the UI's two shell labels read `Off` from an unmapped body.
    if (action === "install") {
      const install = options.install ?? (() => installShellNpmGuard());

      return { status: HTTP_OK, body: { ...toSystemTerminalGuardStatus(install()) } };
    }

    const status = options.status ?? (() => getShellNpmGuardStatus());

    return { status: HTTP_OK, body: { ...toSystemTerminalGuardStatus(status()) } };
  } catch (error) {
    return refused(
      HTTP_INTERNAL_ERROR,
      error instanceof Error ? error.message : "the terminal guard failed",
    );
  }
}

export interface ProjectStatusHandlerOptions {
  status?: () => ProjectsProtectionStatus;
}

/**
 * `GET /api/project/status`: every local project with its plain-English
 * protection verdict, plus the system-wide terminal guard state.
 *
 * Like the shell-guard route it accepts no root from the client: the read-only
 * inspector always uses the real projects folder, and only unit tests inject
 * an alternative.
 */
export function handleProjectStatus(
  request: Request,
  options: ProjectStatusHandlerOptions = {},
): ProjectApiResult {
  if (request.method !== "GET") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only GET is supported");
  }

  const forbidden = requireLoopback(request);

  if (forbidden !== null) {
    return forbidden;
  }

  try {
    const status = options.status ?? (() => getProjectsProtectionStatus());

    return { status: HTTP_OK, body: { ...status() } };
  } catch (error) {
    return refused(
      HTTP_INTERNAL_ERROR,
      error instanceof Error ? error.message : "the project status check failed",
    );
  }
}

/** `GET /api/project/discover`: sibling projects with their guard status. */
export function handleProjectDiscover(
  request: Request,
  options: ProjectHandlerOptions = {},
): ProjectApiResult {
  if (request.method !== "GET") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only GET is supported");
  }

  const forbidden = requireLoopback(request);

  if (forbidden !== null) {
    return forbidden;
  }

  const discover = options.discover ?? discoverLocalProjects;

  return { status: HTTP_OK, body: { projects: discover() } };
}

/** `POST /api/project/browse`: open the native folder picker. */
export async function handleProjectBrowse(
  request: Request,
  options: ProjectHandlerOptions = {},
): Promise<ProjectApiResult> {
  if (request.method !== "POST") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only POST is supported");
  }

  const forbidden = requireLoopback(request);

  if (forbidden !== null) {
    return forbidden;
  }

  const body = await readJsonObjectBody(request);

  if (!body.ok) {
    return body.result;
  }

  const initialDirectory = body.value["initialDir"];

  if (initialDirectory !== undefined && typeof initialDirectory !== "string") {
    return refused(HTTP_BAD_REQUEST, "initialDir must be a string");
  }

  const browse = options.browse ?? openNativeFolderDialog;

  try {
    const result = browse(initialDirectory);

    return {
      status: HTTP_OK,
      body: { selectedPath: result.selectedPath, cancelled: result.cancelled },
    };
  } catch (error) {
    if (error instanceof ProjectActionError) {
      return refused(HTTP_BAD_REQUEST, error.message);
    }

    return refused(
      HTTP_INTERNAL_ERROR,
      error instanceof Error ? error.message : "the folder picker failed",
    );
  }
}

/** `POST /api/project/action`: run one action, or `protect` end to end. */
export async function handleProjectAction(
  request: Request,
  options: ProjectHandlerOptions = {},
): Promise<ProjectApiResult> {
  if (request.method !== "POST") {
    return refused(HTTP_METHOD_NOT_ALLOWED, "only POST is supported");
  }

  const forbidden = requireLoopback(request);

  if (forbidden !== null) {
    return forbidden;
  }

  const body = await readJsonObjectBody(request);

  if (!body.ok) {
    return body.result;
  }

  const projectDir = body.value["projectDir"];
  const action = body.value["action"];
  const offline = body.value["offline"];
  const force = body.value["force"];

  if (typeof projectDir !== "string" || projectDir.trim().length === 0) {
    return refused(HTTP_BAD_REQUEST, "projectDir is required");
  }

  if (!isProjectAction(action)) {
    return refused(HTTP_BAD_REQUEST, "action must be one of protect, audit, scan-staged, install-hook");
  }

  if (offline !== undefined && typeof offline !== "boolean") {
    return refused(HTTP_BAD_REQUEST, "offline must be a boolean");
  }

  if (force !== undefined && typeof force !== "boolean") {
    return refused(HTTP_BAD_REQUEST, "force must be a boolean");
  }

  const execute = options.execute ?? executeProjectAction;

  try {
    const result = await execute({
      projectDir,
      action,
      offline: offline !== false,
      force: force === true,
    });

    return { status: HTTP_OK, body: { ...result } };
  } catch (error) {
    if (error instanceof ProjectActionError) {
      return refused(HTTP_BAD_REQUEST, error.message);
    }

    return refused(
      HTTP_INTERNAL_ERROR,
      error instanceof Error ? error.message : "the project action failed",
    );
  }
}
