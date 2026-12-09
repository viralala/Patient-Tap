export const SECTIONS = [
  { id: "related", title: "Related work" },
  { id: "card", title: "What the card holds" },
  { id: "payload", title: "How a payload is built" },
  { id: "capacity", title: "Capacity" },
  { id: "keys", title: "Key management" },
  { id: "threats", title: "Threats and privacy" },
  { id: "evaluation", title: "Evaluation" },
  { id: "hardware", title: "The LDAM hardware" },
  { id: "limits", title: "Limitations" },
  { id: "future", title: "Future scope" },
  { id: "references", title: "References" },
] as const;

/** Sticky in-page index, shown on wide screens only. Plain anchors, no JS. */
export function IndexNav() {
  return (
    <nav aria-label="On this page" className="sticky top-28 hidden self-start lg:block">
      <p className="label text-bone/50">On this page</p>
      <ol className="mt-4 space-y-2.5 border-l border-bone/15 pl-4">
        {SECTIONS.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="line-link label text-bone/70 hover:text-bone">
              {String(i + 1).padStart(2, "0")} {s.title}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
