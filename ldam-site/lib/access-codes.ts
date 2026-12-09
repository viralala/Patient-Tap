/**
 * Access codes for the /hardware page, one per ambulance.
 * This is a gate in the browser, not real security: the codes ship with the site.
 */
export const AMBULANCE_CODES: Record<string, string> = {
  A01: "Ambulance 1",
  A02: "Ambulance 2",
  A03: "Ambulance 3",
  A04: "Ambulance 4",
  A05: "Ambulance 5",
  A06: "Ambulance 6",
  A07: "Ambulance 7",
  A08: "Ambulance 8",
  A09: "Ambulance 9",
  A10: "Ambulance 10",
};

export function checkAccessCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  return Object.prototype.hasOwnProperty.call(AMBULANCE_CODES, code) ? code : null;
}
