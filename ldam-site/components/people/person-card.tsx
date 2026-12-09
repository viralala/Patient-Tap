const TINTS = ["bg-cobalt", "bg-pine", "bg-scarlet", "bg-plum", "bg-cobalt", "bg-pine"];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PersonCard({
  name,
  dept,
  institute,
  index,
  label = "Author",
}: {
  name: string;
  dept: string;
  institute: string;
  index: number;
  label?: string;
}) {
  return (
    <div data-reveal style={{ "--d": index % 3 } as React.CSSProperties}>
      <article
        className={`lift flex min-h-[22rem] flex-col rounded-[18px] p-7 text-bone md:p-8 ${TINTS[index % TINTS.length]}`}
      >
        <p className="label flex justify-between text-bone/75">
          <span>{String(index + 1).padStart(2, "0")}</span>
          <span>{label}</span>
        </p>
        <p aria-hidden className="display mt-10 text-[clamp(5rem,9vw,7.5rem)]">
          {initials(name)}
        </p>
        <h2 className="mt-auto pt-10 font-serif text-[clamp(1.8rem,2.6vw,2.3rem)] leading-none">
          {name}
        </h2>
        <p className="mt-4 font-mono text-[13px] leading-relaxed text-bone/85">
          {dept}
          <br />
          {institute}
        </p>
      </article>
    </div>
  );
}
