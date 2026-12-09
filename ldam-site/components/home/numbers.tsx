import { site } from "@/lib/site";
const NUMBERS: [string, string][] = [
  ["20 / 20", "unit tests passing"],
  ["AES-256-GCM", "seals the record"],
  ["28 B", "added by encryption"],
  ["257 B", "demo profile JSON"],
  ["380 B", "the same, in Base64"],
  ["411 B", "full NDEF record"],
  ["492 B", "NTAG215 capacity"],
  ["8", "decoder outputs"],
  ["115200", "serial baud"],
  ["13.56 MHz", "RC522 carrier"],
  [String(site.team.length), "authors"],
  ["Pending", "device testing, see the paper"],
];

export function Numbers() {
  return (
    <section id="numbers" className="scroll-mt-16 pb-24 text-bone md:pb-36">
      <div className="shell">
        <p data-reveal className="label text-bone/60">The numbers</p>
        <h2 data-reveal className="display mt-4 text-[clamp(3rem,8vw,7rem)]">
          Small card,
          <br />
          careful numbers
        </h2>
        <dl className="mt-12 grid grid-cols-2 border-l border-t border-bone/15 lg:grid-cols-4">
          {NUMBERS.map(([n, l], i) => (
            <div
              key={l}
              data-reveal
              style={{ "--d": i % 4 } as React.CSSProperties}
              className="border-b border-r border-bone/15 p-5 md:p-7"
            >
              <dd className="display text-[clamp(1.9rem,3.6vw,3.2rem)] leading-none break-words">{n}</dd>
              <dt className="label mt-4 text-bone/60">{l}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-5 font-mono text-xs text-bone/50">
          Sizes are for the built-in demo profile. Figures come from the paper.
        </p>
      </div>
    </section>
  );
}
