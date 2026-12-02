/**
 * Entropy helpers for SG-SEC-010.
 *
 * `calculateShannonEntropy` is base-2 over character frequencies. It runs on a
 * literal that is already bounded by `MAX_SCAN_LINE_LENGTH`, in O(n) time.
 */

import { DUMMY_SECRET_MARKERS } from "@/lib/constants/security";

const BITS_PER_CHARACTER_BASE = 2;

/**
 * What may follow a marker and still be dummy text: lowercase words,
 * digits, `_`, `-` and `.`. A real secret appended to a marker brings
 * uppercase or base64 punctuation and fails this test, so anchoring the marker
 * does not open a bypass.
 */
const PLACEHOLDER_REMAINDER_PATTERN = /^[a-z0-9_.\-]*$/;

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
 * Documented dummy shapes that must never raise a finding: a whole-value
 * marker, a marker followed only by dummy words, angle-bracket and
 * `${VAR}` templates, and "your_..." style instructions.
 *
 * Markers are anchored at the start of the value rather than searched for
 * anywhere inside it, so a genuine high-entropy secret that happens to begin
 * with `changeme...` still reaches the entropy rule.
 */
export function isDummySecretValue(value: string): boolean {
  const trimmed = value.trim();
  const normalized = trimmed.toLowerCase();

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
    if (normalized === marker) {
      return true;
    }

    // The remainder is tested before lowercasing: a real secret appended to a
    // marker keeps its uppercase or base64 characters and is not dummy text.
    if (
      normalized.startsWith(marker) &&
      PLACEHOLDER_REMAINDER_PATTERN.test(trimmed.slice(marker.length))
    ) {
      return true;
    }
  }

  return false;
}
