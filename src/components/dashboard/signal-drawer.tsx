import type { SupplyChainSignal } from "@/types/slopguard";

interface SignalDrawerProps {
  signals: readonly SupplyChainSignal[];
}

/**
 * Signal breakdown inside a native `<details>` element: no JavaScript, keyboard
 * operable, and collapsed by default so a long signal list never widens the
 * table. `signal.detail` is untrusted registry-derived text and is rendered as
 * a text node.
 */
export function SignalDrawer({ signals }: SignalDrawerProps) {
  if (signals.length === 0) {
    return <span className="font-mono text-xs text-muted">none</span>;
  }

  return (
    <details className="min-w-0">
      <summary className="cursor-pointer select-none font-mono text-xs text-secondary">
        {signals.length} signal(s)
      </summary>
      <ul className="mt-2 flex min-w-0 flex-col gap-2">
        {signals.map((signal, index) => (
          <li key={`${signal.code}-${index}`} className="min-w-0">
            <span className="font-mono text-xs text-primary">{signal.code}</span>{" "}
            <span className="font-mono text-xs text-muted">+{signal.weight}</span>
            <p className="mt-0.5 break-words text-xs leading-relaxed text-muted">{signal.detail}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
