import { Button } from "@/components/ui/button";
import { Parallax } from "@/components/ui/parallax";
import { NfcCardStack } from "./nfc-card";

const SAMPLE_LINES: [string, string][] = [
  ["boot", "READY mux=ok nfc=ok"],
  ["tap", "TAP uid=DEADBEEF known=1 blood=O- code=0"],
  ["tap", "TAP uid=... known=0"],
];

const SPECS: [string, string][] = [
  ["Reader", "RC522, 13.56 MHz"],
  ["Card", "NTAG215, AES-256-GCM"],
  ["Brain", "Arduino Uno"],
  ["Link", "Web Serial, 115200 baud"],
];

export function Hero() {
  return (
    <section className="relative pt-16 text-bone">
      <div className="shell grid items-center gap-14 pb-16 pt-14 md:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:pb-24">
        <div>
          <p data-reveal className="label text-bone/60">
            LDAM course project / VIT Pune / AY 2026-27
          </p>
          <h1 data-reveal style={{ "--d": 1 } as React.CSSProperties} className="display mt-5 text-[clamp(3.4rem,8vw,8.25rem)]">
            Tap the card.
            <br />
            See it
            <br />
            live.
          </h1>
          <p
            data-reveal
            style={{ "--d": 2 } as React.CSSProperties}
            className="mt-8 max-w-xl font-serif text-[clamp(1.15rem,1.6vw,1.45rem)] leading-snug text-bone/65"
          >
            An RC522 reader on an Arduino Uno opens an encrypted medical ID card. The board lights
            the blood group on a logic chip, and this page shows the tap as it happens.
          </p>
          <div
            data-reveal
            style={{ "--d": 3 } as React.CSSProperties}
            className="mt-9 flex flex-col gap-3 sm:flex-row"
          >
            <Button href="/hardware">See it work</Button>
            <Button href="/app" variant="line">
              Try the demo app
            </Button>
          </div>
        </div>

        <Parallax speed={-0.08} minWidth={1024} className="px-4 sm:px-10 lg:pl-0 lg:pr-8">
          <div data-reveal style={{ "--d": 2 } as React.CSSProperties}>
            <NfcCardStack />
          </div>
        </Parallax>
      </div>

      <div className="shell relative z-10 pb-24 md:pb-32">
        <figure data-reveal className="grid overflow-hidden rounded-[18px] bg-cobalt md:grid-cols-[1.5fr_1fr]">
          <div className="p-6 md:p-10">
            <figcaption className="label flex items-center justify-between text-bone/75">
              <span>What the Uno prints after a tap</span>
              <span>Sample lines</span>
            </figcaption>
            <ul className="mt-8 divide-y divide-bone/20 border-y border-bone/20 font-mono text-[13px] md:text-sm">
              {SAMPLE_LINES.map(([k, v], i) => (
                <li key={i} className="grid grid-cols-[4rem_1fr] gap-4 py-3 md:grid-cols-[5rem_1fr]">
                  <span className="uppercase tracking-wide text-bone/65">{k}</span>
                  <span className="break-all text-bone">{v}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col justify-between border-t border-bone/20 p-6 md:border-l md:border-t-0 md:p-10">
            <dl className="space-y-5">
              {SPECS.map(([k, v]) => (
                <div key={k}>
                  <dt className="label text-bone/65">{k}</dt>
                  <dd className="mt-1 font-serif text-2xl leading-tight">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </figure>
      </div>
    </section>
  );
}
