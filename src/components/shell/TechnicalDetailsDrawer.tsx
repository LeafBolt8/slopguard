import type { ReactNode } from "react";

/**
 * The only place technical identifiers may appear.
 *
 * A native `<details>` element, so rule ids, state codes, paths and hashes stay
 * hidden by default and remain reachable with JavaScript disabled.
 */
export function TechnicalDetailsDrawer({ children }: { children: ReactNode }) {
  return (
    <details className="mt-4 min-w-0 border-t border-subtle pt-3">
      <summary className="cursor-pointer select-none text-xs font-medium text-secondary">
        Technical details
      </summary>
      <div className="mt-2 min-w-0 text-xs leading-relaxed text-muted">{children}</div>
    </details>
  );
}
