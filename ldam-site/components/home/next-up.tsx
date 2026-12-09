import Link from "next/link";

const LINKS = [
  { href: "/hardware", label: "Hardware", note: "Connect the Uno and watch taps live." },
  { href: "/app", label: "App", note: "The demo web app for patients and responders." },
  { href: "/research", label: "Research", note: "The paper, its method and its numbers." },
  { href: "/people", label: "People", note: "The authors and their guide." },
];

export function NextUp() {
  return (
    <section id="next" className="scroll-mt-16 pb-24 text-bone md:pb-32">
      <div className="shell">
        <p data-reveal className="label text-bone/60">Where to next</p>
        <ul className="mt-6 border-t border-bone/15">
          {LINKS.map((l, i) => (
            <li key={l.href} data-reveal style={{ "--d": i } as React.CSSProperties} className="border-b border-bone/15">
              <Link href={l.href} className="arrow-link group flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-6 md:py-8">
                <span className="display text-[clamp(2.6rem,7vw,6rem)] transition-colors group-hover:text-lemon">{l.label}</span>
                <span className="flex items-center gap-4 font-mono text-[13px] text-bone/60">
                  {l.note}
                  <span aria-hidden className="arr text-lg text-bone">→</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
