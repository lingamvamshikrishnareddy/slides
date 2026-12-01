/**
 * Strips XML 1.0 illegal control characters so generated OOXML opens without repair errors
 * in Microsoft PowerPoint, Google Slides, and Apple Keynote.
 */
export function sanitizeXmlText(input: string): string {
  // Keep \t (0x09), \n (0x0A), \r (0x0D); remove 0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F, 0x7F
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}
