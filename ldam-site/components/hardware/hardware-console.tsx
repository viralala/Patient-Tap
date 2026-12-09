"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BAUD_RATE,
  BLOOD_LABELS,
  SerialClient,
  describeSerialError,
  isSerialSupported,
  parseLine,
  PayloadAssembler,
  type ParsedLine,
  type Health,
  type ReadyInfo,
  type TapInfo,
} from "@/lib/serial";
import { Decoder } from "./decoder";
import { ReaderWorkspace, type PayloadState } from "./reader-workspace";
import {
  setTagWriter,
  setTagEraser,
  encryptProfile,
  type TagWriteResult,
  type TagWriteError,
  type WriteOptions,
  type CardHeld,
} from "@/lib/services";
import { demoPatients, DEMO_CARD_LINKS } from "@/lib/mock-data";
import { toB64 } from "@/lib/b64";
import { playAlarm, playBeep, setSoundEnabled } from "@/lib/beep";
import { useToast } from "@/components/app/ui/toast";
import { LogPanel, type LogEntry } from "./log-panel";

type Link_ = "idle" | "connecting" | "connected";
type LastTap = TapInfo & { time: string; sim: boolean; seq: number };

const MAX_LINES = 200;
const UNKNOWN_READY: ReadyInfo = { mux: "unknown", nfc: "unknown" };

/** Same demo table as the firmware, plus one unknown card. */
const SIM_TAPS: { label: string; line: string; tamper?: boolean }[] = [
  { label: "Ishaan Demo (O-)", line: "TAP uid=DEADBEEF known=1 blood=O- code=0" },
  { label: "Alex Sample (A+)", line: "TAP uid=01020304 known=1 blood=A+ code=5" },
  { label: "Priya Demo (AB+)", line: "TAP uid=0A0B0C0D known=1 blood=AB+ code=7" },
  { label: "Unlinked card", line: "TAP uid=99887766 known=0" },
  { label: "Tampered card (Priya)", line: "TAP uid=0A0B0C0D known=1 blood=AB+ code=7", tamper: true },
  { label: "Corrupted card", line: "TAP uid=0BADC0DE known=0" },
  { label: "Restricted card", line: "TAP uid=10C4ED00 known=0" },
  { label: "Wrong card (MIFARE)", line: "TAP uid=C1A55100 known=0" },
];

/** Cards that only exist in demo mode, with the fault each one has. */
const SIM_FAULTY: Record<string, "corrupt" | "locked" | "type"> = {
  "0BADC0DE": "corrupt",
  "10C4ED00": "locked",
  C1A55100: "type",
};

type Waiter = { test: (p: ParsedLine) => boolean; resolve: (p: ParsedLine | null) => void; timer: number };

const now = () => new Date().toLocaleTimeString("en-GB");

type SimKind = "blank" | "ours" | "corrupt" | "locked" | "type";

/** What a simulated card holds right now. */
function simKind(uid: string, written: Record<string, Uint8Array | null>): SimKind {
  if (uid in written) return written[uid] ? "ours" : "blank"; // null: erased in this session
  const faulty = SIM_FAULTY[uid];
  if (faulty) return faulty;
  return DEMO_CARD_LINKS[uid] ? "ours" : "blank";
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
  const [payload, setPayload] = useState<PayloadState | null>(null);
  const [sound, setSound] = useState(true);

  const client = useRef<SerialClient | null>(null);
  const nextId = useRef(1);
  const tapSeq = useRef(1);
  const assembler = useRef(new PayloadAssembler());
  const waiters = useRef<Waiter[]>([]);
  const writing = useRef(false);
  const lastUid = useRef<string | null>(null);
  const simCards = useRef<Record<string, Uint8Array | null>>({});
  const tapBeep = useRef<number | null>(null);
  const push = useToast((s) => s.push);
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
      for (const w of [...waiters.current]) {
        if (w.test(p)) {
          window.clearTimeout(w.timer);
          waiters.current = waiters.current.filter((x) => x !== w);
          w.resolve(p);
        }
      }
      if (p.kind === "ready") setReady(p.ready);
      else if (p.kind === "tap") {
        lastUid.current = p.tap.uid;
        if (writing.current) return; // the tap that goes with a card write is not a new patient
        // Same pattern as the board: one beep known, two unknown. Held back briefly so a card
        // problem (ALARM line) can replace it, as on the board.
        if (tapBeep.current) window.clearTimeout(tapBeep.current);
        const times = p.tap.known ? 1 : 2;
        tapBeep.current = window.setTimeout(() => playBeep(times), 450);
        const seq = tapSeq.current++;
        assembler.current = new PayloadAssembler();
        setPayload({ seq, status: "pending" });
        setLastTap({ ...p.tap, time: now(), sim: simulated, seq });
        if (p.tap.known && p.tap.code !== null) setCode(p.tap.code);
      } else if (p.kind === "alarm") {
        if (tapBeep.current) window.clearTimeout(tapBeep.current);
        tapBeep.current = null;
        playAlarm(p.alarm);
      } else if (p.kind === "ack") setCode(p.code);
      else if (p.kind.startsWith("payload")) {
        const r = assembler.current.feed(p);
        const seq = tapSeq.current - 1;
        if (r && "b64" in r) setPayload({ seq, status: "done", b64: r.b64 });
        else if (r) setPayload({ seq, status: "error", error: r.error });
      }
    },
    [log],
  );

  /** Pretend to be the board: a TAP line, then the payload block the sketch would stream. */
  const simTap = useCallback(
    async (line: string, tamper = false) => {
      onBoardLine(line, true);
      const uid = /uid=([0-9A-F]+)/i.exec(line)?.[1]?.toUpperCase() ?? "";
      const t = (fn: () => void, ms: number) => simTimers.current.push(window.setTimeout(fn, ms));
      const kind = simKind(uid, simCards.current);
      if (kind === "blank") return void t(() => onBoardLine("PAYLOAD err=blank", true), 250);
      if (kind === "corrupt" || kind === "locked" || kind === "type") {
        t(() => onBoardLine(`PAYLOAD err=${kind}`, true), 250);
        t(() => onBoardLine(kind === "type" ? "ALARM wrong" : `ALARM ${kind}`, true), 300);
        return;
      }
      let bytes: Uint8Array | null = simCards.current[uid] ?? null;
      if (!bytes) {
        const id = DEMO_CARD_LINKS[uid];
        const p = demoPatients().find((x) => x.patientId === id);
        if (p) bytes = await encryptProfile(p);
      }
      if (!bytes) return void t(() => onBoardLine("PAYLOAD err=blank", true), 250);
      const copy = bytes.slice();
      if (tamper) copy[20] ^= 0x01;
      const b64 = toB64(copy);
      t(() => onBoardLine(`PAYLOAD len=${b64.length}`, true), 250);
      for (let i = 0, k = 0; i < b64.length; i += 48, k++) {
        t(() => onBoardLine(`DATA ${b64.slice(i, i + 48)}`, true), 300 + k * 20);
      }
      t(() => onBoardLine("PAYLOAD end", true), 300 + Math.ceil(b64.length / 48) * 20);
    },
    [onBoardLine],
  );

  const waitFor = useCallback(
    (test: (p: ParsedLine) => boolean, ms: number) =>
      new Promise<ParsedLine | null>((resolve) => {
        const w: Waiter = {
          test: (p) => test(p) || p.kind === "error",
          resolve,
          timer: window.setTimeout(() => {
            waiters.current = waiters.current.filter((x) => x !== w);
            resolve(null);
          }, ms),
        };
        waiters.current.push(w);
      }),
    [],
  );

  const stopSim = useCallback(() => {
    simTimers.current.forEach((t) => window.clearTimeout(t));
    simTimers.current = [];
  }, []);

  // Simulated feed: one READY. Taps are sent by the buttons, so an open record is never replaced.
  useEffect(() => {
    if (!sim) return;
    log("sys", "Demo mode on. Everything below is SIMULATED, no board is connected.", true);
    simTimers.current.push(window.setTimeout(() => onBoardLine("READY mux=ok nfc=ok", true), 400));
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
    if (cmd === "BEEP") playBeep(1);
    else if (cmd === "BEEP2") playBeep(2);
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

  // Card writes from the app screens go to the board (or to a simulated card in demo mode).
  useEffect(() => {
    const real = link === "connected" && !sim;
    if (!sim && !real) return;
    const writer = async (bytes: Uint8Array, opts?: WriteOptions): Promise<TagWriteResult> => {
      if (sim) {
        await new Promise((r) => setTimeout(r, 1200));
        const uid = lastUid.current;
        if (!uid) return { ok: false, error: "notag" };
        const kind = simKind(uid, simCards.current);
        const emit = (l: string) => onBoardLine(l, true);
        if (kind === "type") {
          emit("WROTE err=type");
          emit("ALARM wrong");
          return { ok: false, error: "type" };
        }
        if (kind === "locked") {
          emit("WROTE err=locked");
          emit("ALARM locked");
          return { ok: false, error: "locked" };
        }
        if ((kind === "ours" || kind === "corrupt") && !opts?.overwrite) {
          const card: CardHeld = kind;
          emit(`WROTE err=notblank card=${card}`);
          emit(card === "corrupt" ? "ALARM corrupt" : "ALARM warn");
          return { ok: false, error: "notblank", card };
        }
        simCards.current[uid] = bytes.slice();
        log("sys", `Wrote ${bytes.length} bytes to the simulated card ${uid}.`, true);
        return { ok: true, error: null };
      }
      const c = client.current;
      if (!c) return { ok: false, error: "unknown" };
      const fail = (error: TagWriteError): TagWriteResult => ({ ok: false, error });
      const step = async (cmd: string, test: (p: ParsedLine) => boolean, ms: number) => {
        const w = waitFor(test, ms);
        await c.write(cmd);
        return w;
      };
      writing.current = true;
      try {
        const b64 = toB64(bytes);
        const a = await step(`WRITE ${b64.length}`, (p) => p.kind === "write-ack" && p.step === "len", 2500);
        if (!a || a.kind !== "write-ack") return fail("full");
        for (let i = 0; i < b64.length; i += 48) {
          const k = await step(`D ${b64.slice(i, i + 48)}`, (p) => p.kind === "write-ack" && p.step === "chunk", 2500);
          if (!k || k.kind !== "write-ack") return fail("unknown");
        }
        const wrote = waitFor((p) => p.kind === "wrote", 20000); // register first: a card already on the reader is written at once
        const armed = await step(opts?.overwrite ? "WRITE arm force" : "WRITE arm", (p) => p.kind === "write-ack" && p.step === "armed", 2500);
        if (!armed || armed.kind !== "write-ack") return fail("unknown");
        push("Hold the card on the reader now.");
        const done = await wrote;
        if (!done || done.kind !== "wrote") {
          await c.write("WRITE cancel").catch(() => {});
          return fail("notag");
        }
        if (done.ok) return { ok: true, error: null };
        if (done.error === "notblank") return { ok: false, error: "notblank", card: done.card ?? "ours" };
        return fail(
          done.error === "type"
            ? "type"
            : done.error === "full"
              ? "full"
              : done.error === "locked"
                ? "locked"
                : "memory",
        );
      } catch {
        return fail("unknown");
      } finally {
        writing.current = false;
      }
    };
    const eraser = async (): Promise<TagWriteResult> => {
      if (sim) {
        await new Promise((r) => setTimeout(r, 1200));
        const uid = lastUid.current;
        if (!uid) return { ok: false, error: "notag" };
        const kind = simKind(uid, simCards.current);
        const emit = (l: string) => onBoardLine(l, true);
        if (kind === "type") {
          emit("ERASED err=type");
          emit("ALARM wrong");
          return { ok: false, error: "type" };
        }
        if (kind === "locked") {
          emit("ERASED err=locked");
          emit("ALARM locked");
          return { ok: false, error: "locked" };
        }
        simCards.current[uid] = null;
        emit("ERASED ok");
        playBeep(1);
        log("sys", `Erased the simulated card ${uid}.`, true);
        return { ok: true, error: null };
      }
      const c = client.current;
      if (!c) return { ok: false, error: "unknown" };
      writing.current = true;
      try {
        const erased = waitFor((p) => p.kind === "erased", 20000); // register first: a card already on the reader is erased at once
        const w = waitFor((p) => p.kind === "erase-ack", 2500);
        await c.write("ERASE");
        const ack = await w;
        if (!ack || ack.kind !== "erase-ack") return { ok: false, error: "unknown" };
        push("Hold the card on the reader now.");
        const done = await erased;
        if (!done || done.kind !== "erased") {
          await c.write("ERASE cancel").catch(() => {});
          return { ok: false, error: "notag" };
        }
        if (done.ok) return { ok: true, error: null };
        return { ok: false, error: done.error === "type" ? "type" : done.error === "locked" ? "locked" : "memory" };
      } catch {
        return { ok: false, error: "unknown" };
      } finally {
        writing.current = false;
      }
    };
    setTagWriter(writer);
    setTagEraser(eraser);
    return () => {
      setTagWriter(null);
      setTagEraser(null);
    };
  }, [link, sim, log, push, waitFor, onBoardLine]);

  const connected = link === "connected";
  const canSend = connected || sim;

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

      {sim && (
        <div className="rounded-[18px] border border-lemon p-5 md:p-6">
          <p className="label text-lemon">Simulated taps. No board, no card.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            {SIM_TAPS.map((t) => (
              <button key={t.label} type="button" className={btn} onClick={() => void simTap(t.line, t.tamper)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <ReaderWorkspace tap={lastTap} payload={payload} canSend={connected} canWrite={connected || sim} onSend={(c) => void send(c)} />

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
              <dd className="font-mono">{lastTap.known ? "Yes, in the firmware table" : "Not in the firmware table"}</dd>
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
        </div>
      </div>

      <Decoder code={code} />

      {/* Controls */}
      <div className="rounded-[18px] border border-bone/15 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="label text-bone/60">Send to the board</h3>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-btn border border-bone/20 px-4">
            <input
              type="checkbox"
              className="h-4 w-4 accent-[#FFE927]"
              checked={sound}
              onChange={(e) => {
                setSound(e.target.checked);
                setSoundEnabled(e.target.checked);
                if (e.target.checked) playBeep(1);
              }}
            />
            <span className="label text-bone/80">Browser sound</span>
          </label>
        </div>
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
