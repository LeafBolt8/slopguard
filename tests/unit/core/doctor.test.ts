import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import {
  CSC_PATH,
  parseDefenderStatus,
  parseExecutionPolicyList,
  parseProfileProbe,
  parseSmartAppControlState,
  runDoctorDiagnostics,
  type DoctorHostFacts,
} from "@/lib/core/doctor";

const roots: string[] = [];

function facts(overrides: Partial<DoctorHostFacts> = {}): DoctorHostFacts {
  return {
    platform: "win32",
    nodeVersion: "v24.22.0",
    nodePath: "C:\\Program Files\\nodejs\\node.exe",
    cscPath: CSC_PATH,
    cscExists: true,
    homeDir: "C:\\Users\\Test\\AppData\\Local\\WonderGuard",
    homeWritable: true,
    manifestFileExists: false,
    manifestValid: true,
    defender: { realTimeProtectionEnabled: true, tamperProtected: true },
    smartAppControlState: 0,
    profile: {
      path: "C:\\Users\\Test\\OneDrive\\Documents\\WindowsPowerShell\\Microsoft.PowerShell_profile.ps1",
      exists: false,
      oneDrive: true,
    },
    executionPolicies: {
      MachinePolicy: "Undefined",
      UserPolicy: "Undefined",
      CurrentUser: "RemoteSigned",
      LocalMachine: "Undefined",
    },
    ...overrides,
  };
}

function runnerFor(value: DoctorHostFacts): { collect: () => DoctorHostFacts } {
  return { collect: () => value };
}

function check(report: Awaited<ReturnType<typeof runDoctorDiagnostics>>, id: string) {
  return report.checks.find((entry) => entry.id === id);
}

function tempHome(): string {
  const home = mkdtempSync(join(tmpdir(), "wg-doctor-"));
  roots.push(home);
  return home;
}

afterEach(() => {
  while (roots.length > 0) {
    const root = roots.pop();

    if (root !== undefined) {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

describe("runDoctorDiagnostics on a healthy Windows 11 host", () => {
  it("reports every prerequisite as fine and the host as healthy", async () => {
    const report = await runDoctorDiagnostics({ runner: runnerFor(facts()) });

    expect(report.healthy).toBe(true);
    expect(report.checks.map((entry) => entry.id)).toEqual([
      "node",
      "helper-builder",
      "home-store",
      "defender",
      "smart-app-control",
      "powershell-profile",
      "powershell-policy",
    ]);
    expect(report.checks.every((entry) => entry.status !== "problem")).toBe(true);
    expect(report.checks.every((entry) => entry.title.length > 0)).toBe(true);
    expect(report.checks.every((entry) => entry.summary.length > 0)).toBe(true);
    expect(Number.isNaN(Date.parse(report.generatedAt))).toBe(false);
  });

  it("reports a missing store folder as something to fix", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(facts({ homeWritable: false })),
    });

    expect(report.healthy).toBe(false);
    expect(check(report, "home-store")?.status).toBe("problem");
    expect(check(report, "home-store")?.action).toContain("folder");
  });

  it("reports a damaged install manifest as something to fix", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(facts({ manifestFileExists: true, manifestValid: false })),
    });

    expect(check(report, "home-store")?.status).toBe("problem");
    expect(check(report, "home-store")?.action).toContain("install-manifest.json");
  });

  it("warns when Windows real-time protection is off", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(
        facts({ defender: { realTimeProtectionEnabled: false, tamperProtected: true } }),
      ),
    });

    expect(check(report, "defender")?.status).toBe("warning");
    expect(check(report, "defender")?.summary).toContain("real-time protection is off");
  });
});

describe("runDoctorDiagnostics on a constrained host", () => {
  it("warns that Smart App Control in Enforcement may block unsigned helpers", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(facts({ smartAppControlState: 1 })),
    });

    expect(report.healthy).toBe(true);
    expect(check(report, "smart-app-control")?.status).toBe("warning");
    expect(check(report, "smart-app-control")?.summary).toContain("Smart App Control");
    expect(check(report, "smart-app-control")?.action).toContain("Smart App Control");
  });

  it("warns that Evaluation mode may ask about the helper programs", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(facts({ smartAppControlState: 2 })),
    });

    expect(check(report, "smart-app-control")?.status).toBe("warning");
  });

  it("warns when the persisted script policy is Restricted", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(
        facts({
          executionPolicies: {
            MachinePolicy: "Undefined",
            UserPolicy: "Undefined",
            CurrentUser: "Restricted",
            LocalMachine: "Undefined",
          },
        }),
      ),
    });

    expect(report.healthy).toBe(true);
    expect(check(report, "powershell-policy")?.status).toBe("warning");
    expect(check(report, "powershell-policy")?.summary).toContain("Restricted");
  });

  it("warns when the persisted script policy is AllSigned", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(facts({ executionPolicies: { CurrentUser: "AllSigned" } })),
    });

    expect(check(report, "powershell-policy")?.status).toBe("warning");
  });

  it("reports a OneDrive profile as a fact, not a warning", async () => {
    const report = await runDoctorDiagnostics({ runner: runnerFor(facts()) });
    const profile = check(report, "powershell-profile");

    expect(profile?.status).toBe("ok");
    expect(profile?.details.oneDrive).toBe(true);
    expect(profile?.summary).toContain("OneDrive");
  });

  it("does not treat an absent Defender or profile as a problem", async () => {
    const report = await runDoctorDiagnostics({
      runner: runnerFor(
        facts({
          platform: "linux",
          defender: null,
          profile: null,
          executionPolicies: null,
          cscExists: false,
        }),
      ),
    });

    expect(report.healthy).toBe(true);
    expect(check(report, "defender")?.status).toBe("unavailable");
    expect(check(report, "powershell-profile")?.status).toBe("unavailable");
    expect(check(report, "powershell-policy")?.status).toBe("unavailable");
    expect(check(report, "helper-builder")?.status).toBe("unavailable");
  });
});

describe("host probe parsers", () => {
  it("reads the real IsTamperProtected field and ignores the absent TamperProtection one", () => {
    const parsed = parseDefenderStatus(
      [
        "RealTimeProtectionEnabled=True",
        "BehaviorMonitorEnabled=True",
        "TamperProtection=",
        "IsTamperProtected=True",
      ].join("\n"),
    );

    expect(parsed.realTimeProtectionEnabled).toBe(true);
    expect(parsed.tamperProtected).toBe(true);
  });

  it("returns null for a Defender field the host does not expose", () => {
    const parsed = parseDefenderStatus("RealTimeProtectionEnabled=False");

    expect(parsed.realTimeProtectionEnabled).toBe(false);
    expect(parsed.tamperProtected).toBeNull();
  });

  it("parses the Smart App Control policy state, including absence", () => {
    expect(parseSmartAppControlState("SAC_STATE=0")).toBe(0);
    expect(parseSmartAppControlState("SAC_STATE=1")).toBe(1);
    expect(parseSmartAppControlState("SAC_STATE=2")).toBe(2);
    expect(parseSmartAppControlState("SAC_STATE=absent")).toBeNull();
    expect(parseSmartAppControlState("")).toBeNull();
  });

  it("parses the profile probe with the OneDrive flag", () => {
    const parsed = parseProfileProbe(
      [
        "PROFILE_PATH=C:\\Users\\Test\\OneDrive\\Documents\\WindowsPowerShell\\Microsoft.PowerShell_profile.ps1",
        "PROFILE_EXISTS=False",
        "PROFILE_ONEDRIVE=YES",
      ].join("\n"),
    );

    expect(parsed.path).toContain("OneDrive");
    expect(parsed.exists).toBe(false);
    expect(parsed.oneDrive).toBe(true);
  });

  it("parses Get-ExecutionPolicy -List table output", () => {
    const policies = parseExecutionPolicyList(
      [
        "        Scope ExecutionPolicy",
        "        ----- ---------------",
        "MachinePolicy       Undefined",
        "   UserPolicy       Undefined",
        "      Process          Bypass",
        "  CurrentUser    RemoteSigned",
        " LocalMachine       Undefined",
      ].join("\n"),
    );

    expect(policies.CurrentUser).toBe("RemoteSigned");
    expect(policies.LocalMachine).toBe("Undefined");
    expect(policies.Process).toBe("Bypass");
  });
});

describe("real read-only host smoke test", () => {
  it("runs the real probes without creating the store folder", async () => {
    const home = join(tempHome(), "does-not-exist");

    const report = await runDoctorDiagnostics({ env: { WONDERGUARD_HOME: home } });

    expect(report.checks.length).toBeGreaterThanOrEqual(6);
    expect(report.platform).toBe(process.platform);
    expect(existsSync(home)).toBe(false);
  }, 30_000);
});
