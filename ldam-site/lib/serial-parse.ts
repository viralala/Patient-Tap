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

/** Why the board could not hand over a card payload. */
export type PayloadError = "blank" | "type" | "nondef" | "norec" | "corrupt" | "locked" | "read";
/** Why a card write failed on the board. */
export type WriteError = "type" | "full" | "write" | "verify" | "locked" | "notblank";
/** What a card that is not blank already holds (sent with a "notblank" refusal). */
export type CardHeld = "ours" | "other" | "corrupt";
/** The buzzer patterns the board plays for card problems. */
export type AlarmKind = "wrong" | "corrupt" | "locked" | "memory" | "warn";

export type ParsedLine =
  | { kind: "ready"; ready: ReadyInfo }
  | { kind: "tap"; tap: TapInfo }
  | { kind: "payload-start"; len: number }
  | { kind: "payload-data"; chunk: string }
  | { kind: "payload-end" }
  | { kind: "payload-err"; error: PayloadError }
  | { kind: "write-ack"; step: "len" | "chunk" | "armed" | "cancel" }
  | { kind: "wrote"; ok: true; bytes: number }
  | { kind: "wrote"; ok: false; error: WriteError; card?: CardHeld }
  | { kind: "alarm"; alarm: AlarmKind }
  | { kind: "erase-ack" }
  | { kind: "erased"; ok: true }
  | { kind: "erased"; ok: false; error: "type" | "locked" | "write" | "verify" }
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
  const ps = /^PAYLOAD len=(\d{1,4})$/.exec(t);
  if (ps) return { kind: "payload-start", len: Number(ps[1]) };
  const pd = /^DATA ([A-Za-z0-9+/=]{1,64})$/.exec(t);
  if (pd) return { kind: "payload-data", chunk: pd[1] };
  if (t === "PAYLOAD end") return { kind: "payload-end" };
  const pe = /^PAYLOAD err=(blank|type|nondef|norec|corrupt|locked|read)$/.exec(t);
  if (pe) return { kind: "payload-err", error: pe[1] as PayloadError };
  if (/^OK write len=\d+$/.test(t)) return { kind: "write-ack", step: "len" };
  if (t === "OK d") return { kind: "write-ack", step: "chunk" };
  if (t === "OK armed") return { kind: "write-ack", step: "armed" };
  if (t === "OK cancel") return { kind: "write-ack", step: "cancel" };
  const wo = /^WROTE ok bytes=(\d+)$/.exec(t);
  if (wo) return { kind: "wrote", ok: true, bytes: Number(wo[1]) };
  const we = /^WROTE err=(type|full|write|verify|locked|notblank)(?: card=(ours|other|corrupt))?$/.exec(t);
  if (we) {
    const base = { kind: "wrote" as const, ok: false as const, error: we[1] as WriteError };
    return we[2] ? { ...base, card: we[2] as CardHeld } : base;
  }
  if (t === "OK erase") return { kind: "erase-ack" };
  if (t === "ERASED ok") return { kind: "erased", ok: true };
  const er = /^ERASED err=(type|locked|write|verify)$/.exec(t);
  if (er) return { kind: "erased", ok: false, error: er[1] as "type" | "locked" | "write" | "verify" };
  const al = /^ALARM (wrong|corrupt|locked|memory|warn)$/.exec(t);
  if (al) return { kind: "alarm", alarm: al[1] as AlarmKind };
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

/** Collects the DATA lines of one PAYLOAD block. */
export class PayloadAssembler {
  private expected = -1;
  private text = "";

  /** Feed a parsed line. Returns the finished Base64 text, an error, or null while still receiving. */
  feed(p: ParsedLine): { b64: string } | { error: PayloadError | "short" } | null {
    if (p.kind === "payload-start") {
      this.expected = p.len;
      this.text = "";
      return null;
    }
    if (p.kind === "payload-data" && this.expected >= 0) {
      this.text += p.chunk;
      return null;
    }
    if (p.kind === "payload-err") {
      this.expected = -1;
      return { error: p.error };
    }
    if (p.kind === "payload-end" && this.expected >= 0) {
      const ok = this.text.length === this.expected;
      const b64 = this.text;
      this.expected = -1;
      this.text = "";
      return ok ? { b64 } : { error: "short" };
    }
    return null;
  }
}
