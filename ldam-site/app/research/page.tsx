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
              <Sec {...sec("related")}>
                <P>
                  Lock-screen Medical ID is the most widely used form of emergency information
                  [1]. Its data stays on the patient&apos;s phone, which is both its strength and
                  its limit. NFC tags have mostly been studied inside hospitals. Jung et al. ran
                  an emergency-department simulation with 25 physicians: fetching lab results at
                  the bedside took a mean 25.2 s on the NFC mobile system against 61.5 s on a PC,
                  and the system scored 71.9 on the System Usability Scale [2]. Roushdy et al.
                  describe a small NFC chip in a dental prosthesis that a phone can read in
                  emergencies [3]. Hildebrand et al. list health cards, RFID and NFC tags among
                  the technologies that need shared security standards [4]. In the sources the
                  authors found, none evaluates an encrypted on-tag profile read by an arbitrary
                  responder without a network.
                </P>
                <P>
                  Short range is not a security property. An early NFC analysis reports that the
                  standard&apos;s protections leave several attacks open, including eavesdropping
                  from beyond the nominal range [5]. Researchers also read the static identifier
                  of an NFC ring and cloned it onto an emulator [6]. A tag has to protect its own
                  contents. AES-GCM was analysed in [7], is specified in NIST SP 800-38D [8] and
                  fits the interface of RFC 5116 [9]. Its integrity depends on a fresh nonce for
                  every encryption under one key: nonce reuse breaks authentication [10], and
                  practical forgeries against deployments that repeated nonces were shown in [11].
                </P>
                <Table
                  caption="Table I. Emergency-information carriers (authors' assessment, not measurements)."
                  head={["Carrier", "Works offline", "Needs patient's phone", "Tamper detection"]}
                  minWidth="38rem"
                  rows={[
                    ["Lock-screen Medical ID [1]", "Yes", "Yes", "Device protection only"],
                    ["NFC card pointing to a cloud record", "No", "No", "On the server"],
                    ["NFC tag, plaintext NDEF", "Yes", "No", "None unless the tag is locked"],
                    ["Patient-Tap (encrypted tag)", "Yes", "No", "GCM tag; forgeable with the shared key"],
                  ]}
                />
              </Sec>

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
                  caption="Table II. Fields in the compact tag projection."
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
                  The UTF-8 JSON string P is encrypted with AES-256-GCM [8] under key K and a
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
                  one NDEF media record with MIME type <C>application/x-patient-tap</C> [12]. The payload is Base64 as in RFC 4648 [13].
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
                  The target tag is the NXP NTAG215 with 504 bytes of user memory [14]. Its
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
                  caption="Table III. Measured payload sizes for the demo profile."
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
                  Keystore [15], per-patient or per-card keys instead of one global key, and a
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
                  NIST&apos;s bound of 2^32 invocations per key [8], but a per-card key would
                  remove the shared exposure. Reusing a nonce under GCM leaks the authentication
                  subkey and allows forgeries [10], [11].
                </P>
                <P>
                  <strong className="text-bone">Local PIN.</strong> The app lock stores
                  SHA-256(salt : PIN) with a random 128-bit salt and never stores the PIN. The
                  salt defeats precomputed tables. But one fast hash over a 4 to 6 digit PIN can
                  still be brute-forced offline in well under a second. Production needs a
                  memory-hard function such as Argon2id [16], [17], [18] with attempt limits. NIST already requires authentication verifiers to cap failed attempts [19].
                </P>
              </Sec>

              <Sec {...sec("threats")}>
                <P>
                  Authenticated encryption detects modified bytes. It does not stop someone
                  copying an intact tag, as the ring example showed for a similar chip [6]. A tag
                  identifier is not proof of patient identity.
                </P>
                <Table
                  caption="Table IV. Threats, effect of AES-GCM and residual risk."
                  head={["Threat", "Effect of AES-GCM", "Residual risk in the prototype", "Planned fix"]}
                  minWidth="44rem"
                  rows={[
                    ["Bytes edited on a tag", "Detected as a tag mismatch", "Attacker with the app key can re-encrypt a forgery", "Per-card keys"],
                    ["Intact tag copied", "Not prevented", "The copy verifies as genuine", "Tag replacement and revocation"],
                    ["Read by a generic NFC app", "Only ciphertext is visible", "Length and MIME type are visible", "Accepted"],
                    ["Key extracted from the APK", "None", "Every tag readable and forgeable", "Keystore, per-card keys"],
                    ["PIN guessed offline", "Not applicable", "Falls in under a second", "Argon2id, attempt limits"],
                    ["Out-of-date profile", "Not applicable", "Old allergy list shown as current", "Show last-updated date"],
                  ]}
                />
                <P>
                  Cloud security, local access control, encryption, authentication,
                  authorisation and key management are separate layers. A weakness in one is not
                  covered by the others. The optional Supabase backend can apply Row Level
                  Security [20], but only when its policies are correct and tested.
                </P>
                <P>
                  <strong className="text-bone">Privacy and clinical safety.</strong> Only
                  information needed in an emergency should go on the tag. Under India&apos;s
                  Digital Personal Data Protection Act, 2023 [21], a profile on a tag is digital
                  personal data, so a real deployment would have to be assessed against its
                  notice and consent duties. The app should show the profile&apos;s last-updated
                  date, because medical data goes out of date. Patient-Tap is an
                  information-access aid. It does not diagnose, prescribe or replace professional
                  judgment.
                </P>
              </Sec>

              {/* 5 */}
              <Sec {...sec("evaluation")}>
                <P>
                  The security- and safety-critical logic is covered by 20 unit tests in the
                  project repository [24]. All 20 pass on Flutter 3.44.5 and Dart 3.12.2. The
                  tests run the production code directly. The crypto primitives come from the{" "}
                  <C>cryptography</C> Dart package.
                </P>
                <Table
                  caption="Table V. Unit-test results, 20 of 20 passing."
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
                  The paper has not yet measured the write, scan and display path on real
                  hardware, so it gives no success rate or latency. The planned protocol is in
                  Table VI. Results will replace it.
                </Note>
                <Table
                  caption="Table VI. Planned device-test protocol."
                  head={["Factor", "Planned setting"]}
                  rows={[
                    ["Phones", "At least three Android models; model and Android version recorded"],
                    ["Tags", "NTAG213, NTAG215 and NTAG216, in card and wristband form"],
                    ["Cycles", "20 write-and-read cycles per phone and tag pair, in airplane mode"],
                    ["Metrics", "Success rate; median and 95th-percentile time from tap to display"],
                    ["Tamper check", "Alter bytes on a written tag with a generic NFC app and confirm the responder screen rejects it"],
                  ]}
                />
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
                  caption="Table VIII. Pin map. The RC522 runs on 3.3 V only."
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
                  caption="Table IX. Blood-group codes on the 74138."
                  head={["Group", "O-", "O+", "B-", "B+", "A-", "A+", "AB-", "AB+"]}
                  minWidth="30rem"
                  rows={[["Code", "0", "1", "2", "3", "4", "5", "6", "7"]]}
                />
                <Formula>{`READY mux=ok nfc=ok
TAP uid=DEADBEEF known=1 blood=O- code=0
PAYLOAD len=380
DATA <up to 48 Base64 characters>
PAYLOAD end`}</Formula>
                <P>
                  Serial runs at 115200 baud. One line at boot, then a TAP line per tap. On an
                  NTAG215 the board then reads the NDEF record of type{" "}
                  <C>application/x-patient-tap</C> and streams its Base64 payload. The board does
                  not decrypt it. The browser decodes the Base64 and verifies the GCM tag with
                  Web Crypto, the same path as the app. Other cards, such as MIFARE Classic, send{" "}
                  <C>PAYLOAD err=type</C> and only the UID can be used. The page can also write a
                  card: <C>WRITE n</C>, <C>D chunk</C> lines, then <C>WRITE arm</C>.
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
                    Figure 5. Wiring for the RC522, Uno, 74138, 74153 and buzzer.
                  </figcaption>
                </figure>
                <Note label="Hardware results" tone="warn">
                  The reader logic was checked on a computer against a simulated NTAG215 memory, not
                  yet on a physical card. No hardware benchmark numbers have been recorded yet. This page makes no claim
                  about read range, read time or error rate for the reader.
                </Note>
              </Sec>

              <Sec {...sec("limits")}>
                <P>
                  One deliberate tap can expose selected emergency information without a remote
                  server. That may help when the patient cannot speak or the signal is poor.
                  Several limits remain. NFC hardware and tag-writing support differ across
                  devices. Tag capacity caps what can be stored: on an NTAG215 the usable JSON is
                  317 B. A tag may hold old information. Encryption needs a defensible
                  key-management and responder-authorisation model, because a no-sign-in workflow
                  is not secure merely since the data is encrypted. Usability, accessibility,
                  privacy and clinical-safety testing are all still required.
                </P>
                <P>
                  Drug-conflict checking needs a maintained drug knowledge source and is no
                  substitute for a pharmacist or clinician. A systematic review of 23 studies
                  found average override rates of alerts between 46.2% and 96.2% [25], so a
                  checker that warns too often will be ignored. OCR output should be reviewed by
                  the user, because a recognition error can change a medically important detail.
                </P>
              </Sec>

              {/* 7 */}
              <Sec {...sec("future")}>
                <P>
                  Replacing the shared responder key is the main open problem. Table VII
                  compares the options under consideration. Each gives up something against the
                  fully offline, anyone-can-read prototype.
                </P>
                <Table
                  caption="Table VII. Options for replacing the shared responder key."
                  head={["Option", "Offline", "Who can read", "Main cost"]}
                  minWidth="40rem"
                  rows={[
                    ["Per-card key printed as a QR code on the card", "Yes", "Anyone holding or photographing the card", "Camera step; card is the credential"],
                    ["Keys issued to verified responders by a hospital or EMS identity service", "After sync", "Verified responders only", "Provisioning and revocation service"],
                    ["Split design with an unencrypted critical subset", "Yes", "Anyone for the subset; key holders for the rest", "Blood type and severe allergies are public"],
                  ]}
                />
                <P>The three options in short:</P>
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
                <P>
                  Other work includes hospital and clinic partnerships, verified responder
                  identities, bulk provisioning of cards, encrypted cloud backup, audit logs,
                  wider device support and tag revocation. These are proposed extensions, not
                  finished functionality. A pilot would need ethical and institutional approval
                  and a privacy impact assessment first.
                </P>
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
