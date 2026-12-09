export function Why() {
  return (
    <section id="why" className="scroll-mt-16 py-24 text-bone md:py-36">
      <div className="shell">
        <p data-reveal className="label text-bone/60">Why we made it</p>
        <h2 data-reveal className="display mt-4 text-[clamp(3rem,8vw,7rem)]">
          Nobody can read
          <br />
          your allergies
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:gap-5">
          <article data-reveal className="rounded-[18px] bg-scarlet p-7 text-bone md:p-10">
            <p className="label text-bone/75">The problem</p>
            <p className="mt-10 font-serif text-[clamp(1.5rem,2.4vw,2.1rem)] leading-tight">
              In an emergency the patient often cannot talk. Allergies, medicines and blood group
              stay in their head, and the people helping have no way to read them.
            </p>
          </article>
          <article
            data-reveal
            style={{ "--d": 1 } as React.CSSProperties}
            className="rounded-[18px] bg-pine p-7 text-bone md:p-10"
          >
            <p className="label text-bone/75">The idea</p>
            <p className="mt-10 font-serif text-[clamp(1.5rem,2.4vw,2.1rem)] leading-tight">
              A card that any NFC reader can open, with the record sealed inside using AES-256-GCM.
              Tap it and the data appears. Change one byte and it refuses to open.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
