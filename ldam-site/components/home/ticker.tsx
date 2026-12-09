const CLAIMS = [
  "One tap",
  "Works offline",
  "Encrypted card",
  "Backed by a paper",
  "Real hardware",
  "74138 decoder",
  "74153 mux",
  "Reads over Web Serial",
];

/** Slow-scrolling strip of short claims. The second copy is hidden from readers. */
export function Ticker() {
  return (
    <div className="overflow-hidden border-y border-bone/10 py-5" aria-label="Highlights">
      <div className="flex w-max animate-marquee">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
            {CLAIMS.map((c) => (
              <li key={c} className="flex items-center">
                <span className="display px-8 text-[clamp(1.8rem,3.4vw,3rem)]">{c}</span>
                <span aria-hidden className="h-2 w-2 rounded-sm bg-lemon" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
