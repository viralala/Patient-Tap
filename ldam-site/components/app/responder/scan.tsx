"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Nfc, ShieldAlert, SearchX, RotateCcw } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { readFromTag, decryptProfile, nfcMode, type NfcMode } from "@/lib/services";
import { Screen, ScreenHeader } from "@/components/app/ui/screen";
import { PulsingRing } from "@/components/app/ui/pulsing-ring";
import { ActionButton } from "@/components/app/ui/action-button";
import { DecryptedProfile } from "./decrypted-profile";

type Status = "idle" | "scanning" | "notag" | "tampered" | "error";

export function ResponderScan({
  onAddLog,
  onViewLog,
}: {
  onAddLog: () => void;
  onViewLog: () => void;
}) {
  const scanned = useAppStore((s) => s.scanned);
  const setScanned = useAppStore((s) => s.setScanned);
  const [status, setStatus] = useState<Status>("idle");
  const [mode, setMode] = useState<NfcMode | null>(null);
  useEffect(() => setMode(nfcMode()), []);

  const scan = async () => {
    setStatus("scanning");
    const bytes = await readFromTag();
    if (!bytes) {
      setStatus("notag");
      return;
    }
    let res;
    try {
      res = await decryptProfile(bytes);
    } catch {
      setStatus("error");
      return;
    }
    if (!res.profile || res.tampered) {
      setStatus("tampered");
      return;
    }
    setScanned(res);
    setStatus("idle");
  };

  // Decrypted record view once a valid tag is in hand.
  if (scanned?.profile) {
    return (
      <DecryptedProfile
        onAddLog={onAddLog}
        onViewLog={onViewLog}
        onRescan={() => {
          setScanned(null);
          setStatus("idle");
        }}
      />
    );
  }

  const scanning = status === "scanning";

  return (
    <Screen className="flex flex-col">
      <ScreenHeader eyebrow="Responder" title="Scan a tag" />

      <div className="flex flex-1 flex-col items-center justify-center pb-6 text-center">
        {status === "error" ? (
          <>
            <PulsingRing icon={ShieldAlert} active={false} tone="critical" />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              Cannot decrypt here
            </h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              Encryption needs HTTPS or localhost. Open this page over a secure
              connection and scan again.
            </p>
          </>
        ) : status === "tampered" ? (
          <>
            <PulsingRing icon={ShieldAlert} active={false} tone="critical" />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              Verification failed
            </h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              The AES-256-GCM auth tag did not match. This record was corrupted
              or tampered with. Do not trust its contents.
            </p>
          </>
        ) : status === "notag" ? (
          <>
            <PulsingRing icon={SearchX} active={false} />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">No tag detected</h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              Move the phone closer to the card and hold still.
            </p>
          </>
        ) : (
          <>
            <PulsingRing icon={Nfc} active />
            <h2 className="mt-6 font-display text-xl font-semibold text-ink">
              {scanning ? "Reading card…" : mode === "simulated" ? "Simulated scan" : "Hold near a card"}
            </h2>
            <p className="mt-2 max-w-xs text-sm text-ink/55">
              {scanning
                ? mode === "simulated"
                  ? "Reading the simulated card and decrypting it."
                  : "Decrypting the record on the NTAG215."
                : "Tap to read and decrypt the patient's record. No network required."}
            </p>
            {mode === "simulated" && !scanning && (
              <p className="mt-4 max-w-xs rounded-2xl bg-paper-sunk px-4 py-3 text-left text-xs leading-relaxed text-ink/60">
                This browser has no Web NFC (desktop and iPhone browsers do not),
                so Scan runs a simulated card with fictional demo data. On a
                desktop, the way to read a real card is the{" "}
                <Link href="/hardware" className="font-medium text-royal-700 underline">
                  Arduino reader
                </Link>
                . For a real tap, open this page in Chrome on Android.
              </p>
            )}
          </>
        )}
      </div>

      <div>
        {status === "idle" && (
          <ActionButton onClick={scan} icon={Nfc}>
            {mode === "simulated" ? "Run simulated scan" : "Scan card"}
          </ActionButton>
        )}
        {scanning && (
          <ActionButton disabled variant="ghost">
            Scanning…
          </ActionButton>
        )}
        {(status === "notag" || status === "tampered" || status === "error") && (
          <ActionButton
            onClick={scan}
            variant={status === "tampered" || status === "error" ? "critical" : "primary"}
            icon={RotateCcw}
          >
            Scan again
          </ActionButton>
        )}
      </div>
    </Screen>
  );
}
