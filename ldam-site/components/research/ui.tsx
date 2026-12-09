import type { ReactNode } from "react";

/** One numbered section of the paper page. */
export function Sec({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-bone/15 py-14 md:py-20">
      <p className="label text-bone/50">Section {n}</p>
      <h2 className="display mt-4 text-[clamp(2.2rem,5vw,4rem)]">{title}</h2>
      <div className="mt-8 space-y-6">{children}</div>
    </section>
  );
}

/** Serif body copy. */
export function P({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-2xl font-serif text-[clamp(1.05rem,1.3vw,1.2rem)] leading-relaxed text-bone/75">
      {children}
    </p>
  );
}

/** Inline mono code. */
export function C({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-[4px] bg-bone/10 px-1.5 py-0.5 font-mono text-[0.85em] text-bone">
      {children}
    </code>
  );
}

/** Table in the site's mono/line style. Scrolls sideways on narrow screens. */
export function Table({
  caption,
  head,
  rows,
  minWidth = "34rem",
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  minWidth?: string;
}) {
  return (
    <figure className="max-w-4xl">
      <div className="overflow-x-auto rounded-[10px] border border-bone/15">
        <table className="w-full border-collapse text-left font-mono text-[13px]" style={{ minWidth }}>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-bone/15 bg-bone/[0.04]">
              {head.map((h) => (
                <th key={h} scope="col" className="label px-4 py-3 font-medium text-bone/60">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-bone/10 last:border-0">
                {r.map((cell, j) => (
                  <td
                    key={j}
                    className={`px-4 py-3 align-top leading-relaxed ${j === 0 ? "text-bone" : "text-bone/75"}`}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <figcaption className="label mt-3 text-bone/50">{caption}</figcaption>
    </figure>
  );
}

/** Boxed note. tone "warn" uses the lemon accent. */
export function Note({
  label,
  tone = "plain",
  children,
}: {
  label: string;
  tone?: "plain" | "warn";
  children: ReactNode;
}) {
  return (
    <aside
      className={`max-w-2xl rounded-[10px] border p-5 ${
        tone === "warn" ? "border-lemon/60" : "border-bone/20"
      }`}
    >
      <p className={`label ${tone === "warn" ? "text-lemon" : "text-bone/60"}`}>{label}</p>
      <div className="mt-2 font-serif text-[1.05rem] leading-relaxed text-bone/80">{children}</div>
    </aside>
  );
}

/** Formula in a mono block. */
export function Formula({ children }: { children: ReactNode }) {
  return (
    <pre className="max-w-2xl overflow-x-auto rounded-[10px] border border-bone/15 bg-bone/[0.04] px-5 py-4 font-mono text-[14px] leading-relaxed text-bone">
      {children}
    </pre>
  );
}
