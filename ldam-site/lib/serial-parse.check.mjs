/** Run with: node --experimental-strip-types lib/serial-parse.check.mjs */
import assert from "node:assert/strict";
import { parseLine, parseReady, parseTap, splitLines } from "./serial-parse.ts";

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
