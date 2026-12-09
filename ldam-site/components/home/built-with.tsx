const TOOLS = [
  "Arduino Uno", "RC522", "NTAG215", "74153", "74138", "C++", "Web Serial",
  "Web NFC", "Next.js", "React", "TypeScript", "Tailwind", "AES-GCM", "Vercel",
];

export function BuiltWith() {
  return (
    <section id="tools" className="scroll-mt-16 pb-24 text-bone md:pb-36">
      <div className="shell">
        <p data-reveal className="label text-bone/60">What it is built with</p>
        <ul className="mt-6 flex flex-wrap gap-2.5">
          {TOOLS.map((t, i) => (
            <li
              key={t}
              data-reveal
              style={{ "--d": i % 5 } as React.CSSProperties}
              className="rounded-[10px] border border-bone/20 px-4 py-2.5 font-mono text-sm uppercase tracking-wide"
            >
              {t}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
