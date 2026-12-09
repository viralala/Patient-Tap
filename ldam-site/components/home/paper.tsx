import { Button } from "@/components/ui/button";
import { site } from "@/lib/site";

export function PaperBlock() {
  return (
    <section id="paper" className="scroll-mt-16 pb-24 text-bone md:pb-36">
      <div className="shell">
        <div data-reveal className="grid gap-8 rounded-[18px] bg-plum p-7 md:grid-cols-[1.4fr_1fr] md:p-12">
          <div>
            <p className="label text-bone/75">Research</p>
            <h2 className="display mt-4 text-[clamp(2.8rem,7vw,6rem)]">We wrote the paper too</h2>
            <p className="mt-6 max-w-xl font-serif text-xl leading-snug text-bone/85">
              How the record is sealed, how it fits on a 492 byte tag, and how the tests were
              run. It also says plainly what is still pending: testing on real phones and cards.
            </p>
            <div className="mt-8">
              <Button href="/research" variant="line">
                Read about the paper
              </Button>
            </div>
          </div>
          <div className="flex flex-col justify-end gap-2 border-t border-bone/25 pt-6 font-mono text-[13px] text-bone/85 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <p className="label text-bone/65">{site.course}</p>
            <p>{site.institute}</p>
            <p>{site.academicYear}</p>
            <p className="mt-3 text-bone/65">{site.team.length} authors</p>
          </div>
        </div>
      </div>
    </section>
  );
}
