"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const OPEN_PALETTE_EVENT = "wonderguard:open-command-palette";

export const PALETTE_SHORTCUT_LABEL = "Ctrl K";

interface PaletteItem {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly href?: string;
  readonly action?: "check-slop";
}

const PALETTE_ITEMS: readonly PaletteItem[] = Object.freeze([
  { id: "home", label: "Home", group: "Screens", href: "/" },
  { id: "apps", label: "Apps & Code", group: "Screens", href: "/apps" },
  { id: "paste", label: "Copy & Paste", group: "Screens", href: "/paste" },
  { id: "pc", label: "PC & Startup", group: "Screens", href: "/pc" },
  { id: "downloads", label: "Downloads & Files", group: "Screens", href: "/downloads" },
  { id: "email", label: "Email Checker", group: "Screens", href: "/email" },
  { id: "status", label: "Project Status", group: "Tools", href: "/status" },
  { id: "supply-chain", label: "Packages & Dependencies", group: "Tools", href: "/supply-chain" },
  { id: "secrets", label: "Staged Secrets", group: "Tools", href: "/secrets" },
  { id: "benchmark", label: "Self-Test Benchmark", group: "Tools", href: "/benchmark" },
  { id: "check-slop", label: "Check Apps & Code now", group: "Actions", action: "check-slop" },
  { id: "open-status", label: "Open Project Status", group: "Actions", href: "/status" },
]);

const PANEL_ID = "command-palette-listbox";

/**
 * The `Ctrl+K` palette. One global listener opens it, arrows move, Enter
 * chooses, Escape closes, and focus returns to whatever had it before.
 */
export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
    setActiveIndex(0);
    setMessage(null);
    restoreFocusRef.current?.focus();
  }, []);

  const openPalette = useCallback(() => {
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setActiveIndex(0);
    setMessage(null);
    setOpen(true);
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();

        if (open) {
          close();
        } else {
          openPalette();
        }

        return;
      }

      if (event.key === "Escape" && open) {
        event.preventDefault();
        close();
      }
    }

    function onOpenEvent(): void {
      openPalette();
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpenEvent);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener(OPEN_PALETTE_EVENT, onOpenEvent);
    };
  }, [close, open, openPalette]);

  useEffect(() => {
    if (!open) {
      return;
    }

    inputRef.current?.focus();
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    if (needle.length === 0) {
      return PALETTE_ITEMS;
    }

    return PALETTE_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(needle) || item.group.toLowerCase().includes(needle),
    );
  }, [query]);

  const choose = useCallback(
    async (item: PaletteItem) => {
      if (item.action === "check-slop") {
        setBusy(true);
        setMessage("Checking Apps & Code…");

        try {
          const response = await fetch("/api/check/slop", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          });
          const body = (await response.json()) as { ok?: boolean; status?: { plainSummary?: string } };

          setMessage(
            body.ok === true
              ? (body.status?.plainSummary ?? "The check finished.")
              : "The check could not finish. Nothing was changed.",
          );
        } catch {
          setMessage("The check could not reach this computer's local service.");
        } finally {
          setBusy(false);
        }

        router.push("/apps");
        return;
      }

      if (item.href !== undefined) {
        close();
        router.push(item.href);
      }
    },
    [close, router],
  );

  if (!open) {
    return null;
  }

  const active = filtered[Math.min(activeIndex, Math.max(filtered.length - 1, 0))];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-canvas/80 px-4 pt-20"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          close();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-xl min-w-0 rounded-lg border border-strong bg-elevated shadow-xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="border-b border-subtle px-4 py-3">
          <label htmlFor="command-palette-input" className="text-xs font-medium text-secondary">
            Search or jump to a screen
          </label>
          <input
            ref={inputRef}
            id="command-palette-input"
            role="combobox"
            aria-expanded="true"
            aria-controls={PANEL_ID}
            aria-autocomplete="list"
            aria-activedescendant={active === undefined ? undefined : `palette-option-${active.id}`}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setActiveIndex((current) =>
                  filtered.length === 0 ? 0 : (current + 1) % filtered.length,
                );
              } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setActiveIndex((current) =>
                  filtered.length === 0 ? 0 : (current - 1 + filtered.length) % filtered.length,
                );
              } else if (event.key === "Enter") {
                event.preventDefault();

                if (!busy && active !== undefined) {
                  void choose(active);
                }
              }
            }}
            aria-describedby="command-palette-hint"
            className="mt-1 w-full rounded-md border border-subtle bg-canvas px-3 py-2 text-sm text-primary"
          />
          <p id="command-palette-hint" className="mt-1 text-xs text-muted">
            Type a shield, tool or action.
          </p>
        </div>

        <ul
          id={PANEL_ID}
          role="listbox"
          aria-label="Command palette results"
          className="max-h-80 overflow-y-auto px-2 py-2"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-sm text-secondary">No screen or action matches that.</li>
          ) : (
            filtered.map((item, index) => (
              <li
                key={item.id}
                id={`palette-option-${item.id}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  void choose(item);
                }}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm ${
                  index === activeIndex ? "bg-surface text-primary" : "text-secondary"
                }`}
              >
                <span className="min-w-0 break-words">{item.label}</span>
                <span className="shrink-0 text-xs text-muted">{item.group}</span>
              </li>
            ))
          )}
        </ul>

        <div className="flex items-center justify-between gap-3 border-t border-subtle px-4 py-2">
          <p role={message === null ? undefined : "status"} className="min-w-0 text-xs text-secondary">
            {message ?? "Arrow keys move. Enter chooses. Escape closes."}
          </p>
          <span className="shrink-0 font-mono text-xs text-muted">Esc</span>
        </div>
      </div>
    </div>
  );
}
