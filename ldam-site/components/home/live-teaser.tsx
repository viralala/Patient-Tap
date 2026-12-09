import { Button } from "@/components/ui/button";

const LOG: [string, string, boolean?][] = [
  ["00:00.0", "READY mux=ok nfc=ok"],
  ["00:07.4", "TAP uid=DEADBEEF known=1 blood=O- code=0", true],
  ["00:12.9", "TAP uid=... known=0"],
];

export function LiveTeaser() {
  return (
    <section id="live" className="scroll-mt-16 pb-24 text-bone md:pb-36">
      <div className="shell grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div>
          <p data-reveal className="label text-bone/60">Live from the board</p>
          <h2 data-reveal className="display mt-4 text-[clamp(3rem,7vw,6rem)]">
            Plug in.
            <br />
            Tap. Watch.
          </h2>
          <p data-reveal className="mt-6 max-w-md font-serif text-xl leading-snug text-bone/65">
            Connect your Uno in Chrome or Edge on a desktop. Each tap shows up as a line, as it
            happens. The log below is a sample, not a live feed.
          </p>
          <div data-reveal className="mt-8">
            <Button href="/hardware">Connect the board</Button>
          </div>
        </div>

        <figure data-reveal className="overflow-hidden rounded-[18px] bg-void-soft ring-1 ring-bone/10">
          <figcaption className="label flex items-center justify-between border-b border-bone/10 px-5 py-3 text-bone/60">
            <span className="flex items-center gap-2">
              <span aria-hidden className="h-2 w-2 rounded-sm bg-bone/30" />
              Sample log
            </span>
            <span>115200 baud</span>
          </figcaption>
          <ul className="space-y-2 p-5 font-mono text-[13px] leading-relaxed md:p-6 md:text-sm">
            {LOG.map(([t, line, hit]) => (
              <li key={t} className="grid grid-cols-[4.5rem_1fr] gap-3">
                <span className="text-bone/40">{t}</span>
                <span className={hit ? "break-all text-lemon" : "break-all text-bone/80"}>{line}</span>
              </li>
            ))}
            <li className="grid grid-cols-[4.5rem_1fr] gap-3 text-bone/40">
              <span>--:--.-</span>
              <span>waiting for a tap_</span>
            </li>
          </ul>
        </figure>
      </div>
    </section>
  );
}
