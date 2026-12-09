"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Nfc, Lock, Check, AlertTriangle, RotateCcw } from "lucide-react";
import { useAppStore } from "@/lib/store";
import {
  encryptProfile,
  writeToTag,
  nfcMode,
  estimateEncodedBytes,
  tagWriteErrorMessage,
  notBlankMessage,
  TAG_CAPACITY_BYTES,
  type CardHeld,
  type NfcMode,
  type TagWriteError,
} from "@/lib/services";
import { clamp } from "@/lib/utils";
import { Screen, ScreenHeader } from "@/components/app/ui/screen";
import { PulsingRing } from "@/components/app/ui/pulsing-ring";
import { ActionButton } from "@/components/app/ui/action-button";

type Status = "ready" | "encrypting" | "writing" | "success" | "warn" | "error";

const ERROR_TITLE: Partial<Record<TagWriteError, string>> = {
  type: "Incorrect card",
  locked: "Restricted card",
  memory: "Memory problem",
  full: "Not enough space",
  notag: "No card found",
};

export function WriteToTag({ onDone }: { onDone: () => void }) {
  const profile = useAppStore((s) => s.ownerProfile);
  const [status, setStatus] = useState<Status>("ready");
  const [bytes, setBytes] = useState(0);
  const [error, setError] = useState<TagWriteError | null>(null);
  const [mode, setMode] = useState<NfcMode | null>(null);
  const [held, setHeld] = useState<CardHeld | undefined>(undefined);
  useEffect(() => setMode(nfcMode()), []);

  const run = async (overwrite = false) => {
    setError(null);
    setStatus("encrypting");
    let encoded: Uint8Array;
    try {
      encoded = await encryptProfile(profile);
    } catch {
      setError("crypto");
      setStatus("error");
      return;
    }
    setBytes(encoded.length);
    setStatus("writing");
    const res = await writeToTag(encoded, { overwrite });
    if (res.ok) setStatus("success");
    else if (res.error === "notblank") {
      setHeld(res.card);
      setStatus("warn");
    } else {
      setError(res.error);
      setStatus("error");
    }
  };

  const busy = status === "encrypting" || status === "writing";
  const fill = clamp(estimateEncodedBytes(profile) / TAG_CAPACITY_BYTES, 0, 1);

  return (
    <Screen className="flex flex-col">
      <ScreenHeader eyebrow="Patient" title="Write to tag" />

      <div className="flex flex-1 flex-col items-center justify-center pb-6 text-center">
        {status === "ready" && (
          <>
            <PulsingRing icon={Nfc} active={false} />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {mode === "simulated"
                ? "Write to a simulated card"
                : mode === "reader"
                  ? "Write to a card on the reader"
                  : "Hold your phone to the card"}
            </h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              Your record is encrypted with AES-256-GCM, then written to the
              NTAG215 in a single tap. Blood type, allergies, medications, DNR,
              contacts and the treatment log go on the card. Donor flags and
              contact relations stay on this device.
            </p>
            {mode === "reader" && (
              <p className="mt-4 max-w-xs rounded-2xl bg-paper-sunk px-4 py-3 text-left text-xs leading-relaxed text-ink/60">
                The write goes through the RC522 reader on the Uno. Press the button, then hold an NTAG215 card
                on the reader. The board checks the card first and warns you if it is not empty, is corrupted, is
                restricted or is the wrong type.
              </p>
            )}
            {mode === "simulated" && (
              <p className="mt-4 max-w-xs rounded-2xl bg-paper-sunk px-4 py-3 text-left text-xs leading-relaxed text-ink/60">
                This browser has no Web NFC (desktop and iPhone browsers do not).
                The write goes to a simulated card held in memory, so the Scan
                screen can read it back. To read a real card on a desktop, use the{" "}
                <Link href="/hardware" className="font-medium text-royal-700 underline">
                  Arduino reader
                </Link>
                . For a real write, open this page in Chrome on Android.
              </p>
            )}
          </>
        )}

        {status === "encrypting" && (
          <>
            <PulsingRing icon={Lock} />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">Encrypting record…</h2>
            <p className="mt-2 font-mono text-sm text-ink/50">compact JSON → AES-256-GCM</p>
          </>
        )}

        {status === "writing" && (
          <>
            <PulsingRing icon={Nfc} />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {mode === "reader" ? "Hold the card on the reader…" : "Writing to tag… hold steady"}
            </h2>
            <p className="mt-2 font-mono text-sm text-ink/50 tnum">
              {bytes} B encrypted
            </p>
            <div className="mt-4 h-1.5 w-56 overflow-hidden rounded-full bg-paper-sunk">
              <div
                className="h-full rounded-full bg-royal-500 transition-[width] duration-700"
                style={{ width: `${Math.round(fill * 100)}%` }}
              />
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <div className="grid h-28 w-28 place-items-center rounded-full bg-signal/15 text-signal-deep">
              <Check className="h-14 w-14" strokeWidth={2.4} />
            </div>
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">Record on the tag</h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              {bytes} bytes encrypted and written. The card
              can now be read offline.
            </p>
          </>
        )}

        {status === "warn" && (
          <>
            <div className="grid h-28 w-28 place-items-center rounded-full bg-critical/10 text-critical">
              <AlertTriangle className="h-14 w-14" strokeWidth={2} />
            </div>
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {held === "corrupt" ? "Card is corrupted" : "Card is not empty"}
            </h2>
            <p role="alert" className="mt-2 max-w-xs text-sm text-ink/70">
              {notBlankMessage(held)}
            </p>
            <p className="mt-3 max-w-xs text-xs text-ink/50">
              Nothing was written. Keep the same card on the reader if you overwrite it.
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <div className="grid h-28 w-28 place-items-center rounded-full bg-critical/10 text-critical">
              <AlertTriangle className="h-14 w-14" strokeWidth={2} />
            </div>
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {(error && ERROR_TITLE[error]) || "Write failed"}
            </h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              {error ? tagWriteErrorMessage(error) : "Something went wrong."}
            </p>
          </>
        )}
      </div>

      <div className="space-y-3">
        {status === "ready" && (
          <ActionButton onClick={() => void run()} icon={Nfc}>
            Encrypt &amp; write
          </ActionButton>
        )}
        {busy && (
          <ActionButton disabled variant="ghost">
            Working…
          </ActionButton>
        )}
        {status === "success" && (
          <>
            <ActionButton onClick={onDone}>Done</ActionButton>
            <ActionButton onClick={() => setStatus("ready")} variant="ghost" icon={RotateCcw}>
              Write again
            </ActionButton>
          </>
        )}
        {status === "warn" && (
          <>
            <ActionButton onClick={() => void run(true)} variant="critical" icon={Nfc}>
              Overwrite the card
            </ActionButton>
            <ActionButton onClick={() => setStatus("ready")} variant="ghost">
              Cancel
            </ActionButton>
          </>
        )}
        {status === "error" && (
          <ActionButton onClick={() => void run()} variant="critical" icon={RotateCcw}>
            Try again
          </ActionButton>
        )}
      </div>
    </Screen>
  );
}
