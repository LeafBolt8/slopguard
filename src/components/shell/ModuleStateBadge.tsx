import type { ModuleOperationalState } from "@/lib/core/contracts";
import { MODULE_STATE_LABELS } from "@/lib/core/contracts";
import { toneBadgeStyle } from "@/components/dashboard/tokens";

/**
 * The five state words, rendered with a text label plus a border style that
 * survives `forced-colors`. Colour is never the only difference.
 */
const STATE_TONE: Readonly<Record<ModuleOperationalState, "pass" | "info" | "block" | "warn" | "neutral">> =
  Object.freeze({
    watching_live: "pass",
    ready_to_check: "info",
    action_needed: "block",
    needs_setup: "warn",
    not_checked_yet: "neutral",
  });

export function ModuleStateBadge({ state }: { state: ModuleOperationalState }) {
  return (
    <span
      data-status-badge={state}
      style={toneBadgeStyle(STATE_TONE[state])}
      className="inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-xs font-medium"
    >
      {MODULE_STATE_LABELS[state]}
    </span>
  );
}
