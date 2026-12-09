/** Payload pipeline: profile -> JSON -> AES-256-GCM -> B -> Base64 -> NDEF record. */
const STEPS = [
  { t: "Profile", s: "fields the user ticked" },
  { t: "Compact JSON", s: "P, keys v id n bt a m..." },
  { t: "AES-256-GCM", s: "key K, fresh 96-bit nonce" },
  { t: "B", s: "nonce 12 | cipher | tag 16" },
  { t: "Base64", s: "4 bytes per 3 bytes of B" },
  { t: "NDEF record", s: "application/x-patient-tap" },
];

const W = 150;
const GAP = 34;
const H = 96;

export function Pipeline() {
  const total = STEPS.length * W + (STEPS.length - 1) * GAP;
  return (
    <figure className="max-w-5xl">
      <div className="overflow-x-auto rounded-[10px] border border-bone/15 p-4">
        <svg
          viewBox={`0 0 ${total} ${H}`}
          role="img"
          aria-label="Pipeline: profile, compact JSON, AES-256-GCM, binary B, Base64, one NDEF media record."
          className="min-w-[860px] text-bone"
          style={{ width: "100%", height: "auto" }}
        >
          {STEPS.map((st, i) => {
            const x = i * (W + GAP);
            const last = i === STEPS.length - 1;
            return (
              <g key={st.t}>
                <rect
                  x={x + 0.5}
                  y={0.5}
                  width={W - 1}
                  height={H - 1}
                  rx={10}
                  fill={i === 2 ? "#FFE927" : "none"}
                  stroke="currentColor"
                  strokeOpacity={i === 2 ? 1 : 0.35}
                />
                <text
                  x={x + W / 2}
                  y={26}
                  textAnchor="middle"
                  fontSize={9}
                  letterSpacing={1}
                  fill={i === 2 ? "#191919" : "currentColor"}
                  fillOpacity={i === 2 ? 0.7 : 0.5}
                  style={{ fontFamily: "var(--font-plex-mono), monospace" }}
                >
                  {`0${i + 1}`}
                </text>
                <text
                  x={x + W / 2}
                  y={52}
                  textAnchor="middle"
                  fontSize={20}
                  fill={i === 2 ? "#191919" : "currentColor"}
                  style={{ fontFamily: "var(--font-anton), Impact, sans-serif", textTransform: "uppercase" }}
                >
                  {st.t.toUpperCase()}
                </text>
                <text
                  x={x + W / 2}
                  y={74}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={i === 2 ? "#191919" : "currentColor"}
                  fillOpacity={i === 2 ? 0.8 : 0.65}
                  style={{ fontFamily: "var(--font-plex-mono), monospace" }}
                >
                  {st.s}
                </text>
                {!last && (
                  <path
                    d={`M${x + W + 6} ${H / 2} H${x + W + GAP - 8} m-5 -5 l5 5 l-5 5`}
                    fill="none"
                    stroke="currentColor"
                    strokeOpacity={0.6}
                    strokeWidth={1.4}
                  />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="label mt-3 text-bone/50">
        Figure 1. From profile to tag. Encryption adds a constant 28 bytes.
      </figcaption>
    </figure>
  );
}

/** Byte layout of B, drawn to scale of the three fields (12 : lots : 16). */
export function WireLayout() {
  return (
    <figure className="max-w-2xl">
      <div className="flex h-14 overflow-hidden rounded-[10px] border border-bone/25 font-mono text-[12px]">
        <div className="flex w-[18%] items-center justify-center border-r border-bone/25 bg-cobalt text-bone">
          nonce 12
        </div>
        <div className="flex flex-1 items-center justify-center border-r border-bone/25 text-bone/80">
          ciphertext, |P| bytes
        </div>
        <div className="flex w-[22%] items-center justify-center bg-pine text-bone">tag 16</div>
      </div>
      <figcaption className="label mt-3 text-bone/50">
        B = nonce(12) || ciphertext(|P|) || tag(16), so |B| = |P| + 28. Not to scale.
      </figcaption>
    </figure>
  );
}
