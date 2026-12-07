import Image from "next/image";
import type { ReactNode } from "react";

import { CommandPalette } from "@/components/shell/CommandPalette";
import { PrimaryNav } from "@/components/shell/PrimaryNav";
import { SubViewRail } from "@/components/shell/SubViewRail";

interface AppShellProps {
  children: ReactNode;
}

/**
 * The command centre chrome: one top bar, one contextual rail on wide screens,
 * and the `Ctrl+K` palette mounted once for every page.
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen min-w-0 flex-col bg-canvas">
      <header className="border-b border-subtle bg-surface">
        <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-6">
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
                Wonder Guard
              </p>
              <p className="truncate text-xs text-muted">
                Plain-English safety checks for this computer
              </p>
            </div>
            <span className="ml-auto shrink-0 rounded-full border border-strong px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-info sm:ml-3">
              Local only
            </span>
          </div>

          <PrimaryNav />
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl min-w-0 flex-1">
        <SubViewRail />
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-6">{children}</main>
      </div>

      <footer className="border-t border-subtle px-4 py-4 sm:px-6">
        <p className="mx-auto w-full max-w-7xl min-w-0 text-xs text-muted">
          Everything runs on this machine and stays in its local records. No account, no cloud
          database, no telemetry.
        </p>
      </footer>

      <CommandPalette />
    </div>
  );
}
