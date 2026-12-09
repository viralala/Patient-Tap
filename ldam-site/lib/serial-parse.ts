/** Pure parsing helpers for the Arduino serial protocol. No browser APIs here. */

export type Health = "ok" | "fail" | "unknown";

export const BLOOD_LABELS = ["O-", "O+", "B-", "B+", "A-", "A+", "AB-", "AB+"] as const;

export type ReadyInfo = { mux: Health; nfc: Health };
export type TapInfo = {
  uid: string;
  known: boolean;
  blood: string | null;
  code: number | null;
};

export type ParsedLine =
  | { kind: "ready"; ready: ReadyInfo }
  | { kind: "tap"; tap: TapInfo }
  | { kind: "pong" }
  | { kind: "ack"; code: number }
  | { kind: "error"; text: string }
  | { kind: "other"; text: string };

function health(v: string | undefined): Health {
  if (!v) return "unknown";
  const t = v.toLowerCase();
  if (t === "ok") return "ok";
  if (t === "fail") return "fail";
  return "unknown";
}

function fields(rest: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of rest.split(/\s+/)) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out;
}

/** "READY mux=ok nfc=ok" -> { mux: "ok", nfc: "ok" } */
export function parseReady(line: string): ReadyInfo | null {
  const t = line.trim();
  if (!/^READY(\s|$)/.test(t)) return null;
  const f = fields(t.slice(5));
  return { mux: health(f.mux), nfc: health(f.nfc) };
}

/** "TAP uid=DEADBEEF known=1 blood=O- code=0" -> TapInfo */
export function parseTap(line: string): TapInfo | null {
  const t = line.trim();
  if (!/^TAP\s/.test(t)) return null;
  const f = fields(t.slice(3));
  if (!f.uid || !/^[0-9A-Fa-f]+$/.test(f.uid)) return null;
  const known = f.known === "1";
  let code: number | null = null;
  if (known && f.code !== undefined && /^[0-7]$/.test(f.code)) code = Number(f.code);
  const blood = known && f.blood ? f.blood : null;
  return { uid: f.uid.toUpperCase(), known, blood, code };
}

export function parseLine(line: string): ParsedLine {
  const t = line.trim();
  const ready = parseReady(t);
  if (ready) return { kind: "ready", ready };
  const tap = parseTap(t);
  if (tap) return { kind: "tap", tap };
  if (t === "PONG") return { kind: "pong" };
  const ack = /^OK code=([0-7])$/.exec(t);
  if (ack) return { kind: "ack", code: Number(ack[1]) };
  if (/^ERR(\s|$)/.test(t)) return { kind: "error", text: t };
  return { kind: "other", text: t };
}

/**
 * Splits streamed text into lines. Keeps a partial last line in `rest`.
 * Handles \n and \r\n and drops empty lines.
 */
export function splitLines(buffer: string, chunk: string): { lines: string[]; rest: string } {
  const all = (buffer + chunk).split("\n");
  const rest = all.pop() ?? "";
  const lines = all.map((l) => l.replace(/\r$/, "")).filter((l) => l.length > 0);
  return { lines, rest };
}
