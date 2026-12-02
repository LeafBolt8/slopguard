import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/", label: "Posture" },
  { href: "/supply-chain", label: "Supply Chain" },
  { href: "/secrets", label: "Secrets" },
  { href: "/benchmark", label: "Benchmark" },
] as const;

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-canvas">
      <header className="border-b border-subtle bg-surface">
        <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/logo-shield.svg"
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 text-accent"
              priority
            />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight text-primary">
                SlopGuard
              </p>
              <p className="truncate text-xs text-muted">Local supply-chain &amp; secret firewall</p>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-strong px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-info sm:ml-3">
              127.0.0.1 LOOPBACK
            </span>
          </div>

          <nav aria-label="Primary" className="min-w-0">
            <ul className="flex min-w-0 flex-wrap items-center gap-1 overflow-x-auto">
              {NAV_ITEMS.map((item) => (
                <li key={item.href} className="min-w-0">
                  <Link
                    href={item.href}
                    className="block whitespace-nowrap rounded-md px-3 py-1.5 text-sm text-secondary hover:bg-elevated hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-subtle px-4 py-4 sm:px-6">
        <p className="mx-auto w-full max-w-6xl min-w-0 text-xs text-muted">
          SlopGuard runs entirely on this machine. State lives in{" "}
          <code className="font-mono text-secondary">.slopguard/audit.json</code>. No account, no
          cloud database, no telemetry.
        </p>
      </footer>
    </div>
  );
}
