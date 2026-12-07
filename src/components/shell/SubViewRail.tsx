"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

const RAIL_STORAGE_KEY = "wonderguard.rail.collapsed.v1";

const railListeners = new Set<() => void>();

function subscribeToRail(callback: () => void): () => void {
  railListeners.add(callback);
  window.addEventListener("storage", callback);

  return () => {
    railListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(RAIL_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function notifyRail(): void {
  for (const listener of railListeners) {
    listener();
  }
}

interface SubView {
  readonly href: string;
  readonly label: string;
}

interface RailGroup {
  readonly heading: string;
  readonly views: readonly SubView[];
  readonly note?: string;
}

const APPS_VIEWS: readonly SubView[] = Object.freeze([
  { href: "/apps", label: "Overview" },
  { href: "/supply-chain", label: "Packages & Dependencies" },
  { href: "/secrets", label: "Staged Secrets" },
  { href: "/benchmark", label: "Self-Test Benchmark" },
  { href: "/status", label: "Project Status" },
]);

const HOME_VIEWS: readonly SubView[] = Object.freeze([
  { href: "/", label: "Command centre" },
  { href: "/status", label: "Project status" },
  { href: "/benchmark", label: "Self-test" },
]);

/** Contextual sub-views for the active shield; nothing invented per page. */
function railGroupFor(pathname: string): RailGroup {
  if (
    pathname === "/apps" ||
    pathname.startsWith("/supply-chain") ||
    pathname.startsWith("/secrets") ||
    pathname.startsWith("/benchmark") ||
    pathname.startsWith("/status")
  ) {
    return { heading: "Apps & Code", views: APPS_VIEWS };
  }

  if (pathname.startsWith("/paste")) {
    return {
      heading: "Copy & Paste",
      views: [{ href: "/paste", label: "Overview" }],
      note: "Text checks arrive with the Copy & Paste update.",
    };
  }

  if (pathname.startsWith("/pc")) {
    return {
      heading: "PC & Startup",
      views: [{ href: "/pc", label: "Overview" }],
      note: "Startup and port checks arrive in a later update.",
    };
  }

  if (pathname.startsWith("/downloads")) {
    return {
      heading: "Downloads & Files",
      views: [{ href: "/downloads", label: "Overview" }],
      note: "File checks arrive in a later update.",
    };
  }

  if (pathname.startsWith("/email")) {
    return {
      heading: "Email Checker",
      views: [{ href: "/email", label: "Overview" }],
      note: "Email checks arrive in a later update.",
    };
  }

  return { heading: "Home", views: HOME_VIEWS };
}

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Persistent left rail at `1024px` and wider. Collapsing it is a display
 * preference, remembered on this computer; the page content never moves off
 * screen, and the rail disappears entirely on narrow viewports where the top
 * bar's modal drawer takes over.
 */
export function SubViewRail() {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subscribeToRail, readCollapsed, () => false);

  function toggle(): void {
    const next = !collapsed;

    try {
      window.localStorage.setItem(RAIL_STORAGE_KEY, String(next));
    } catch {
      // A blocked storage area only costs the preference, never the controls.
    }

    notifyRail();
  }

  const group = railGroupFor(pathname);

  return (
    <aside
      aria-label="Section views"
      className={`hidden shrink-0 flex-col border-r border-subtle px-2 py-6 lg:flex ${
        collapsed ? "w-14" : "w-60"
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        aria-expanded={!collapsed}
        aria-label={collapsed ? "Expand section views" : "Collapse section views"}
        className="mb-3 inline-flex w-full items-center justify-center rounded-md border border-subtle bg-surface px-2 py-1.5 text-xs text-secondary hover:border-strong"
      >
        {collapsed ? "»" : "«"}
      </button>

      {collapsed ? null : (
        <div className="min-w-0">
          <p className="px-2 text-xs font-medium text-secondary">{group.heading}</p>
          <ul className="mt-2 flex min-w-0 flex-col gap-0.5">
            {group.views.map((view) => {
              const active = isActive(pathname, view.href);

              return (
                <li key={view.href} className="min-w-0">
                  <Link
                    href={view.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-md px-2 py-1.5 text-sm ${
                      active ? "bg-elevated text-primary" : "text-secondary hover:text-primary"
                    }`}
                  >
                    {view.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          {group.note === undefined ? null : (
            <p className="mt-3 px-2 text-xs leading-relaxed text-muted">{group.note}</p>
          )}
        </div>
      )}
    </aside>
  );
}
