/**
 * Typosquat proximity detection.
 *
 * Edit distance is computed with a two-row dynamic program: no regex, no
 * recursion, and work bounded by `source.length * target.length` over short
 * package names. Matching is deterministic: the lowest distance wins, and ties
 * resolve to corpus order.
 */

import {
  TOP_NPM_CORPUS,
  TYPOSQUAT_MAX_DISTANCE,
  TYPOSQUAT_MIN_DISTANCE,
  TYPOSQUAT_MIN_NAME_LENGTH,
} from "@/lib/constants/security";

export interface TyposquatMatch {
  target: string;
  distance: number;
}

/** `@scope/name` compares as `name`; the scope is attacker-controlled noise. */
export function stripScope(packageName: string): string {
  if (!packageName.startsWith("@")) {
    return packageName;
  }

  const slash = packageName.indexOf("/");

  return slash === -1 ? packageName : packageName.slice(slash + 1);
}

/**
 * Standard Levenshtein distance over Unicode code points.
 *
 * When `maxDistance` is given, a length difference that already exceeds it
 * returns `maxDistance + 1` before any DP row is allocated, so two 214-character
 * package names cost no allocation at all.
 */
export function computeLevenshteinDistance(
  source: string,
  target: string,
  maxDistance?: number,
): number {
  if (source === target) {
    return 0;
  }

  const sourceCharacters = Array.from(source);
  const targetCharacters = Array.from(target);
  const lengthDifference = Math.abs(sourceCharacters.length - targetCharacters.length);

  if (maxDistance !== undefined && lengthDifference > maxDistance) {
    return maxDistance + 1;
  }

  if (sourceCharacters.length === 0) {
    return targetCharacters.length;
  }

  if (targetCharacters.length === 0) {
    return sourceCharacters.length;
  }

  const width = targetCharacters.length + 1;
  let previous = new Uint32Array(width);
  let current = new Uint32Array(width);

  for (let column = 0; column < width; column += 1) {
    previous[column] = column;
  }

  for (let row = 1; row <= sourceCharacters.length; row += 1) {
    current[0] = row;
    const sourceCharacter = sourceCharacters[row - 1] ?? "";

    for (let column = 1; column < width; column += 1) {
      const cost = sourceCharacter === targetCharacters[column - 1] ? 0 : 1;
      const substitution = (previous[column - 1] ?? 0) + cost;
      const deletion = (previous[column] ?? 0) + 1;
      const insertion = (current[column - 1] ?? 0) + 1;

      current[column] = Math.min(substitution, deletion, insertion);
    }

    const swap = previous;
    previous = current;
    current = swap;
  }

  return previous[targetCharacters.length] ?? 0;
}

/**
 * Return the closest corpus entry within `[1, 2]` edit distance, or `null`.
 *
 * An exact corpus hit is a legitimate package, not a typosquat, so it always
 * returns `null` — even when another corpus entry happens to be one edit away.
 */
export function findTyposquatMatch(
  packageName: string,
  corpus: readonly string[] = TOP_NPM_CORPUS,
): TyposquatMatch | null {
  const candidate = stripScope(packageName).toLowerCase();

  if (candidate.length === 0) {
    return null;
  }

  // A 2-3 character name is one edit away from most short corpus entries
  // (`qs` vs `ws`, `ms` vs `ws`), so short real packages such as `ws`, `qs`
  // and `ms` would be flagged. Below the floor, proximity proves nothing.
  if (candidate.length < TYPOSQUAT_MIN_NAME_LENGTH) {
    return null;
  }

  let best: TyposquatMatch | null = null;

  for (const corpusName of corpus) {
    const reference = stripScope(corpusName).toLowerCase();

    if (reference.length === 0) {
      continue;
    }

    if (reference === candidate) {
      return null;
    }

    const distance = computeLevenshteinDistance(candidate, reference, TYPOSQUAT_MAX_DISTANCE);

    if (distance < TYPOSQUAT_MIN_DISTANCE || distance > TYPOSQUAT_MAX_DISTANCE) {
      continue;
    }

    if (best === null || distance < best.distance) {
      best = { target: corpusName, distance };
    }
  }

  return best;
}
