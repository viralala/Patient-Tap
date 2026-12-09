import { encryptProfile, compactJsonBytes, WIRE_OVERHEAD } from "./crypto";
import type { PatientProfile } from "@/lib/models";
import { scannedPatient } from "@/lib/mock-data";

/**
 * NFC layer.
 *
 * With Web NFC (Chrome on Android) this reads and writes a real NDEF record of
 * type application/x-patient-tap whose payload is the Base64 of the encrypted
 * blob. Everywhere else (desktop browsers, iOS) it falls back to a simulated
 * card held in memory, so every screen still works. On a desktop, use the
 * Arduino reader on /hardware to read a real card.
 */

/** MIME type of the NDEF record (25 bytes, as in the paper). */
export const MIME_TYPE = "application/x-patient-tap";

/** Largest NDEF message an NTAG215 holds: 496 B data area minus a 4 B TLV wrapper. */
export const TAG_CAPACITY_BYTES = 492;

const SCAN_LATENCY = 1400;
const WRITE_LATENCY = 1600;
const READ_TIMEOUT_MS = 20_000;
const WRITE_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/* -------------------------------------------------------------------------- */
/* Mode detection                                                             */
/* -------------------------------------------------------------------------- */

export type NfcMode = "web-nfc" | "simulated" | "reader";

interface NdefRecordLike {
  recordType: string;
  mediaType?: string;
  data?: DataView;
}
interface NdefReadingEvent {
  message: { records: NdefRecordLike[] };
}
interface NdefReaderLike {
  scan(opts?: { signal?: AbortSignal }): Promise<void>;
  write(
    message: { records: { recordType: string; mediaType: string; data: Uint8Array }[] },
    opts?: { overwrite?: boolean; signal?: AbortSignal },
  ): Promise<void>;
  onreading: ((ev: NdefReadingEvent) => void) | null;
  onreadingerror: (() => void) | null;
}

function ndefCtor(): (new () => NdefReaderLike) | null {
  if (typeof window === "undefined") return null;
  const c = (window as unknown as { NDEFReader?: new () => NdefReaderLike }).NDEFReader;
  return c ?? null;
}

/** Which path the app will use in this browser. Call on the client only. */
export function nfcMode(): NfcMode {
  if (customWriter) return "reader";
  return ndefCtor() ? "web-nfc" : "simulated";
}

/* -------------------------------------------------------------------------- */
/* Sizes                                                                      */
/* -------------------------------------------------------------------------- */

/** NDEF message size for a wire blob of `wireBytes` bytes (paper, Eq. 2). */
export function ndefMessageBytes(wireBytes: number): number {
  const payload = 4 * Math.ceil(wireBytes / 3); // Base64
  const header = payload <= 255 ? 3 : 6;
  return header + MIME_TYPE.length + payload;
}

/** NDEF message size this profile would take on the card. Drives the gauge. */
export function estimateEncodedBytes(profile: PatientProfile): number {
  return ndefMessageBytes(compactJsonBytes(profile) + WIRE_OVERHEAD);
}

/* -------------------------------------------------------------------------- */
/* Errors                                                                     */
/* -------------------------------------------------------------------------- */

/** Why a write failed. Drives specific copy on the write screen. */
export type TagWriteError =
  | "moved"
  | "full"
  | "crypto"
  | "notag"
  | "type"
  | "locked"
  | "memory"
  | "notblank"
  | "unknown";

/** What a card that is not blank already holds. */
export type CardHeld = "ours" | "other" | "corrupt";

/** Warning shown before a card that already holds data is overwritten. */
export function notBlankMessage(card: CardHeld | undefined): string {
  switch (card) {
    case "corrupt":
      return "Warning: this card holds damaged (corrupted) data. Erase it before writing a new record.";
    case "other":
      return "Warning: this card is not empty. It holds other data, not a Patient-Tap record. Erase it before writing a new record.";
    default:
      return "Warning: this card is not empty. It already holds a Patient-Tap record. Erase it before writing a new record.";
  }
}

export function tagWriteErrorMessage(e: TagWriteError): string {
  switch (e) {
    case "moved":
      return "Card moved. Hold the phone steady on the card and try again.";
    case "full":
      return "Card full. Remove old treatment-log entries to free space.";
    case "notag":
      return "No card was held on the reader in time. Tap the card on the RC522 and try again.";
    case "type":
      return "Incorrect card. It cannot hold a Patient-Tap record. Use an NTAG215 card.";
    case "locked":
      return "Restricted card. It is read- or write-protected, so nothing can be written. Use a different card.";
    case "memory":
      return "Memory problem. The write did not complete or did not verify. Hold the card steady and try again. If it keeps failing, the card memory may be faulty, so use another card.";
    case "notblank":
      return "The card is not empty.";
    case "crypto":
      return "Encryption needs HTTPS or localhost. Open this page over a secure connection.";
    default:
      return "Write failed. Try again.";
  }
}

export interface TagWriteResult {
  ok: boolean;
  error: TagWriteError | null;
  /** With error "notblank": what the card already holds. */
  card?: CardHeld;
}

export interface WriteOptions {
  /** Replace what the card already holds. Without it a card that is not blank is left alone. */
  overwrite?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Base64 helpers                                                             */
/* -------------------------------------------------------------------------- */

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function fromB64(text: string): Uint8Array {
  const bin = atob(text.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* -------------------------------------------------------------------------- */
/* Simulated card (desktop and iOS fallback)                                  */
/* -------------------------------------------------------------------------- */

/** What the simulated card currently holds. Starts empty; a write fills it. */
let simulatedCard: Uint8Array | null = null;

/* -------------------------------------------------------------------------- */
/* Write                                                                      */
/* -------------------------------------------------------------------------- */

/** A replacement card writer, for example the Arduino reader on /hardware. */
export type TagWriter = (bytes: Uint8Array, opts?: WriteOptions) => Promise<TagWriteResult>;
let customWriter: TagWriter | null = null;

/** Route writeToTag through another device while it is set. Pass null to restore the default. */
export function setTagWriter(w: TagWriter | null): void {
  customWriter = w;
}

/** A replacement card eraser, for example the Arduino reader on /hardware. */
export type TagEraser = () => Promise<TagWriteResult>;
let customEraser: TagEraser | null = null;

export function setTagEraser(e: TagEraser | null): void {
  customEraser = e;
}

/** Erase the card: remove the record and leave an empty NDEF message. */
export async function eraseTag(): Promise<TagWriteResult> {
  if (customEraser) return customEraser();
  const Ctor = ndefCtor();
  if (!Ctor) {
    await sleep(WRITE_LATENCY);
    simulatedCard = null;
    return { ok: true, error: null };
  }
  try {
    await new Ctor().write({ records: [{ recordType: "empty" }] } as never, { overwrite: true });
    return { ok: true, error: null };
  } catch (e) {
    const name = (e as { name?: string } | null)?.name;
    return { ok: false, error: name === "NetworkError" ? "moved" : "unknown" };
  }
}

/** Write encrypted bytes to the card. */
export async function writeToTag(bytes: Uint8Array, opts?: WriteOptions): Promise<TagWriteResult> {
  if (ndefMessageBytes(bytes.length) > TAG_CAPACITY_BYTES) {
    return { ok: false, error: "full" };
  }
  if (customWriter) return customWriter(bytes, opts);

  const Ctor = ndefCtor();
  if (!Ctor) {
    await sleep(WRITE_LATENCY);
    simulatedCard = bytes.slice();
    return { ok: true, error: null };
  }

  const data = new TextEncoder().encode(toB64(bytes));
  let last: TagWriteError = "unknown";
  for (let attempt = 1; attempt <= WRITE_ATTEMPTS; attempt++) {
    try {
      await new Ctor().write(
        { records: [{ recordType: "mime", mediaType: MIME_TYPE, data }] },
        { overwrite: true },
      );
      return { ok: true, error: null };
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      if (name === "NetworkError") {
        last = "moved"; // hand moved mid-write: retry
        await sleep(250 * attempt);
        continue;
      }
      return { ok: false, error: "unknown" };
    }
  }
  return { ok: false, error: last };
}

/* -------------------------------------------------------------------------- */
/* Read                                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Read the encrypted bytes from a card. Returns null if no card was presented
 * in time. A card with no Patient-Tap record returns an empty array, which the
 * decrypt step reports as unreadable.
 */
export async function readFromTag(): Promise<Uint8Array | null> {
  const Ctor = ndefCtor();
  if (!Ctor) {
    await sleep(SCAN_LATENCY);
    // A card written in this session wins; otherwise show the demo patient.
    return simulatedCard ? simulatedCard.slice() : encryptProfile(scannedPatient());
  }

  return new Promise<Uint8Array | null>((resolve) => {
    const ctl = new AbortController();
    const finish = (v: Uint8Array | null) => {
      clearTimeout(timer);
      ctl.abort();
      resolve(v);
    };
    const timer = setTimeout(() => finish(null), READ_TIMEOUT_MS);
    try {
      const reader = new Ctor();
      reader.onreading = (ev) => {
        const rec = ev.message.records.find(
          (r) => r.recordType === "mime" && r.mediaType === MIME_TYPE && r.data,
        );
        if (!rec?.data) return finish(new Uint8Array(0));
        try {
          const text = new TextDecoder().decode(rec.data);
          finish(fromB64(text));
        } catch {
          finish(new Uint8Array(0));
        }
      };
      reader.onreadingerror = () => finish(null);
      reader.scan({ signal: ctl.signal }).catch(() => finish(null));
    } catch {
      finish(null);
    }
  });
}
