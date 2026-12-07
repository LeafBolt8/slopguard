"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  OPEN_PALETTE_EVENT,
  PALETTE_SHORTCUT_LABEL,
} from "@/components/shell/CommandPalette";

export const NAV_ITEMS = [
  { href: "/", label: "Home" },
  { href: "/apps", label: "Apps & Code" },
  { href: "/paste", label: "Copy & Paste" },
  { href: "/pc", label: "PC & Startup" },
  { href: "/downloads", label: "Downloads & Files" },
  { href: "/email", label: "Email Checker" },
] as const;

/**
 * The earlier per-tool tabs. They stay reachable because the tools behind them
 * still ship; the six shield screens above are the command centre's main path.
 */
export const TOOL_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/supply-chain", label: "App Packages" },
  { href: "/secrets", label: "Passwords & Secrets" },
  { href: "/benchmark", label: "Self-Test" },
  { href: "/status", label: "Project Status" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const DRAWER_ID = "mobile-navigation-drawer";

export function PrimaryNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const firstLink = drawerRef.current?.querySelector<HTMLElement>("a, button");
    firstLink?.focus();

    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }

      if (event.key !== "Tab" || drawerRef.current === null) {
        return;
      }

      const focusable = Array.from(
        drawerRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"),
      );

      if (focusable.length === 0) {
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (first === undefined || last === undefined) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-2 lg:w-auto lg:items-end">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_PALETTE_EVENT))}
          aria-label={`Search or jump… ${PALETTE_SHORTCUT_LABEL}`}
          className="inline-flex min-w-0 items-center gap-2 rounded-md border border-subtle bg-elevated px-2.5 py-1.5 text-xs text-secondary hover:border-strong"
        >
          <span className="truncate">Search or jump…</span>
          <kbd className="shrink-0 rounded border border-subtle px-1 py-0.5 font-mono text-[10px] text-muted">
            {PALETTE_SHORTCUT_LABEL}
          </kbd>
        </button>

        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMenuOpen((current) => !current)}
          aria-expanded={menuOpen}
          aria-controls={DRAWER_ID}
          className="inline-flex items-center rounded-md border border-subtle bg-elevated px-2.5 py-1.5 text-xs text-secondary hover:border-strong lg:hidden"
        >
          Menu
        </button>
      </div>

      <nav aria-label="Primary" className="w-full min-w-0">
        <ul className="flex min-w-0 flex-wrap items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);

            return (
              <li key={`${item.href}-${item.label}`} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`block whitespace-nowrap border-b-2 px-2 py-1.5 text-sm ${
                    active
                      ? "border-accent text-primary"
                      : "border-transparent text-secondary hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <ul className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 border-t border-subtle pt-1">
          <li aria-hidden="true" className="text-[11px] text-muted">
            Tools
          </li>
          {TOOL_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);

            return (
              <li key={`tool-${item.label}`} className="min-w-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`block border-b-2 border-transparent px-0.5 py-0.5 text-xs ${
                    active ? "text-primary" : "text-secondary hover:text-primary"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {menuOpen ? (
        <div
          className="fixed inset-0 z-50 flex bg-canvas/80 px-4 py-6 lg:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setMenuOpen(false);
              menuButtonRef.current?.focus();
            }
          }}
        >
          <div
            ref={drawerRef}
            id={DRAWER_ID}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="flex w-full min-w-0 flex-col gap-4 overflow-y-auto rounded-lg border border-strong bg-elevated px-4 py-4"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-primary">Where to go</p>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  menuButtonRef.current?.focus();
                }}
                className="rounded-md border border-subtle px-2 py-1 text-xs text-secondary"
              >
                Close
              </button>
            </div>

            <ul className="flex min-w-0 flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = isActive(pathname, item.href);

                return (
                  <li key={`drawer-${item.label}`} className="min-w-0">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={`block rounded-md px-2 py-2 text-sm ${
                        active ? "bg-surface text-primary" : "text-secondary hover:text-primary"
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-subtle pt-3">
              <p className="text-xs text-muted">Tools</p>
              <ul className="mt-1 flex min-w-0 flex-col gap-1">
                {TOOL_ITEMS.map((item) => (
                  <li key={`drawer-tool-${item.label}`} className="min-w-0">
                    <Link
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      className="block rounded-md px-2 py-1.5 text-sm text-secondary hover:text-primary"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
