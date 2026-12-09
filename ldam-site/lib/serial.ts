/**
 * Small Web Serial client for the Patient-Tap Arduino Uno (115200 baud).
 * Chrome or Edge on desktop only. Parsing lives in serial-parse.ts.
 */
import { splitLines } from "./serial-parse";

export * from "./serial-parse";

export const BAUD_RATE = 115200;

export function isSerialSupported(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

/** Turn a Web Serial error into a short message a student can act on. */
export function describeSerialError(err: unknown): string {
  const e = err as { name?: string; message?: string } | null;
  const name = e?.name ?? "";
  if (name === "NotFoundError") return "No port was selected. Press Connect and pick the Arduino.";
  if (name === "InvalidStateError" || name === "NetworkError" || /already open|busy|in use/i.test(e?.message ?? ""))
    return "The port is busy. Close the Arduino IDE Serial Monitor or other tabs using it, then try again.";
  if (name === "SecurityError") return "The browser blocked serial access. Use https or localhost.";
  if (name === "NotAllowedError") return "Serial access was not allowed.";
  return e?.message ? `Serial error: ${e.message}` : "Could not talk to the serial port.";
}

export type SerialHandlers = {
  onLine: (line: string) => void;
  /** Fired once when the link ends for any reason except a deliberate disconnect(). */
  onLost: (reason: string) => void;
};

export class SerialClient {
  private port: SerialPort | null = null;
  private reader: ReadableStreamDefaultReader<string> | null = null;
  private writer: WritableStreamDefaultWriter<string> | null = null;
  private closing = false;
  private readDone: Promise<void> | null = null;
  private writeDone: Promise<void> | null = null;
  private onUsbDisconnect: ((ev: Event) => void) | null = null;

  constructor(private handlers: SerialHandlers) {}

  get connected(): boolean {
    return this.port !== null && !this.closing;
  }

  /** Opens the browser port picker, then the port. Throws on cancel or failure. */
  async connect(): Promise<void> {
    if (!isSerialSupported()) throw new Error("Web Serial is not available in this browser.");
    if (this.port) return;
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: BAUD_RATE });
    this.port = port;
    this.closing = false;

    const decoder = new TextDecoderStream();
    this.readDone = port.readable!.pipeTo(decoder.writable as unknown as WritableStream<Uint8Array>).catch(() => {});
    this.reader = decoder.readable.getReader();

    const encoder = new TextEncoderStream();
    this.writeDone = encoder.readable.pipeTo(port.writable!).catch(() => {});
    this.writer = encoder.writable.getWriter();

    this.onUsbDisconnect = (ev: Event) => {
      if ((ev as Event & { target: unknown }).target === port) void this.lost("The board was unplugged.");
    };
    navigator.serial.addEventListener("disconnect", this.onUsbDisconnect);

    void this.readLoop();
  }

  private async readLoop(): Promise<void> {
    let rest = "";
    try {
      while (this.reader) {
        const { value, done } = await this.reader.read();
        if (done) break;
        const r = splitLines(rest, value ?? "");
        rest = r.rest;
        for (const line of r.lines) this.handlers.onLine(line);
      }
    } catch {
      /* read error: handled below as a lost link */
    }
    if (!this.closing) void this.lost("The connection ended.");
  }

  private async lost(reason: string): Promise<void> {
    if (this.closing || !this.port) return;
    await this.teardown();
    this.handlers.onLost(reason);
  }

  /** Sends one newline-terminated command. */
  async write(line: string): Promise<void> {
    if (!this.writer) throw new Error("Not connected.");
    await this.writer.write(line.replace(/[\r\n]+/g, " ").trim() + "\n");
  }

  /** Deliberate disconnect. Does not fire onLost. */
  async disconnect(): Promise<void> {
    await this.teardown();
  }

  private async teardown(): Promise<void> {
    if (this.closing) return;
    this.closing = true;
    if (this.onUsbDisconnect && isSerialSupported()) {
      navigator.serial.removeEventListener("disconnect", this.onUsbDisconnect);
    }
    this.onUsbDisconnect = null;
    const { reader, writer, port } = this;
    try { await reader?.cancel(); } catch { /* already gone */ }
    try { await this.readDone; } catch { /* ignore */ }
    try { await writer?.close(); } catch { /* ignore */ }
    try { await this.writeDone; } catch { /* ignore */ }
    try { reader?.releaseLock(); } catch { /* ignore */ }
    try { await port?.close(); } catch { /* ignore */ }
    this.reader = null;
    this.writer = null;
    this.port = null;
    this.readDone = null;
    this.writeDone = null;
  }
}
