import type { Metadata } from "next";
import Image from "next/image";
import { SiteNav } from "@/components/redesign/site-nav";
import { SiteFooter } from "@/components/redesign/footer";
import { PageHeader } from "@/components/site/page-header";
import { HardwareConsole } from "@/components/hardware/hardware-console";
import { AccessGate } from "@/components/hardware/access-gate";

export const metadata: Metadata = {
  title: "Live from the board",
  description:
    "Connect an Arduino Uno running the Patient-Tap reader to this page over Web Serial. Watch RC522 taps, the 74138 decoder and the self-tests live.",
};

const STEPS = [
  "Open firmware/patient_tap_reader/patient_tap_reader.ino in the Arduino IDE and install the MFRC522 library.",
  "Wire the board as in the diagram below. The RC522 runs on 3.3V only.",
  "Upload the sketch to the Uno, then close the Serial Monitor.",
  "Plug the Uno into this computer by USB and press Connect.",
  "Pick the Arduino port in the browser list. Use Chrome or Edge on a desktop. Tap an NTAG215 card that holds a Patient-Tap record, or write one with the panel on this page.",
];

const ALARMS: { pattern: string; name: string; when: string }[] = [
  { pattern: "3 short", name: "Incorrect card", when: "Not an NTAG215, not NDEF formatted, or not a Patient-Tap card." },
  { pattern: "1 long, 2 short", name: "Corrupted card", when: "The data on the card is damaged." },
  { pattern: "2 long", name: "Restricted card", when: "The card is read- or write-protected." },
  { pattern: "short, long, short", name: "Memory problem", when: "The record does not fit, or the write or read-back check failed." },
  { pattern: "2 medium", name: "Card not empty", when: "The write is refused and nothing changes. Erase the card first." },
];

export default function HardwarePage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="w-full max-w-full overflow-x-clip bg-canvas text-bone">
        <div className="shell pb-24 pt-32 md:pt-40">
          <AccessGate>
          <PageHeader label="Hardware / Web Serial" title={<>Live from the board</>}>
            <p>
              The Uno prints one line for each tap. This page reads those lines in your browser, opens the patient record like the app does, prepares the emergency-contact alerts, lights the decoder
              and lets you send commands back. Nothing is uploaded.
            </p>
          </PageHeader>

          <div className="mt-14">
            <HardwareConsole />
          </div>

          <section className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.2fr]" aria-labelledby="how-to-connect">
            <div>
              <p className="label text-bone/50">How to connect</p>
              <h2 id="how-to-connect" className="display mt-4 text-[clamp(2rem,5vw,3.5rem)]">
                Five steps
              </h2>
              <ol className="mt-6 grid gap-4">
                {STEPS.map((s, i) => (
                  <li key={s} className="grid grid-cols-[2.5rem_1fr] gap-3 font-serif text-lg leading-snug text-bone/75">
                    <span className="label tnum pt-1 text-bone/50">{String(i + 1).padStart(2, "0")}</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
              <p className="label mt-8 text-bone/50">Commands</p>
              <p className="mt-2 font-mono text-sm leading-7 text-bone/70">
                PING, BEEP, BEEP2, CODE 0 to 7, STATUS, and WRITE with D chunks to write a card and ERASE to clear a card. A card that is not blank is never overwritten: erase it first. One per line, 115200 baud. After each tap on an NTAG215 the board streams the card payload as PAYLOAD and DATA lines.
              </p>
            </div>
            <div className="lg:col-span-2" aria-labelledby="card-alarms">
              <p className="label text-bone/50">Card problems</p>
              <h2 id="card-alarms" className="display mt-4 text-[clamp(2rem,5vw,3.5rem)]">
                What the buzzer says
              </h2>
              <p className="mt-4 max-w-2xl font-serif text-lg leading-snug text-bone/75">
                The board checks every card before it reads or writes it. A problem sounds one of these patterns on
                the buzzer, and this page plays the same pattern through your speakers.
              </p>
              <ul className="mt-6 grid gap-3 md:grid-cols-2">
                {ALARMS.map((a) => (
                  <li key={a.name} className="rounded-[14px] border border-bone/15 p-4">
                    <p className="font-serif text-xl text-bone">{a.name}</p>
                    <p className="label mt-1 text-lemon">{a.pattern}</p>
                    <p className="mt-2 font-serif text-bone/70">{a.when}</p>
                  </li>
                ))}
              </ul>
            </div>
            <figure>
              <div className="overflow-hidden rounded-[18px] border border-bone/15 bg-bone">
                <Image
                  src="/docs/wiring.png"
                  alt="Wiring diagram: RC522 on SPI, 74138 decoder on D2 to D4, 74153 mux on D5, D7 and D8, buzzer on D6"
                  width={2000}
                  height={2010}
                  className="h-auto w-full"
                />
              </div>
              <figcaption className="label mt-3 text-bone/50">
                Wiring: RC522 SDA D10, SCK D13, MOSI D11, MISO D12, RST D9. 74138 A, B, C on D2, D3, D4. 74153 S0 D7,
                S1 D8, 1Y D5. Buzzer D6.
              </figcaption>
            </figure>
          </section>
          </AccessGate>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
