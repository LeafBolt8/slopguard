import type { SupplyChainSignal, SupplyChainSignalCode } from "@/types/slopguard";

interface SignalDrawerProps {
  signals: readonly SupplyChainSignal[];
}

/** What each detector code means, in everyday words. */
const SIGNAL_WORD: Record<SupplyChainSignalCode, string> = {
  NON_EXISTENT_PACKAGE:
    "This package name does not exist on npm — often a name an AI tool invented, which an attacker can then register.",
  DANGEROUS_LIFECYCLE_SCRIPT:
    "The package runs a script during install that can download or execute other code.",
  TYPOSQUAT_PROXIMITY:
    "The name is one or two letters away from a very popular package — a common way to trick a typo.",
  NEW_PACKAGE_AGE: "The package was published very recently, so nobody has vetted it yet.",
  LOW_WEEKLY_DOWNLOADS: "Almost nobody downloads this package.",
  SINGLE_MAINTAINER: "Only one account maintains it.",
  MISSING_REPOSITORY: "It has no public source repository to inspect.",
};

/**
 * Signal breakdown inside a native `<details>` element: no JavaScript, keyboard
 * operable, and collapsed by default so a long signal list never widens the
 * table. `signal.detail` is untrusted registry-derived text and is rendered as
 * a text node.
 */
export function SignalDrawer({ signals }: SignalDrawerProps) {
  if (signals.length === 0) {
    return <span className="text-xs text-muted">No risk signals</span>;
  }

  return (
    <details className="min-w-0">
      <summary className="cursor-pointer select-none text-xs text-secondary">
        {signals.length} risk signal{signals.length === 1 ? "" : "s"}
      </summary>
      <ul className="mt-2 flex min-w-0 flex-col gap-3">
        {signals.map((signal, index) => (
          <li key={`${signal.code}-${index}`} className="min-w-0">
            <p className="break-words text-xs leading-relaxed text-primary">
              {SIGNAL_WORD[signal.code]}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted">
              {signal.code} +{signal.weight}
            </p>
            <p className="mt-0.5 break-words font-mono text-[11px] leading-relaxed text-muted">
              {signal.detail}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
