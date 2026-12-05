import Image from "next/image";
import type { ReactNode } from "react";

import { PrimaryNav } from "@/components/shell/PrimaryNav";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-canvas">
      <header className="border-b border-subtle bg-surface">
        <div className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image
              src="/logo-shield.svg"
              alt=""
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 text-accent"
              priority
            />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold tracking-tight text-primary">
                SlopGuard
              </p>
              <p className="truncate text-xs text-muted">
                Plain-English safety checks for your projects
              </p>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-strong px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-info sm:ml-3">
              Local only
            </span>
          </div>

          <PrimaryNav />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-8 sm:px-6">{children}</main>

      <footer className="border-t border-subtle px-4 py-4 sm:px-6">
        <p className="mx-auto w-full max-w-6xl min-w-0 text-xs text-muted">
          Everything runs on this machine and is stored in{" "}
          <code className="font-mono text-secondary">.slopguard/audit.json</code>. No account, no
          cloud database, no telemetry.
        </p>
      </footer>
    </div>
  );
}
