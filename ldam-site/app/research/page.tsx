import type { Metadata } from "next";
import Image from "next/image";
import { SiteNav } from "@/components/redesign/site-nav";
import { SiteFooter } from "@/components/redesign/footer";
import { site } from "@/lib/site";
import { IndexNav, SECTIONS } from "@/components/research/index-nav";
import { Pipeline, WireLayout } from "@/components/research/pipeline";
import { ReferenceList } from "@/components/research/references";
import { C, Formula, Note, P, Sec, Table } from "@/components/research/ui";

export const metadata: Metadata = {
  title: "Research",
  description:
    "The Patient-Tap paper: an offline, NFC-based emergency medical ID with AES-256-GCM authenticated encryption, and the LDAM hardware reader built on top of it.",
};

const sec = (id: (typeof SECTIONS)[number]["id"]) => {
  const i = SECTIONS.findIndex((s) => s.id === id);
  return { id, n: String(i + 1).padStart(2, "0"), title: SECTIONS[i].title };
};

export default function ResearchPage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="w-full max-w-full overflow-x-clip bg-canvas pt-16 text-bone">
        <div className="shell pb-24 pt-14 md:pt-24">
          {/* Title block */}
          <header className="max-w-4xl">
            <p className="label text-bone/50">Research / We wrote the paper too</p>
            <h1 className="display mt-5 text-[clamp(3rem,9vw,7.5rem)]">{site.name}</h1>
            <p className="mt-6 max-w-2xl font-serif text-[clamp(1.1rem,1.5vw,1.35rem)] leading-snug text-bone/70">
              An offline, NFC-based emergency medical ID with AES-256-GCM authenticated
              encryption.
            </p>
            <ul className="mt-8 grid max-w-2xl gap-x-8 gap-y-1 font-mono text-[13px] text-bone/80 sm:grid-cols-2">
              {site.team.map((m) => (
                <li key={m.name}>
                  {m.name} <span className="text-bone/45">/ {m.dept}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 font-mono text-[13px] text-bone/80">
              {site.guide.name} <span className="text-bone/45">/ Guide</span>
            </p>
            <p className="label mt-6 text-bone/50">
              {site.institute} / {site.course} / {site.academicYear}
            </p>
          </header>

          <div className="mt-14 grid gap-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
            <IndexNav />

            <div className="min-w-0">
              {/* 1 */}
              <Sec {...sec("card")}>
                <P>
                  The card carries one NDEF record. The app does not write the whole profile.
                  It projects the fields the user picked onto a JSON object with one- and
                  two-letter keys. Medications, contacts and treatment-log entries are
                  positional arrays, which removes repeated key names. Every payload has a
                  schema version <C>v</C>, currently 2, so later formats can be told apart.
                </P>
                <Table
                  caption="Table I. Fields in the compact tag projection."
                  head={["Key", "Content", "Included when"]}
                  rows={[
                    [<C key="v">v</C>, "Schema version (2)", "Always"],
                    [<C key="id">id, n, bt</C>, "Patient ID, name, blood type", "Basic info"],
                    [<C key="a">a</C>, "List of allergies", "Allergies"],
                    [<C key="m">m</C>, "[name, dose, frequency] per drug", "Medications"],
                    [<C key="dnr">dnr</C>, "Do-not-resuscitate flag (0/1)", "DNR"],
                    [<C key="c">c</C>, "[name, phone] per contact", "Contacts"],
                    [<C key="l">l</C>, "[time, responder ID, action]", "Treatment log"],
                  ]}
                />
              </Sec>

              {/* 2 */}
              <Sec {...sec("payload")}>
                <P>
                  The UTF-8 JSON string P is encrypted with AES-256-GCM [1] under key K and a
                  fresh 96-bit nonce drawn from the platform&apos;s secure random number
                  generator. No associated data is used. The result is packed as nonce, then
                  ciphertext, then the 16-byte tag, so the binary size is |B| = |P| + 28 bytes.
                  The layout is byte-for-byte the same as the browser Web Crypto API output,
                  so tags from the web prototype and the Android app are interchangeable.
                </P>
                <Pipeline />
                <WireLayout />
                <P>
                  B is then Base64-encoded, which grows it by 4/3, and stored as the payload of
                  one NDEF media record with MIME type <C>application/x-patient-tap</C> [6].
                </P>
                <P>
                  On read, the app looks for a record with that MIME type first, so it can
                  ignore other records on the card, such as a maker URL. It decodes Base64,
                  rejects anything shorter than 28 bytes, then tries GCM decryption. A tag
                  mismatch is shown as a tampered or unreadable card. No plaintext is shown
                  unless verification succeeds.
                </P>
              </Sec>

              {/* 3 */}
              <Sec {...sec("capacity")}>
                <P>
                  The target tag is the NXP NTAG215 with 504 bytes of user memory [7]. Its
                  capability container declares a 496-byte NDEF area and the TLV wrapper takes
                  4 of those, so the largest NDEF message it can hold is 492 bytes.
                </P>
                <Formula>{`S(|B|) = h + |tau| + 4 * ceil(|B| / 3)

|tau| = 25 B   (the MIME type)
h     = 3 B    for a payload up to 255 B, else 6 B`}</Formula>
                <P>
                  A unit test checks this formula against the record the NFC library really
                  builds. The app refuses to write a message over 492 bytes, and again if it is
                  larger than what the physical tag reports.
                </P>
                <Table
                  caption="Table II. Measured payload sizes for the demo profile."
                  head={["Stage", "All fields", "Basic + allergies"]}
                  rows={[
                    ["JSON plaintext |P|", "257 B", "85 B"],
                    ["Encrypted binary |B|", "285 B", "113 B"],
                    ["Base64 payload", "380 B", "152 B"],
                    ["NDEF record", "411 B", "180 B"],
                    ["NTAG215 NDEF capacity", "492 B", "492 B"],
                  ]}
                />
                <Note label="Largest payload that fits">
                  Because of Base64 and the record header, the largest encrypted payload on an
                  NTAG215 is |B| = 345 B, which is 317 B of JSON, not the full 504 B. Writing B
                  as a binary record would win back about 115 B. The authors plan that for the
                  next schema version.
                </Note>
              </Sec>

              {/* 4 */}
              <Sec {...sec("keys")}>
                <Note label="Read this first" tone="warn">
                  This is acceptable for a feasibility prototype. It is not acceptable for
                  deployment.
                </Note>
                <P>
                  <strong className="text-bone">One shared key.</strong> So that any copy of
                  the app can act as a responder with no account and no network, the prototype
                  uses one shared responder key for every tag: K = SHA-256(s), where s is a
                  fixed string compiled into the app. Every copy derives the same K. That gives{" "}
                  <strong className="text-bone">
                    integrity, not confidentiality, against someone who has the app
                  </strong>
                  . Anyone who extracts s can decrypt any tag and can also make tags that
                  verify. The confidentiality only holds against readers without the app, such
                  as a generic NFC reader.
                </P>
                <P>
                  A deployable design needs keys in hardware-backed storage such as the Android
                  Keystore [8], per-patient or per-card keys instead of one global key, and a
                  way for authorised responders to get those keys.
                </P>
                <P>
                  <strong className="text-bone">Share-link keys.</strong> Emergency share links
                  sent through the optional cloud service do not use K. Each link is encrypted
                  under a fresh random 256-bit key that travels only in the URL fragment, so it
                  never reaches the server. A unit test confirms one link&apos;s key cannot open
                  another.
                </P>
                <P>
                  <strong className="text-bone">Nonces.</strong> Nonces are 96 bits, random,
                  and new for every write. Since all tags share one key, the chance of reuse
                  grows with total writes across all users. Random 96-bit nonces stay within
                  NIST&apos;s bound of 2^32 invocations per key [1], but a per-card key would
                  remove the shared exposure. Reusing a nonce under GCM leaks the authentication
                  subkey and allows forgeries [9].
                </P>
                <P>
                  <strong className="text-bone">Local PIN.</strong> The app lock stores
                  SHA-256(salt : PIN) with a random 128-bit salt and never stores the PIN. The
                  salt defeats precomputed tables. But one fast hash over a 4 to 6 digit PIN can
                  still be brute-forced offline in well under a second. Production needs a
                  memory-hard function such as Argon2id [10], [11] with attempt limits.
                </P>
              </Sec>

              {/* 5 */}
              <Sec {...sec("evaluation")}>
                <P>
                  The security- and safety-critical logic is covered by 20 unit tests in the
                  project repository [2]. All 20 pass on Flutter 3.44.5 and Dart 3.12.2. The
                  tests run the production code directly. The crypto primitives come from the{" "}
                  <C>cryptography</C> Dart package.
                </P>
                <Table
                  caption="Table III. Unit-test results, 20 of 20 passing."
                  head={["Area (tests)", "Property verified"]}
                  minWidth="36rem"
                  rows={[
                    [
                      "Encryption (7)",
                      "Round trip is correct. Output matches the wire layout and the size estimator. A fresh nonce on every call, so equal plaintexts give different ciphertexts. A flipped tag bit is rejected. A truncated payload is rejected. Share-link keys are mutually exclusive. The PIN hash is salted, deterministic and does not contain the PIN.",
                    ],
                    [
                      "Tag payload (6)",
                      "All fields survive projection and parsing. A partial selection writes only the chosen categories. The demo profile fits the NTAG215 budget. The size estimate equals the NDEF library's record length on both sides of the short-record boundary. A payload whose binary fits but whose encoded record does not is rejected. Malformed JSON gives an empty profile, not a crash.",
                    ],
                    [
                      "Conflict checker (7)",
                      "A direct allergy match is flagged as danger. Drug-class cross-reactivity, for example amoxicillin with a penicillin allergy, is flagged as danger. A repeat dose within 4 h warns, one older than 4 h does not. An interaction with a current medication warns. An unrelated drug and an empty input pass.",
                    ],
                  ]}
                />
                <Note label="Device testing: pending" tone="warn">
                  The paper still has TODOs here. The end-to-end write, scan and display path
                  has no recorded devices, tag types, cycle counts, success rate or tap-to-display
                  time yet. We show no numbers for it until those runs are done.
                </Note>
              </Sec>

              {/* 6 */}
              <Sec {...sec("hardware")}>
                <P>
                  The LDAM project adds a bench reader to the same card. An RC522 NFC/RFID
                  reader on an Arduino Uno reads the card. A 74138 3-to-8 decoder lights one
                  output for the patient&apos;s blood group. A 74153 4:1 multiplexer is wired
                  and self-tested at boot. A buzzer gives audible feedback. The Uno prints one
                  serial line per event, and this website reads those lines in the browser with
                  Web Serial.
                </P>
                <Table
                  caption="Table IV. Pin map. The RC522 runs on 3.3 V only."
                  head={["Part", "Arduino Uno pins"]}
                  rows={[
                    ["RC522 reader", "SDA D10, SCK D13, MOSI D11, MISO D12, RST D9, 3.3 V"],
                    ["74138 decoder", "A = D2, B = D3, C = D4"],
                    ["74153 mux", "S0 = D7, S1 = D8, output 1Y = D5, data inputs tied 0, 1, 1, 0"],
                    ["Buzzer", "D6"],
                  ]}
                />
                <P>
                  The 74138 gets a blood-group code, code = 4*A + 2*B + Rh, so exactly one
                  output goes active. With the mux inputs tied 0, 1, 1, 0, its output 1Y equals
                  S0 XOR S1, which the boot self-test checks.
                </P>
                <Table
                  caption="Table V. Blood-group codes on the 74138."
                  head={["Group", "O-", "O+", "B-", "B+", "A-", "A+", "AB-", "AB+"]}
                  minWidth="30rem"
                  rows={[["Code", "0", "1", "2", "3", "4", "5", "6", "7"]]}
                />
                <Formula>{`READY mux=ok nfc=ok
TAP uid=DEADBEEF known=1 blood=O- code=0
TAP uid=... known=0`}</Formula>
                <P>
                  Serial runs at 115200 baud. One line at boot, then one line per tap.
                </P>
                <figure className="max-w-3xl">
                  <div className="overflow-hidden rounded-[10px] border border-bone/15 bg-bone">
                    <Image
                      src="/docs/wiring.png"
                      alt="Wiring diagram: RC522 reader, Arduino Uno, 74138 decoder, 74153 multiplexer and buzzer."
                      width={2000}
                      height={2010}
                      sizes="(min-width: 1024px) 760px, 100vw"
                      className="h-auto w-full"
                    />
                  </div>
                  <figcaption className="label mt-3 text-bone/50">
                    Figure 2. Wiring for the RC522, Uno, 74138, 74153 and buzzer.
                  </figcaption>
                </figure>
                <Note label="Hardware results" tone="warn">
                  No hardware benchmark numbers have been recorded yet. This page makes no claim
                  about read range, read time or error rate for the reader.
                </Note>
              </Sec>

              {/* 7 */}
              <Sec {...sec("future")}>
                <P>
                  Replacing the shared responder key is the main open problem. Three options are
                  under consideration.
                </P>
                <ul className="max-w-2xl list-disc space-y-3 pl-5 font-serif text-[clamp(1.05rem,1.3vw,1.2rem)] leading-relaxed text-bone/75">
                  <li>
                    Per-card keys printed as a QR code on the card, so the physical card is the
                    credential.
                  </li>
                  <li>
                    Keys issued to verified responders through a hospital or EMS identity
                    service and cached for offline use.
                  </li>
                  <li>
                    A split design: a small unencrypted critical subset, for example blood type
                    and life-threatening allergies, readable by anyone, while the full record
                    needs an authorised key.
                  </li>
                </ul>
              </Sec>

              {/* 8 */}
              <Sec {...sec("references")}>
                <ReferenceList />
              </Sec>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
