/**
 * Core contracts shared by all five guard modules.
 *
 * Every module speaks these types, so an incident card, a SARIF export and the
 * command centre all read the same shape. Plain English and technical evidence
 * live in separate fields by construction: `summary` and `recommendedAction`
 * are for people, `technicalDetails` is for the expandable drawer.
 */

export const ALL_GUARD_MODULES = Object.freeze(["slop", "clip", "host", "mail", "drop"] as const);

export type GuardModuleId = (typeof ALL_GUARD_MODULES)[number];

export const MODULE_OPERATIONAL_STATES = Object.freeze([
  "watching_live",
  "ready_to_check",
  "action_needed",
  "needs_setup",
  "not_checked_yet",
] as const);

export type ModuleOperationalState = (typeof MODULE_OPERATIONAL_STATES)[number];

/**
 * The only five words a primary surface may use for state. Locked by
 * `PRD.md` Section 3.3; a sixth word is a review failure, not a copy change.
 */
export const MODULE_STATE_LABELS: Readonly<Record<ModuleOperationalState, string>> = Object.freeze({
  watching_live: "Watching Live",
  ready_to_check: "Ready to Check",
  action_needed: "Action Needed",
  needs_setup: "Needs Quick Setup",
  not_checked_yet: "Not Checked Yet",
});

export const MODULE_CATEGORIES = Object.freeze([
  "apps",
  "clipboard",
  "computer",
  "files",
  "email",
] as const);

export type ModuleCategory = (typeof MODULE_CATEGORIES)[number];

export interface ModulePlainMetadata {
  readonly title: string;
  readonly description: string;
  readonly category: ModuleCategory;
  readonly categoryLabel: string;
}

/** Plain-English identity of each module: title, one sentence, category. */
export const MODULE_PLAIN_METADATA: Readonly<Record<GuardModuleId, ModulePlainMetadata>> =
  Object.freeze({
    slop: {
      title: "Apps & Code",
      description: "The packages you install and the rules you give a coding assistant.",
      category: "apps",
      categoryLabel: "Code and packages",
    },
    clip: {
      title: "Copy & Paste",
      description: "Text you copy from a page, a chat or a video.",
      category: "clipboard",
      categoryLabel: "Things you copy",
    },
    host: {
      title: "PC & Startup",
      description: "What starts with your PC and what is listening on the network.",
      category: "computer",
      categoryLabel: "Your computer",
    },
    drop: {
      title: "Downloads & Files",
      description: "Files that arrive from a browser, a chat or an archive.",
      category: "files",
      categoryLabel: "Files you receive",
    },
    mail: {
      title: "Email Checker",
      description: "A saved email file and whether it really comes from who it says.",
      category: "email",
      categoryLabel: "Messages",
    },
  });

export type FindingSeverity = "critical" | "high" | "medium" | "low" | "info";

export const FINDING_SEVERITIES = Object.freeze([
  "critical",
  "high",
  "medium",
  "low",
  "info",
] as const);

export interface FindingLocation {
  readonly file?: string;
  readonly line?: number;
  readonly column?: number;
  readonly url?: string;
  readonly registryPath?: string;
}

export interface FindingTechnicalDetails {
  /** Raw evidence, shown only inside the expandable Technical details drawer. */
  readonly detail: string;
  /** Structured, already-redacted facts. Never a raw secret. */
  readonly evidence: Readonly<Record<string, string | number | boolean | null>>;
  readonly references?: readonly string[];
}

export interface Finding {
  /** Stable and content-derived; no timestamps, so the same finding keeps one id. */
  readonly id: string;
  readonly module: GuardModuleId;
  readonly ruleId: string;
  readonly ruleName: string;
  readonly severity: FindingSeverity;
  /** Zero-jargon heading for the card. */
  readonly title: string;
  /** Zero-jargon one-sentence explanation of what was seen. */
  readonly summary: string;
  /** Zero-jargon next step for the person reading it. */
  readonly recommendedAction: string;
  readonly technicalDetails: FindingTechnicalDetails;
  /** Package name, file path, URL host or registry path the finding is about. */
  readonly subject: string;
  readonly blocked: boolean;
  readonly discoveredAt: string;
  readonly location: FindingLocation | null;
}

export interface Incident {
  readonly id: string;
  readonly module: GuardModuleId | "cross";
  readonly findingIds: readonly string[];
  /** Zero-jargon heading for the incident card. */
  readonly title: string;
  readonly summary: string;
  readonly severity: FindingSeverity;
  readonly firstSeenAt: string;
  readonly lastSeenAt: string;
  /** Shared URL, file digest or package name that ties the findings together. */
  readonly correlationKey: string;
}

export type InstallEntryKind =
  | "file"
  | "directory"
  | "registry"
  | "profile-block"
  | "hook"
  | "quarantine-move"
  | "task";

export interface InstallManifestEntry {
  readonly kind: InstallEntryKind;
  readonly path: string;
  readonly createdByPass: string;
  readonly reversible: boolean;
  readonly checksum: string | null;
  readonly previousValue: string | null;
}

export interface InstallManifest {
  readonly schemaVersion: "1.0.0";
  readonly product: "WonderGuard";
  readonly installedAt: string;
  readonly entries: readonly InstallManifestEntry[];
}

export interface ModuleStatus {
  readonly module: GuardModuleId;
  readonly state: ModuleOperationalState;
  readonly lastCheckedAt: string | null;
  readonly heartbeatAt: string | null;
  readonly freshnessWindowMs: number;
  /** Zero-jargon one-sentence answer for the card. */
  readonly plainSummary: string;
  /** Zero-jargon, names one missing thing; null when nothing is missing. */
  readonly setupHint: string | null;
}

export interface RuntimeStateFile {
  readonly schemaVersion: "1.0.0";
  readonly pid: number | null;
  readonly port: number | null;
  readonly sessionTokenHash: string | null;
  readonly startedAt: string | null;
  readonly heartbeatAt: string | null;
  readonly moduleStates: Readonly<Record<GuardModuleId, ModuleOperationalState>>;
}
