import { cn } from "@/lib/utils";

const CHAIN: { n: string; title: string; body: string; tone: string }[] = [
  { n: "01", title: "NFC card", body: "NTAG215 holds the sealed record. No battery.", tone: "bg-bone text-canvas" },
  { n: "02", title: "RC522", body: "13.56 MHz reader. SPI on D10 to D13, reset on D9, 3.3 V only.", tone: "bg-cobalt text-bone" },
  { n: "03", title: "Arduino Uno", body: "Reads the card, looks up the blood group, prints one serial line per tap.", tone: "bg-pine text-bone" },
  { n: "04", title: "Logic chips + buzzer", body: "74138 lights one output for the blood group. 74153 is self-tested at boot. Buzzer on D6.", tone: "bg-plum text-bone" },
  { n: "05", title: "This website", body: "Reads the serial line in the browser over Web Serial at 115200 baud.", tone: "bg-scarlet text-bone" },
];

const BLOOD: [string, string][] = [
  ["O-", "0"], ["O+", "1"], ["B-", "2"], ["B+", "3"],
  ["A-", "4"], ["A+", "5"], ["AB-", "6"], ["AB+", "7"],
];

const SYLLABUS: { unit: string; part: string; note: string }[] = [
  { unit: "Unit 2", part: "Decoder and mux", note: "The 74138 turns D2, D3, D4 into one lit output. The 74153 has its data inputs tied 0,1,1,0, so its output is S0 XOR S1." },
  { unit: "Unit 3", part: "Sequential logic", note: "The sketch loops: wait for a card, read it, report it. We wired no flip-flop chips." },
  { unit: "Unit 4", part: "Microprocessor", note: "An Arduino Uno stands in as the microcontroller. We did not use an 8086." },
  { unit: "Unit 6", part: "Low-level thinking", note: "The blood-group code is plain bit packing: 4*A + 2*B + Rh. The sketch is C++, not assembly." },
];

export function Board() {
  return (
    <section id="board" className="scroll-mt-16 pb-24 text-bone md:pb-36">
      <div className="shell">
        <p data-reveal className="label text-bone/60">How the board works</p>
        <h2 data-reveal className="display mt-4 text-[clamp(3rem,8vw,7rem)]">
          From card
          <br />
          to browser
        </h2>

        <ol className="mt-12 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
          {CHAIN.map((s, i) => (
            <li
              key={s.n}
              data-reveal
              style={{ "--d": i } as React.CSSProperties}
              className={cn("lift relative flex min-h-[15rem] flex-col rounded-[18px] p-6", s.tone)}
            >
              <p className="label flex justify-between opacity-70">
                <span>{s.n}</span>
                {i < CHAIN.length - 1 && <span aria-hidden>→</span>}
              </p>
              <h3 className="mt-8 font-serif text-[1.9rem] leading-none">{s.title}</h3>
              <p className="mt-4 font-mono text-[12.5px] leading-relaxed opacity-80">{s.body}</p>
            </li>
          ))}
        </ol>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr] lg:gap-5">
          <div data-reveal className="rounded-[18px] border border-bone/15 p-6 md:p-8">
            <p className="label text-bone/60">Blood-group code on the 74138</p>
            <p className="mt-3 font-mono text-xs text-bone/60">code = 4*A + 2*B + Rh (A=D2, B=D3, C=D4)</p>
            <dl className="mt-6 grid grid-cols-4 gap-2 font-mono text-sm">
              {BLOOD.map(([g, c]) => (
                <div key={g} className="rounded-[10px] border border-bone/15 px-2 py-3 text-center">
                  <dt className="text-bone">{g}</dt>
                  <dd className="mt-1 text-lemon">{c}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 font-serif text-[17px] leading-snug text-bone/65">
              Eight outputs, one for each group. Exactly one LED is on after a known card.
            </p>
          </div>

          <div data-reveal style={{ "--d": 1 } as React.CSSProperties} className="rounded-[18px] border border-bone/15 p-6 md:p-8">
            <p className="label text-bone/60">LDAM syllabus map</p>
            <ul className="mt-5 divide-y divide-bone/15">
              {SYLLABUS.map((s) => (
                <li key={s.unit} className="grid gap-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[5.5rem_1fr] sm:gap-5">
                  <p className="label text-lemon">{s.unit}</p>
                  <div>
                    <p className="font-serif text-xl leading-tight">{s.part}</p>
                    <p className="mt-1 font-mono text-[12.5px] leading-relaxed text-bone/65">{s.note}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
