"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface ModuleCheckButtonProps {
  moduleId: string;
  label?: string;
}

interface CheckResponse {
  ok?: boolean;
  status?: { plainSummary?: string };
  error?: string;
}

/**
 * One shield's check. The request carries no path, port or root: the server
 * decides what to inspect, and the answer is a plain-English sentence.
 */
export function ModuleCheckButton({ moduleId, label = "Check now" }: ModuleCheckButtonProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function runCheck(): Promise<void> {
    setBusy(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/check/${encodeURIComponent(moduleId)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const body = (await response.json()) as CheckResponse;

      if (!response.ok || body.ok !== true) {
        setMessage(body.error ?? "The check could not finish. Nothing was changed.");
        return;
      }

      setMessage(body.status?.plainSummary ?? "The check finished.");
      router.refresh();
    } catch {
      setMessage("The check could not reach this computer's local service.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={() => void runCheck()}
        disabled={busy}
        className="inline-flex items-center rounded-md border border-strong bg-elevated px-3 py-2 text-sm font-medium text-primary hover:border-accent disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? "Checking…" : label}
      </button>
      {message === null ? null : (
        <p role="status" className="mt-2 text-sm leading-relaxed text-secondary">
          {message}
        </p>
      )}
    </div>
  );
}
