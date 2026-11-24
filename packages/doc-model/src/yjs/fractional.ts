import { generateKeyBetween } from 'fractional-indexing';

export function getFractionalIndexBetween(a: string | null | undefined, b: string | null | undefined): string {
  try {
    return generateKeyBetween(a ?? null, b ?? null);
  } catch {
    // Fallback if keys are out of order
    return generateKeyBetween(null, null);
  }
}
