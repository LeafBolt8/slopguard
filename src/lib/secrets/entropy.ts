/**
 * Entropy helpers for SG-SEC-010.
 *
 * `calculateShannonEntropy` is base-2 over character frequencies. It runs on a
 * literal that is already bounded by `MAX_SCAN_LINE_LENGTH`, in O(n) time.
 */

import { DUMMY_SECRET_MARKERS } from "@/lib/constants/security";

const BITS_PER_CHARACTER_BASE = 2;

/** Shannon entropy in bits per character; `0` for an empty string. */
export function calculateShannonEntropy(value: string): number {
  if (value.length === 0) {
    return 0;
  }

  const characters = [...value];
  const frequencies = new Map<string, number>();

  for (const character of characters) {
    frequencies.set(character, (frequencies.get(character) ?? 0) + 1);
  }

  let entropy = 0;

  for (const count of frequencies.values()) {
    const probability = count / characters.length;
    entropy -= probability * Math.log(probability) / Math.log(BITS_PER_CHARACTER_BASE);
  }

  return entropy;
}

/**
 * Documented dummy shapes that must never raise a finding: dummy words,
 * angle-bracket and `${VAR}` templates, and "your_..." style instructions.
 */
export function isDummySecretValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();

  if (normalized.length === 0) {
    return true;
  }

  if (normalized.includes("${")) {
    return true;
  }

  if (normalized.startsWith("<") && normalized.endsWith(">")) {
    return true;
  }

  for (const marker of DUMMY_SECRET_MARKERS) {
    if (normalized.includes(marker)) {
      return true;
    }
  }

  return false;
}
