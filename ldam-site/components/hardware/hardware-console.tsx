"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BAUD_RATE,
  BLOOD_LABELS,
  SerialClient,
  describeSerialError,
  isSerialSupported,
  parseLine,
  type Health,
  type ReadyInfo,
  type TapInfo,
} from "@/lib/serial";
import { demoPatientOwner, scannedPatient } from "@/lib/mock-data";
import { Decoder } from "./decoder";
import { LogPanel, type LogEntry } from "./log-panel";

type Link_ = "idle" | "connecting" | "connected";
type LastTap = TapInfo & { time: string; sim: boolean };

const MAX_LINES = 200;
const UNKNOWN_READY: ReadyInfo = { mux: "unknown", nfc: "unknown" };

/** Same demo table as the firmware, plus one unknown card. */
const SIM_TAPS = [
  "TAP uid=DEADBEEF known=1 blood=O- code=0",
  "TAP uid=01020304 known=1 blood=A+ code=5",
  "TAP uid=99887766 known=0",
  "TAP uid=0A0B0C0D known=1 blood=AB+ code=7",
];

const now = () => new Date().toLocaleTimeString("en-GB");

/** Demo app records that share the tapped blood group. Display data only. */
function matchDemoRecord(blood: string | null) {
  if (!blood) return null;
  const candidates = [scannedPatient(), demoPatientOwner()];
  return candidates.find((p) => p.bloodType === blood) ?? null;
}

function Chip({ label, state, text }: { label: string; state: Health | "on" | "off" | "sim"; text: string }) {
  const tone =
    state === "ok" || state === "on"
      ? "border-pine bg-pine/25 text-bone"
      : state === "fail"
        ? "border-scarlet bg-scarlet/25 text-bone"
        : state === "sim"
          ? "border-lemon bg-lemon text-canvas"
          : "border-bone/20 text-bone/60";
  return (
    <div className={`rounded-[10px] border px-4 py-3 ${tone}`}>
      <p className="label opacity-70">{label}</p>
      <p className="font-condensed mt-1 text-2xl uppercase leading-none">{text}</p>
    </div>
  );
}

const healthText = (h: Health) => (h === "ok" ? "OK" : h === "fail" ? "Fail" : "Unknown");

export function HardwareConsole() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [link, setLink] = useState<Link_>("idle");
  const [sim, setSim] = useState(false);
  const [ready, setReady] = useState<ReadyInfo>(UNKNOWN_READY);
  const [lines, setLines] = useState<LogEntry[]>([]);
  const [lastTap, setLastTap] = useState<LastTap | null>(null);
  const [code, setCode] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const client = useRef<SerialClient | null>(null);
  const nextId = useRef(1);
  const simTimers = useRef<number[]>([]);

  useEffect(() => setSupported(isSerialSupported()), []);

  const log = useCallback((dir: LogEntry["dir"], text: string, simulated = false) => {
    const entry: LogEntry = { id: nextId.current++, time: now(), dir, text, sim: simulated };
    setLines((prev) => [...prev, entry].slice(-MAX_LINES));
  }, []);

  const onBoardLine = useCallback(
    (text: string, simulated: boolean) => {
      log("rx", text, simulated);
      const p = parseLine(text);
      if (p.kind === "ready") setReady(p.ready);
      else if (p.kind === "tap") {
        setLastTap({ ...p.tap, time: now(), sim: simulated });
        if (p.tap.known && p.tap.code !== null) setCode(p.tap.code);
      } else if (p.kind === "ack") setCode(p.code);
    },
    [log],
  );

  const stopSim = useCallback(() => {
    simTimers.current.forEach((t) => window.clearTimeout(t));
    simTimers.current = [];
  }, []);

  // Simulated feed: one READY, then a tap every few seconds.
  useEffect(() => {
    if (!sim) return;
    log("sys", "Demo mode on. Everything below is SIMULATED, no board is connected.", true);
    let i = 0;
    const tick = () => {
      onBoardLine(SIM_TAPS[i % SIM_TAPS.length], true);
      i += 1;
      simTimers.current.push(window.setTimeout(tick, 4000));
    };
    simTimers.current.push(window.setTimeout(() => onBoardLine("READY mux=ok nfc=ok", true), 400));
    simTimers.current.push(window.setTimeout(tick, 2500));
    return () => {
      stopSim();
      setReady(UNKNOWN_READY);
    };
  }, [sim, log, onBoardLine, stopSim]);

  useEffect(
    () => () => {
      stopSim();
      void client.current?.disconnect();
    },
    [stopSim],
  );

  const connect = async () => {
    setError(null);
    setSim(false);
    setLink("connecting");
    const c = new SerialClient({
      onLine: (l) => onBoardLine(l, false),
      onLost: (reason) => {
        client.current = null;
        setLink("idle");
        setReady(UNKNOWN_READY);
        setError(reason);
        log("sys", reason);
      },
    });
    try {
      await c.connect();
      client.current = c;
      setLink("connected");
      log("sys", `Connected at ${BAUD_RATE} baud. The Uno resets when the port opens, so READY follows.`);
      window.setTimeout(() => {
        if (client.current === c) void c.write("STATUS").catch(() => {});
      }, 2500);
    } catch (err) {
      client.current = null;
      setLink("idle");
      const msg = describeSerialError(err);
      setError(msg);
      log("sys", msg);
    }
  };

  const disconnect = async () => {
    const c = client.current;
    client.current = null;
    setLink("idle");
    setReady(UNKNOWN_READY);
    await c?.disconnect();
    log("sys", "Disconnected.");
  };

  const send = async (cmd: string) => {
    if (sim) {
      log("tx", cmd, true);
      const reply = (t: string) =>
        simTimers.current.push(window.setTimeout(() => onBoardLine(t, true), 150));
      if (cmd === "PING") reply("PONG");
      else if (cmd === "STATUS") reply("READY mux=ok nfc=ok");
      else if (cmd.startsWith("CODE ")) reply(`OK code=${cmd.slice(5)}`);
      return;
    }
    const c = client.current;
    if (!c) return;
    try {
      await c.write(cmd);
      log("tx", cmd);
    } catch (err) {
      setError(describeSerialError(err));
    }
  };

  const connected = link === "connected";
  const canSend = connected || sim;
  const record = lastTap?.known ? matchDemoRecord(lastTap.blood) : null;

  const btn =
    "label min-h-[44px] rounded-btn border border-bone/30 px-4 text-bone transition-colors hover:border-bone disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-bone/30";

  return (
    <div className="grid gap-6">
      {/* Connection */}
      <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="label text-bone/60">Connection</p>
            <p className="label tnum mt-2 text-bone/80">Baud {BAUD_RATE} / 8N1 / Arduino Uno</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {connected ? (
              <button type="button" onClick={disconnect} className="btn btn-line">
                <span>Disconnect</span>
                <span aria-hidden>x</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={connect}
                disabled={supported === false || link === "connecting"}
                className="btn btn-solid disabled:opacity-40"
              >
                <span>{link === "connecting" ? "Connecting..." : "Connect"}</span>
                <span aria-hidden>&rarr;</span>
              </button>
            )}
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-btn border border-bone/20 px-4">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#FFE927]"
                checked={sim}
                disabled={connected}
                onChange={(e) => setSim(e.target.checked)}
              />
              <span className="label text-bone/80">Demo without a board</span>
            </label>
          </div>
        </div>

        {supported === false && (
          <p role="alert" className="mt-4 rounded-[10px] border border-scarlet bg-scarlet/20 px-4 py-3 font-serif text-bone">
            This browser has no Web Serial. Open this page in Chrome or Edge on a desktop. You can still try the
            demo mode.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-[10px] border border-scarlet bg-scarlet/20 px-4 py-3 font-serif text-bone">
            {error}
          </p>
        )}
        {sim && (
          <p className="mt-4 rounded-[10px] border border-lemon bg-lemon px-4 py-3 font-mono text-sm font-medium uppercase tracking-wide text-canvas">
            Simulated. These readings come from a timer in this page, not from the board.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4" aria-live="polite">
          <Chip
            label="Board link"
            state={sim ? "sim" : connected ? "on" : "off"}
            text={sim ? "Simulated" : connected ? "Connected" : link === "connecting" ? "Opening" : "Offline"}
          />
          <Chip label="74153 mux self-test" state={ready.mux} text={healthText(ready.mux)} />
          <Chip label="RC522 self-test" state={ready.nfc} text={healthText(ready.nfc)} />
          <Chip label="Last decoder code" state={code === null ? "off" : "on"} text={code === null ? "None" : `Y${code}`} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <LogPanel lines={lines} onClear={() => setLines([])} />

        {/* Last card */}
        <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
          <h3 className="label text-bone/60">Last tapped card</h3>
          {lastTap ? (
            <dl className="mt-5 grid grid-cols-[6rem_1fr] gap-y-3 text-bone">
              <dt className="label text-bone/50">UID</dt>
              <dd className="tnum break-all font-mono">{lastTap.uid}</dd>
              <dt className="label text-bone/50">Known</dt>
              <dd className="font-mono">{lastTap.known ? "Yes" : "No, not in the demo table"}</dd>
              <dt className="label text-bone/50">Blood</dt>
              <dd className="font-condensed text-3xl uppercase leading-none">{lastTap.blood ?? "-"}</dd>
              <dt className="label text-bone/50">Code</dt>
              <dd className="tnum font-mono">
                {lastTap.code === null ? "-" : `${lastTap.code} (Y${lastTap.code}, ${BLOOD_LABELS[lastTap.code]})`}
              </dd>
              <dt className="label text-bone/50">At</dt>
              <dd className="tnum font-mono">
                {lastTap.time}
                {lastTap.sim && <span className="ml-2 text-lemon">SIMULATED</span>}
              </dd>
            </dl>
          ) : (
            <p className="mt-5 font-serif text-bone/60">No card yet. Tap one on the reader.</p>
          )}
          {record && (
            <p className="mt-5 border-t border-bone/15 pt-4 font-serif text-sm text-bone/70">
              The app has a demo record with this blood group: {record.name}, {record.patientId}.{" "}
              <Link href="/app" className="arrow-link text-bone underline underline-offset-4">
                Open the app
              </Link>
            </p>
          )}
        </div>
      </div>

      <Decoder code={code} />

      {/* Controls */}
      <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
        <h3 className="label text-bone/60">Send to the board</h3>
        <div className="mt-4 flex flex-wrap gap-3">
          {["BEEP", "BEEP2", "PING", "STATUS"].map((c) => (
            <button key={c} type="button" className={btn} disabled={!canSend} onClick={() => void send(c)}>
              {c}
            </button>
          ))}
        </div>
        <p className="label mt-6 text-bone/60">Show a blood code on the 74138</p>
        <div className="mt-3 flex flex-wrap gap-3" role="group" aria-label="Send CODE n">
          {BLOOD_LABELS.map((b, n) => (
            <button
              key={b}
              type="button"
              className={btn}
              disabled={!canSend}
              onClick={() => void send(`CODE ${n}`)}
              aria-label={`CODE ${n}, ${b}`}
            >
              {n} <span className="text-bone/50">{b}</span>
            </button>
          ))}
        </div>
        {!canSend && (
          <p className="mt-4 font-serif text-sm text-bone/50">Connect the board or switch on the demo to use these.</p>
        )}
      </div>
    </div>
  );
}
