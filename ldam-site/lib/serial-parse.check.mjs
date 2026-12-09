/** Run with: node --experimental-strip-types lib/serial-parse.check.mjs */
import assert from "node:assert/strict";
import { PayloadAssembler, parseLine, parseReady, parseTap, splitLines } from "./serial-parse.ts";

assert.deepEqual(parseReady("READY mux=ok nfc=ok"), { mux: "ok", nfc: "ok" });
assert.deepEqual(parseReady("READY mux=FAIL nfc=ok"), { mux: "fail", nfc: "ok" });
assert.deepEqual(parseReady("READY"), { mux: "unknown", nfc: "unknown" });
assert.equal(parseReady("TAP uid=AA"), null);

assert.deepEqual(parseTap("TAP uid=DEADBEEF known=1 blood=O- code=0"), {
  uid: "DEADBEEF", known: true, blood: "O-", code: 0,
});
assert.deepEqual(parseTap("TAP uid=0a0b0c0d known=1 blood=AB+ code=7"), {
  uid: "0A0B0C0D", known: true, blood: "AB+", code: 7,
});
assert.deepEqual(parseTap("TAP uid=11223344 known=0"), {
  uid: "11223344", known: false, blood: null, code: null,
});
assert.equal(parseTap("TAP known=1"), null);
assert.equal(parseTap("TAP uid=ZZ known=1"), null);
assert.equal(parseTap("TAPE uid=AA"), null);

assert.equal(parseLine("PONG").kind, "pong");
assert.deepEqual(parseLine("OK code=5"), { kind: "ack", code: 5 });
assert.equal(parseLine("ERR FOO").kind, "error");
assert.equal(parseLine("hello").kind, "other");

let r = splitLines("", "READY mux=ok nf");
assert.deepEqual(r, { lines: [], rest: "READY mux=ok nf" });
r = splitLines(r.rest, "c=ok\r\nTAP uid=AA known=0\n\nPO");
assert.deepEqual(r, { lines: ["READY mux=ok nfc=ok", "TAP uid=AA known=0"], rest: "PO" });

console.log("serial-parse checks passed");

// --- card payload and write protocol ---
assert.deepEqual(parseLine("PAYLOAD len=380"), { kind: "payload-start", len: 380 });
assert.deepEqual(parseLine("DATA QUJD+/=="), { kind: "payload-data", chunk: "QUJD+/==" });
assert.equal(parseLine("PAYLOAD end").kind, "payload-end");
assert.deepEqual(parseLine("PAYLOAD err=type"), { kind: "payload-err", error: "type" });
assert.equal(parseLine("PAYLOAD err=bogus").kind, "other");
assert.deepEqual(parseLine("OK write len=380"), { kind: "write-ack", step: "len" });
assert.deepEqual(parseLine("OK d"), { kind: "write-ack", step: "chunk" });
assert.deepEqual(parseLine("OK armed"), { kind: "write-ack", step: "armed" });
assert.deepEqual(parseLine("WROTE ok bytes=411"), { kind: "wrote", ok: true, bytes: 411 });
assert.deepEqual(parseLine("WROTE err=verify"), { kind: "wrote", ok: false, error: "verify" });
assert.deepEqual(parseLine("OK code=5"), { kind: "ack", code: 5 });

{
  const a = new PayloadAssembler();
  const feedAll = (lines) => { let r = null; for (const l of lines) { const x = a.feed(parseLine(l)); if (x) r = x; } return r; };
  assert.deepEqual(feedAll(["PAYLOAD len=8", "DATA QUJD", "DATA REVG", "PAYLOAD end"]), { b64: "QUJDREVG" });
  assert.deepEqual(feedAll(["PAYLOAD len=9", "DATA QUJD", "PAYLOAD end"]), { error: "short" });
  assert.deepEqual(feedAll(["PAYLOAD err=nondef"]), { error: "nondef" });
  assert.equal(feedAll(["DATA QUJD", "PAYLOAD end"]), null);
}
console.log("serial-parse.check ok");

// --- card problems ---
for (const e of ["blank", "corrupt", "locked", "nondef", "norec", "read"])
  assert.deepEqual(parseLine(`PAYLOAD err=${e}`), { kind: "payload-err", error: e });
assert.deepEqual(parseLine("WROTE err=locked"), { kind: "wrote", ok: false, error: "locked" });
assert.deepEqual(parseLine("WROTE err=notblank card=ours"), { kind: "wrote", ok: false, error: "notblank", card: "ours" });
assert.deepEqual(parseLine("WROTE err=notblank card=corrupt"), { kind: "wrote", ok: false, error: "notblank", card: "corrupt" });
assert.equal(parseLine("WROTE err=notblank card=bogus").kind, "other");
for (const a of ["wrong", "corrupt", "locked", "memory", "warn"])
  assert.deepEqual(parseLine(`ALARM ${a}`), { kind: "alarm", alarm: a });
assert.equal(parseLine("ALARM nope").kind, "other");
console.log("serial-parse card-problem checks passed");

// --- erase ---
assert.deepEqual(parseLine("OK erase"), { kind: "erase-ack" });
assert.equal(parseLine("OK erase cancel").kind, "other");
assert.deepEqual(parseLine("ERASED ok"), { kind: "erased", ok: true });
assert.deepEqual(parseLine("ERASED err=locked"), { kind: "erased", ok: false, error: "locked" });
assert.equal(parseLine("ERASED err=bogus").kind, "other");
console.log("serial-parse erase checks passed");
