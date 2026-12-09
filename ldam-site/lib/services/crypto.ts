import {
  BLOOD_TYPES,
  type BloodType,
  type LogEntry,
  type PatientProfile,
} from "@/lib/models";

/**
 * Card crypto layer: AES-256-GCM through the browser Web Crypto API.
 *
 * Wire format (matches the paper, section "Payload Format"):
 *   B = nonce[12] || ciphertext[|P|] || tag[16]
 * where P is a compact JSON projection of the profile (schema version 2).
 *
 * Demo key: one fixed 256-bit key is derived from a public seed so that this
 * page, the Android app and the Arduino reader page can all read each other's
 * cards. Anyone with this source can decrypt a demo card. A real deployment
 * needs per-card keys and key storage (see the paper, key management).
 *
 * Needs a secure context (HTTPS or localhost) because of crypto.subtle.
 */

const KEY_SEED = "patient-tap.v2.shared-responder-key.NTAG215";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
/** Fixed overhead of the wire format: nonce plus auth tag. */
export const WIRE_OVERHEAD = NONCE_BYTES + TAG_BYTES;

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * Outcome of a decrypt attempt. A failed GCM auth tag means the bytes were
 * changed or damaged, so the responder UI shows a distinct "tampered" error
 * instead of a bare null.
 */
export interface DecryptResult {
  profile: PatientProfile | null;
  tampered: boolean;
}

export const decryptOk = (r: DecryptResult): boolean =>
  r.profile !== null && !r.tampered;

/* -------------------------------------------------------------------------- */
/* Compact projection (keys from the paper's field table)                     */
/* -------------------------------------------------------------------------- */

type Compact = {
  v: number;
  id: string;
  n: string;
  bt: string;
  a: string[];
  m: [string, string, string][];
  dnr: 0 | 1;
  c: [string, string][];
  l: [string, string, string][];
};

function toCompact(p: PatientProfile): Compact {
  return {
    v: 2,
    id: p.patientId,
    n: p.name,
    bt: p.bloodType,
    a: p.allergies.filter((a) => a.trim().length > 0),
    m: p.medications.map((m) => [m.name, m.dose, m.frequency]),
    dnr: p.dnr ? 1 : 0,
    c: p.emergencyContacts.map((c) => [c.name, c.phone]),
    l: p.treatmentLog.map((e) => [e.timestamp.toISOString(), e.responderId, e.action]),
  };
}

function fromCompact(o: Partial<Compact>): PatientProfile {
  const bt = o.bt as BloodType;
  return {
    patientId: String(o.id ?? ""),
    name: String(o.n ?? ""),
    bloodType: BLOOD_TYPES.includes(bt) ? bt : "Unknown",
    allergies: (o.a ?? []).map(String),
    medications: (o.m ?? []).map(([name, dose, frequency]) => ({
      name: String(name ?? ""),
      dose: String(dose ?? ""),
      frequency: String(frequency ?? ""),
    })),
    dnr: o.dnr === 1,
    bloodDonor: false,
    organDonor: false,
    emergencyContacts: (o.c ?? []).map(([name, phone]) => ({
      name: String(name ?? ""),
      phone: String(phone ?? ""),
      relation: "",
    })),
    treatmentLog: (o.l ?? []).map(([ts, responderId, action]) => ({
      timestamp: new Date(ts ?? Date.now()),
      responderId: String(responderId ?? ""),
      action: String(action ?? ""),
    })),
  };
}

function plaintextFor(profile: PatientProfile): Uint8Array {
  return enc.encode(JSON.stringify(toCompact(profile)));
}

/* -------------------------------------------------------------------------- */
/* AES-256-GCM                                                                */
/* -------------------------------------------------------------------------- */

let cachedKey: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    return Promise.reject(
      new Error("Web Crypto is unavailable. Open this page over HTTPS or on localhost."),
    );
  }
  if (!cachedKey) {
    cachedKey = subtle
      .digest("SHA-256", enc.encode(KEY_SEED))
      .then((raw) => subtle.importKey("raw", raw, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]));
  }
  return cachedKey;
}

/** Serialize and encrypt a profile into card-ready bytes: nonce || ct || tag. */
export async function encryptProfile(profile: PatientProfile): Promise<Uint8Array> {
  const key = await getKey();
  const nonce = crypto.getRandomValues(new Uint8Array(NONCE_BYTES));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as BufferSource }, key, plaintextFor(profile) as BufferSource),
  );
  const out = new Uint8Array(NONCE_BYTES + ct.length);
  out.set(nonce, 0);
  out.set(ct, NONCE_BYTES);
  return out;
}

/** Decrypt card bytes back into a profile. A bad auth tag reports `tampered`. */
export async function decryptProfile(bytes: Uint8Array): Promise<DecryptResult> {
  if (bytes.length < WIRE_OVERHEAD) return { profile: null, tampered: true };
  const key = await getKey();
  try {
    const nonce = bytes.slice(0, NONCE_BYTES);
    const ct = bytes.slice(NONCE_BYTES);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: nonce as BufferSource }, key, ct as BufferSource);
    const profile = fromCompact(JSON.parse(dec.decode(pt)));
    return { profile, tampered: false };
  } catch {
    return { profile: null, tampered: true };
  }
}

/**
 * Append a treatment-log entry to an already encrypted blob and return the new
 * blob. Decrypts, appends, then encrypts again with a fresh nonce.
 */
export async function appendLogEntry(
  existingBytes: Uint8Array,
  entry: LogEntry,
): Promise<Uint8Array> {
  const decoded = await decryptProfile(existingBytes);
  if (!decoded.profile) return existingBytes;
  return encryptProfile({
    ...decoded.profile,
    treatmentLog: [...decoded.profile.treatmentLog, entry],
  });
}

/**
 * Plain byte length of the compact JSON for a profile. The wire size is this
 * plus WIRE_OVERHEAD. The NDEF size (what must fit the tag) comes from nfc.ts.
 */
export function compactJsonBytes(profile: PatientProfile): number {
  return plaintextFor(profile).length;
}
