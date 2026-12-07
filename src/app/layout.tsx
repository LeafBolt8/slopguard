import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";

import { AppShell } from "@/components/shell/AppShell";
import { CSS_VARIABLES } from "@/lib/constants/theme";

import "./globals.css";

export const metadata: Metadata = {
  title: "Wonder Guard — Plain-English Safety Checks for This PC",
  description:
    "Five local shields for apps, copied text, startup, downloads and email. Nothing is uploaded and no account is required.",
  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" style={CSS_VARIABLES as unknown as CSSProperties}>
      <body className="bg-canvas text-primary">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
