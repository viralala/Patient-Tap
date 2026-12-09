"use client";

import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  ClipboardPlus,
  Copy,
  Eraser,
  FilePlus2,
  Nfc,
  Pencil,
  PhoneCall,
  ScanLine,
  SquareUser,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  MessageSquare,
} from "lucide-react";
import { BLOOD_LABELS, type TapInfo } from "@/lib/serial-parse";
import { emptyProfile, hasAllergies, type PatientProfile } from "@/lib/models";
import { DEMO_CARD_LINKS, demoPatients } from "@/lib/mock-data";
import { useAppStore } from "@/lib/store";
import { useReaderStore, type ContactAlert } from "@/lib/reader-store";
import {
  encryptProfile,
  decryptProfile,
  writeToTag,
  eraseTag,
  tagWriteErrorMessage,
  notBlankMessage,
  type DecryptResult,
} from "@/lib/services";
import { fromB64 } from "@/lib/b64";
import { playBeep } from "@/lib/beep";
import { PillNav, type NavItem } from "@/components/app/ui/pill-nav";
import { RoleSwitch, type Role } from "@/components/app/ui/role-switch";
import { PatientDashboard } from "@/components/app/patient/dashboard";
import { ProfileForm } from "@/components/app/patient/profile-form";
import { WriteToTag } from "@/components/app/patient/write-to-tag";
import { Toaster } from "@/components/app/ui/toast";
import { PulsingRing } from "@/components/app/ui/pulsing-ring";
import { Screen, ScreenHeader, Card } from "@/components/app/ui/screen";
import { ActionButton } from "@/components/app/ui/action-button";
import { DecryptedProfile } from "@/components/app/responder/decrypted-profile";
import { AddLogEntry } from "@/components/app/responder/add-log-entry";
import { TreatmentLog } from "@/components/app/responder/treatment-log";

export type WorkspaceTap = TapInfo & { seq: number; time: string; sim: boolean };

/** What the board streamed after a tap: the card's Base64 payload, or why there is none. */
export type PayloadState = {
  seq: number;
  status: "pending" | "done" | "error";
  b64?: string;
  error?: string;
};

type Source = "card" | "uid";

const FALLBACK_WHY: Record<string, string> = {
  blank: "The card is blank: there is no record on it yet. Write one from the Patient side.",
  type: "Incorrect card: it is not an NTAG, for example a MIFARE Classic card, so it cannot hold the payload.",
  nondef: "Incorrect card: it is not NDEF formatted.",
  norec: "The card has no Patient-Tap record.",
  read: "The board could not read the card memory.",
  short: "The payload arrived incomplete.",
  timeout: "The board sent no payload. The Uno may run an older sketch.",
};

const PATIENT_NAV: NavItem[] = [
  { key: "profile", label: "Profile", icon: SquareUser },
  { key: "edit", label: "Edit", icon: Pencil },
  { key: "write", label: "Write", icon: Nfc },
];

const NAV: NavItem[] = [
  { key: "record", label: "Record", icon: ScanLine },
  { key: "add", label: "Add entry", icon: ClipboardPlus },
  { key: "log", label: "Log", icon: ScrollText },
];

type Step = "idle" | "uid" | "match" | "verify" | "done" | "nomatch" | "failed" | "problem";

const stepLabels = (source: Source | null) => [
  { key: "uid" as const, label: "UID read by the RC522" },
  {
    key: "match" as const,
    label: source === "uid" ? "Card matched by UID" : "NDEF payload read from the card",
  },
  { key: "verify" as const, label: "AES-256-GCM tag verified" },
  { key: "done" as const, label: "Record shown, contacts alerted" },
];
const ORDER = ["uid", "match", "verify", "done"];

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function alertMessage(p: PatientProfile, at: string): string {
  const parts = [
    `Patient-Tap alert (demo): the card of ${p.name} (${p.patientId}) was scanned at ${at}.`,
    `Blood group on the card: ${p.bloodType}.`,
  ];
  if (hasAllergies(p)) parts.push(`Allergies on record: ${p.allergies.join(", ")}.`);
  if (p.dnr) parts.push("A do-not-resuscitate directive is on record.");
  parts.push("You are listed as an emergency contact. A responder is treating the patient.");
  return parts.join(" ");
}

export function ReaderWorkspace({
  tap,
  payload,
  canSend,
  canWrite,
  onSend,
}: {
  tap: WorkspaceTap | null;
  payload: PayloadState | null;
  canSend: boolean;
  canWrite: boolean;
  onSend: (cmd: string) => void;
}) {
  const scanned = useAppStore((s) => s.scanned);
  const setScanned = useAppStore((s) => s.setScanned);

  const links = useReaderStore((s) => s.links);
  const link = useReaderStore((s) => s.link);
  const unlink = useReaderStore((s) => s.unlink);
  const logs = useReaderStore((s) => s.logs);
  const setLog = useReaderStore((s) => s.setLog);
  const alerts = useReaderStore((s) => s.alerts);
  const addAlerts = useReaderStore((s) => s.addAlerts);
  const clearAlerts = useReaderStore((s) => s.clearAlerts);

  const [tab, setTab] = useState("record");
  const [step, setStep] = useState<Step>("idle");
  const [uid, setUid] = useState<string | null>(null);
  const [pending, setPending] = useState<string>("");
  const [source, setSource] = useState<Source | null>(null);
  const [why, setWhy] = useState<string>("");
  const [writePick, setWritePick] = useState("");
  const [writeMsg, setWriteMsg] = useState<{ tone: "info" | "ok" | "bad" | "warn"; text: string } | null>(null);
  const [writeBusy, setWriteBusy] = useState(false);
  const [needsOverwrite, setNeedsOverwrite] = useState(false);
  const [problem, setProblem] = useState<"corrupt" | "locked" | null>(null);
  const [role, setRole] = useState<Role>("responder");
  const [ptab, setPtab] = useState("profile");
  const setOwnerProfile = useAppStore((s) => s.setOwnerProfile);
  const payloadRef = useRef(payload);
  payloadRef.current = payload;
  const lastBytes = useRef<Uint8Array | null>(null);
  const alertId = useRef(1);
  const lastSeq = useRef(0);
  const logsRef = useRef(logs);
  logsRef.current = logs;

  const patients = demoPatients();
  const byId = (id: string | undefined) => patients.find((p) => p.patientId === id) ?? null;

  useEffect(() => {
    void useReaderStore.persist.rehydrate();
  }, []);

  const resolve = (u: string): PatientProfile | null =>
    byId(links[u]) ?? byId(DEMO_CARD_LINKS[u]);

  /** Show a verified record and prepare the contact alerts. */
  const show = (u: string, res: DecryptResult, t: WorkspaceTap | null) => {
    const p = res.profile;
    if (!p) return;
    setScanned(res);
    setTab("record");
    setStep("done");
    if (!t) return;
    const at = t.time;
    addAlerts(
      p.emergencyContacts.map((c) => ({
        id: alertId.current++,
        time: at,
        uid: u,
        patientId: p.patientId,
        patientName: p.name,
        contactName: c.name,
        relation: c.relation,
        phone: c.phone,
        message: alertMessage(p, at),
        simulated: t.sim,
      })),
    );
    // Light the 74138 for this blood group when the firmware did not know the card.
    if (!t.known && canSend) {
      const n = BLOOD_LABELS.indexOf(p.bloodType as (typeof BLOOD_LABELS)[number]);
      if (n >= 0) onSend(`CODE ${n}`);
    }
  };

  /** Fallback path: look the UID up, then run the record through the same encrypt and verify steps. */
  const openFromUid = async (u: string, p: PatientProfile, t: WorkspaceTap | null) => {
    setSource("uid");
    setStep("match");
    await sleep(300);
    setStep("verify");
    const withLog: PatientProfile = { ...p, treatmentLog: logsRef.current[u] ?? p.treatmentLog };
    let bytes: Uint8Array;
    try {
      bytes = await encryptProfile(withLog);
    } catch {
      setStep("failed");
      return;
    }
    lastBytes.current = bytes.slice();
    const res = await decryptProfile(bytes);
    await sleep(300);
    if (!res.profile || res.tampered) {
      setScanned(null);
      setStep("failed");
      return;
    }
    show(u, res, t);
  };

  /** Main path: decrypt the payload the board read off the card. */
  const openFromCard = async (u: string, b64: string, t: WorkspaceTap) => {
    setSource("card");
    setStep("match");
    await sleep(300);
    setStep("verify");
    let bytes: Uint8Array;
    try {
      bytes = fromB64(b64);
    } catch {
      setScanned(null);
      setStep("failed");
      return;
    }
    lastBytes.current = bytes.slice();
    let res: DecryptResult;
    try {
      res = await decryptProfile(bytes);
    } catch {
      setStep("failed");
      return;
    }
    await sleep(300);
    if (!res.profile || res.tampered) {
      setScanned(null);
      setStep("failed");
      return;
    }
    show(u, res, t);
  };

  // React to each new tap: prefer the card's own payload, fall back to the UID table.
  useEffect(() => {
    if (!tap || tap.seq === lastSeq.current) return;
    lastSeq.current = tap.seq;
    setUid(tap.uid);
    setRole("responder");
    setProblem(null);
    setTab("record");
    setScanned(null);
    setSource(null);
    setWhy("");
    setStep("uid");
    const run = async () => {
      let waited = 0;
      for (;;) {
        const pl = payloadRef.current;
        if (pl && pl.seq === tap.seq && pl.status !== "pending") break;
        if (waited >= 2500) break;
        await sleep(100);
        waited += 100;
      }
      const pl = payloadRef.current;
      if (pl && pl.seq === tap.seq && pl.status === "done" && pl.b64) {
        await openFromCard(tap.uid, pl.b64, tap);
        return;
      }
      if (pl && pl.seq === tap.seq && (pl.error === "corrupt" || pl.error === "locked")) {
        setScanned(null);
        setProblem(pl.error);
        setStep("problem");
        return;
      }
      setWhy(FALLBACK_WHY[pl && pl.seq === tap.seq ? (pl.error ?? "timeout") : "timeout"] ?? FALLBACK_WHY.timeout);
      const p = resolve(tap.uid);
      if (!p) {
        setScanned(null);
        setSource("uid");
        setStep("nomatch");
        return;
      }
      await openFromUid(tap.uid, p, tap);
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tap]);

  const tamperTest = async () => {
    const b = lastBytes.current;
    if (!b) return;
    const copy = b.slice();
    copy[20] ^= 0x01;
    const res = await decryptProfile(copy);
    if (!res.profile || res.tampered) {
      setScanned(null);
      setStep("failed");
    }
  };

  const eraseCard = async () => {
    setWriteBusy(true);
    setNeedsOverwrite(false);
    setWriteMsg({ tone: "info", text: "Hold the card you want to erase on the reader." });
    const r = await eraseTag();
    setWriteMsg(
      r.ok
        ? { tone: "ok", text: "Card erased. It is empty now." }
        : { tone: "bad", text: r.error ? tagWriteErrorMessage(r.error) : "Erase failed." },
    );
    setWriteBusy(false);
  };

  const writeCard = async () => {
    const p = byId(writePick);
    if (!p) return;
    setWriteBusy(true);
    setNeedsOverwrite(false);
    setWriteMsg({ tone: "info", text: "Hold a blank or NTAG215 card on the reader." });
    try {
      const bytes = await encryptProfile(p);
      const r = await writeToTag(bytes);
      if (r.ok) setWriteMsg({ tone: "ok", text: `Wrote ${p.name} to the card. Tap it to read it back.` });
      else if (r.error === "notblank") {
        setNeedsOverwrite(true);
        setWriteMsg({ tone: "warn", text: `${notBlankMessage(r.card)} Nothing was written. A card that holds data is never overwritten.` });
      } else setWriteMsg({ tone: "bad", text: r.error ? tagWriteErrorMessage(r.error) : "Write failed." });
    } catch {
      setWriteMsg({ tone: "bad", text: tagWriteErrorMessage("crypto") });
    }
    setWriteBusy(false);
  };

  // Keep log entries added in the app screens, per card.
  useEffect(() => {
    const prof = scanned?.profile;
    if (!prof || !uid || source !== "uid") return;
    const stored = logsRef.current[uid];
    if (!stored || stored.length !== prof.treatmentLog.length) setLog(uid, prof.treatmentLog);
  }, [scanned, uid, source, setLog]);

  const profile = scanned?.profile ?? null;

  useEffect(() => {
    if (step === "failed") playBeep(1, 300, 450); // low tone: verification failed
  }, [step]);

  const waiting = (
    <Screen className="flex flex-col">
      <ScreenHeader eyebrow="Responder" title="Hold a card on the reader" />
      <div className="flex flex-1 flex-col items-center justify-center pb-6 text-center">
        {step === "failed" ? (
          <>
            <PulsingRing icon={ShieldAlert} active={false} tone="critical" />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">Verification failed</h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              The AES-256-GCM auth tag did not match. This record was corrupted or tampered with.
              Do not trust its contents.
            </p>
          </>
        ) : step === "problem" ? (
          <>
            <PulsingRing icon={ShieldAlert} active={false} tone="critical" />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {problem === "locked" ? "Restricted card" : "Card is corrupted"}
            </h2>
            <p role="alert" className="mt-2 max-w-xs text-sm text-ink/70">
              {problem === "locked"
                ? "This card is read-protected, so the record cannot be read. Use a different card."
                : "The data on this card is damaged, so the record cannot be trusted or read. Do not use this card. Write a fresh record to a new card, or overwrite this one from the Patient side."}
            </p>
            <p className="mt-3 max-w-xs text-xs text-ink/50">The reader sounded the alarm pattern for this card.</p>
          </>
        ) : step === "nomatch" && uid ? (
          <div className="w-full max-w-xs text-left">
            <h2 className="font-display text-xl font-semibold text-ink">Card not linked</h2>
            <p className="mt-2 text-sm text-ink/55">
              UID <span className="font-mono text-ink">{uid}</span> is not linked to a record on
              this page. {why} Link it to one of the demo patients:
            </p>
            <select
              value={pending}
              onChange={(e) => setPending(e.target.value)}
              className="mt-4 w-full rounded-2xl border border-paper-line bg-paper-card px-4 py-3 text-sm text-ink"
              aria-label="Demo patient"
            >
              <option value="">Choose a patient</option>
              {patients.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.name} · {p.patientId} · {p.bloodType}
                </option>
              ))}
            </select>
            <div className="mt-3">
              <ActionButton
                disabled={!pending}
                icon={Nfc}
                onClick={() => {
                  const p = byId(pending);
                  if (!p) return;
                  link(uid, p.patientId);
                  void openFromUid(uid, p, tap);
                }}
              >
                Link card and open
              </ActionButton>
            </div>
          </div>
        ) : step === "idle" ? (
          <>
            <PulsingRing icon={Nfc} active />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">Waiting for a card</h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              Tap a card on the RC522. The record opens here the moment the Uno reports the tap.
            </p>
          </>
        ) : (
          <>
            <PulsingRing icon={Nfc} active />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">Reading card…</h2>
          </>
        )}
      </div>
    </Screen>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,460px)_1fr]">
      {/* The phone-style app screens, driven by the reader */}
      <div>
        <div className="relative mx-auto flex h-[min(860px,88vh)] max-w-[460px] flex-col overflow-hidden rounded-[36px] border border-bone/20 bg-paper text-ink">
          <div className="shrink-0 border-b border-paper-line bg-paper-sunk/60 px-4 py-2.5">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-ink/55">
              <span>{role === "patient" ? "Patient · write a card" : "Responder · RC522 reader"}</span>
              {role === "patient" ? (
                <button
                  type="button"
                  onClick={() => {
                    setOwnerProfile({
                      ...emptyProfile(),
                      patientId: `PT-${Math.floor(1000 + Math.random() * 9000)}`,
                    });
                    setPtab("edit");
                  }}
                  className="inline-flex items-center gap-1 text-royal-600 transition-colors hover:text-royal-800"
                >
                  <FilePlus2 className="h-3 w-3" /> New blank profile
                </button>
              ) : (
                <span className="text-royal-600">{uid ? `UID ${uid}` : "No card yet"}</span>
              )}
            </div>
            <div className="mt-2">
              <RoleSwitch role={role} onChange={setRole} />
            </div>
          </div>
          <div className="relative flex-1 overflow-hidden">
            {role === "patient" ? (
              <>
                <div key={`patient-${ptab}`} className="screen-in h-full">
                  {ptab === "profile" && <PatientDashboard onEdit={() => setPtab("edit")} onWrite={() => setPtab("write")} />}
                  {ptab === "edit" && <ProfileForm onSaved={() => setPtab("profile")} />}
                  {ptab === "write" && <WriteToTag onDone={() => setPtab("profile")} />}
                </div>
                <PillNav items={PATIENT_NAV} active={ptab} onChange={setPtab} />
              </>
            ) : (
            <>
            <div key={`${tab}-${profile ? profile.patientId : "none"}-${step}`} className="screen-in h-full">
              {tab === "record" &&
                (profile ? (
                  <DecryptedProfile
                    onAddLog={() => setTab("add")}
                    onViewLog={() => setTab("log")}
                    onRescan={() => {
                      setScanned(null);
                      setStep("idle");
                    }}
                  />
                ) : (
                  waiting
                ))}
              {tab === "add" && <AddLogEntry onSaved={() => setTab("log")} onGoScan={() => setTab("record")} />}
              {tab === "log" && <TreatmentLog onGoScan={() => setTab("record")} />}
            </div>
            <PillNav items={NAV} active={tab} onChange={setTab} />
            </>
            )}
          </div>
        </div>
      </div>

      {/* Reader-side panels */}
      <div className="grid content-start gap-6">
        <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
          <h3 className="label text-bone/60">What happened on this tap</h3>
          <ol className="mt-4 grid gap-2.5">
            {stepLabels(source).map((s) => {
              const cur = ORDER.indexOf(step);
              const idx = ORDER.indexOf(s.key);
              const done = step === "done" || (cur >= 0 && idx < cur) || (cur === idx && s.key === "done");
              const active = cur === idx && step !== "done";
              const bad =
                (step === "failed" && s.key === "verify") ||
                ((step === "nomatch" || step === "problem") && s.key === "match");
              return (
                <li key={s.key} className="flex items-center gap-3 font-mono text-[13px]">
                  <span
                    className={`grid h-5 w-5 place-items-center rounded-full border text-[10px] ${
                      bad
                        ? "border-scarlet bg-scarlet/40 text-bone"
                        : done
                          ? "border-pine bg-pine/40 text-bone"
                          : active
                            ? "border-lemon text-lemon"
                            : "border-bone/25 text-bone/30"
                    }`}
                  >
                    {bad ? "!" : done ? "✓" : ""}
                  </span>
                  <span className={done || active || bad ? "text-bone" : "text-bone/40"}>{s.label}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-5 border-t border-bone/15 pt-4 font-serif text-sm leading-relaxed text-bone/65">
            {source === "card" ? (
              <>
                Source: the encrypted NDEF payload on the card. The Uno read it from the NTAG215 and this page
                decrypted it in your browser. No UID table was used.
              </>
            ) : source === "uid" ? (
              <>
                Source: UID lookup. {why} The record was matched by the card&apos;s UID and then run through the same
                AES-256-GCM encrypt and verify steps.
              </>
            ) : (
              <>
                An NTAG215 card with a Patient-Tap record is read in full and decrypted here. Any other card
                (for example MIFARE Classic) falls back to a UID lookup that you can link below.
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={!lastBytes.current || step === "idle"}
              onClick={() => void tamperTest()}
              className="label min-h-[44px] rounded-btn border border-bone/30 px-4 text-bone transition-colors hover:border-bone disabled:cursor-not-allowed disabled:opacity-35"
            >
              Tamper test: flip one bit
            </button>
          </div>
        </div>

        <div className="rounded-[18px] border border-bone/15 p-5 md:p-6" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <h3 className="label flex items-center gap-2 text-bone/60">
              <BellRing className="h-4 w-4" /> Emergency-contact alerts
            </h3>
            {alerts.length > 0 && (
              <button type="button" onClick={clearAlerts} className="label text-bone/50 hover:text-bone">
                Clear
              </button>
            )}
          </div>
          <p className="mt-3 rounded-[10px] border border-lemon bg-lemon px-3 py-2 font-mono text-xs font-medium uppercase tracking-wide text-canvas">
            Prepared, not sent. This site has no SMS service.
          </p>
          {alerts.length === 0 ? (
            <p className="mt-4 font-serif text-bone/60">
              Tap a linked card. One message per emergency contact appears here.
            </p>
          ) : (
            <ul className="mt-4 grid gap-3">
              {alerts.map((a) => (
                <li key={a.id} className="rounded-[12px] border border-bone/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-serif text-lg text-bone">
                      {a.contactName}
                      {a.relation && <span className="text-bone/50"> · {a.relation}</span>}
                    </p>
                    <span className="label tnum text-bone/50">
                      {a.time}
                      {a.simulated && <span className="ml-2 text-lemon">SIMULATED TAP</span>}
                    </span>
                  </div>
                  <p className="tnum mt-1 font-mono text-sm text-bone/70">{a.phone}</p>
                  <p className="mt-3 font-serif text-[15px] leading-relaxed text-bone/80">{a.message}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <a
                      href={`tel:${a.phone.replace(/[^+\d]/g, "")}`}
                      className="label inline-flex min-h-[40px] items-center gap-2 rounded-btn border border-bone/30 px-3 text-bone hover:border-bone"
                    >
                      <PhoneCall className="h-3.5 w-3.5" /> Call
                    </a>
                    <a
                      href={`sms:${a.phone.replace(/[^+\d]/g, "")}?body=${encodeURIComponent(a.message)}`}
                      className="label inline-flex min-h-[40px] items-center gap-2 rounded-btn border border-bone/30 px-3 text-bone hover:border-bone"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> SMS draft
                    </a>
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard?.writeText(a.message)}
                      className="label inline-flex min-h-[40px] items-center gap-2 rounded-btn border border-bone/30 px-3 text-bone hover:border-bone"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
          <h3 className="label flex items-center gap-2 text-bone/60">
            <Nfc className="h-4 w-4" /> Write a card
          </h3>
          <p className="mt-3 font-serif text-sm text-bone/65">
            Puts a demo patient&apos;s encrypted record on an NTAG215 card through the RC522, the same record the
            app writes with a phone. Adding a treatment entry in the phone frame re-writes the card the same way.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <select
              value={writePick}
              onChange={(e) => setWritePick(e.target.value)}
              aria-label="Patient to write"
              className="min-h-[44px] rounded-btn border border-bone/30 bg-canvas px-3 font-mono text-sm text-bone"
            >
              <option value="">Choose a patient</option>
              {patients.map((p) => (
                <option key={p.patientId} value={p.patientId}>
                  {p.name} · {p.patientId} · {p.bloodType}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!writePick || writeBusy || !canWrite}
              onClick={() => void writeCard()}
              className="label min-h-[44px] rounded-btn border border-bone/30 px-4 text-bone transition-colors hover:border-bone disabled:cursor-not-allowed disabled:opacity-35"
            >
              {writeBusy ? "Waiting for card..." : "Write to card"}
            </button>
            <button
              type="button"
              disabled={writeBusy || !canWrite}
              onClick={() => void eraseCard()}
              className="label inline-flex min-h-[44px] items-center gap-2 rounded-btn border border-scarlet px-4 text-bone transition-colors hover:bg-scarlet/20 disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Eraser className="h-4 w-4" /> Erase card
            </button>
          </div>
          {!canWrite && (
            <p className="mt-3 font-serif text-sm text-bone/50">Connect the board or switch on the demo first.</p>
          )}
          {writeMsg && (
            <p
              role="status"
              className={`mt-3 font-mono text-sm ${
                writeMsg.tone === "bad" ? "text-scarlet" : writeMsg.tone === "ok" ? "text-bone" : "text-lemon"
              }`}
            >
              {writeMsg.tone === "warn" && <span className="mr-2 font-semibold uppercase">Warning</span>}
              {writeMsg.text}
            </p>
          )}
          {needsOverwrite && (
            <div className="mt-3 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={writeBusy}
                onClick={() => void eraseCard()}
                className="label min-h-[44px] rounded-btn border border-scarlet px-4 text-bone transition-colors hover:bg-scarlet/20 disabled:opacity-35"
              >
                Erase the card
              </button>
              <button
                type="button"
                onClick={() => {
                  setNeedsOverwrite(false);
                  setWriteMsg(null);
                }}
                className="label min-h-[44px] rounded-btn border border-bone/30 px-4 text-bone hover:border-bone"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
          <h3 className="label flex items-center gap-2 text-bone/60">
            <ShieldCheck className="h-4 w-4" /> Card registry
          </h3>
          <ul className="mt-4 grid gap-2 font-mono text-[13px]">
            {Object.entries({ ...DEMO_CARD_LINKS, ...links }).map(([u, id]) => {
              const p = byId(id);
              const mine = u in links;
              return (
                <li key={u} className="flex flex-wrap items-center justify-between gap-2 border-b border-bone/10 pb-2">
                  <span className="tnum text-bone">{u}</span>
                  <span className="text-bone/70">
                    {p ? `${p.name} · ${p.patientId} · ${p.bloodType}` : id}
                  </span>
                  {mine ? (
                    <button type="button" onClick={() => unlink(u)} className="label text-bone/50 hover:text-bone">
                      Unlink
                    </button>
                  ) : (
                    <span className="label text-bone/35">Built in</span>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-4 font-serif text-sm text-bone/60">
            Your own card has a different UID. Tap it, then link it to a demo patient. Links stay in this
            browser only.
          </p>
        </div>
      </div>

      <Toaster />
    </div>
  );
}
