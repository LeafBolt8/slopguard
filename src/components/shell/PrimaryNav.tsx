"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/status", label: "Project Status" },
  { href: "/supply-chain", label: "App Packages" },
  { href: "/secrets", label: "Passwords & Secrets" },
  { href: "/benchmark", label: "Self-Test" },
] as const;

function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Primary tabs. The active route is marked for assistive tech, not just colour. */
export function PrimaryNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="w-full min-w-0 sm:w-auto">
      <ul className="flex min-w-0 flex-wrap items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);

          return (
            <li key={item.href} className="min-w-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap border-b-2 px-2.5 py-1.5 text-sm ${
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
    </nav>
  );
}
