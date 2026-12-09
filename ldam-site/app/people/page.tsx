import type { Metadata } from "next";
import { SiteNav } from "@/components/redesign/site-nav";
import { SiteFooter } from "@/components/redesign/footer";
import { PageHeader } from "@/components/site/page-header";
import { PersonCard } from "@/components/people/person-card";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "People",
  description: `The authors and guide of ${site.name}, a ${site.course} project at ${site.institute}.`,
};

const ABOUT: [string, string][] = [
  ["Course", site.course],
  ["Institute", site.institute],
  ["Academic year", site.academicYear],
];

export default function PeoplePage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="w-full max-w-full overflow-x-clip bg-canvas pt-16 text-bone">
        <div className="shell pb-24 pt-14 md:pt-24">
          <PageHeader label="People" title="Who made it">
            Four students wrote the paper and built the project, with {site.guide.name} as
            their guide. The names below match the paper.
          </PageHeader>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {site.team.map((m, i) => (
              <PersonCard
                key={m.name}
                name={m.name}
                dept={m.dept}
                institute={site.institute}
                index={i}
              />
            ))}
          </div>

          <section className="mt-24 border-t border-bone/15 pt-12 md:mt-32">
            <h2 data-reveal className="display text-[clamp(2.4rem,6vw,5rem)]">
              Our guide
            </h2>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              <PersonCard
                name={site.guide.name}
                dept={site.guide.dept}
                institute={site.institute}
                index={site.team.length}
                label="Guide"
              />
            </div>
          </section>

          <section className="mt-24 border-t border-bone/15 pt-12 md:mt-32">
            <h2 data-reveal className="display text-[clamp(2.4rem,6vw,5rem)]">
              About this project
            </h2>
            <dl className="mt-10 max-w-3xl divide-y divide-bone/15 border-y border-bone/15">
              {ABOUT.map(([k, v]) => (
                <div key={k} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                  <dt className="label text-bone/50">{k}</dt>
                  <dd className="font-serif text-[1.15rem] text-bone/85">{v}</dd>
                </div>
              ))}
              <div className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                <dt className="label text-bone/50">Source code</dt>
                <dd className="font-serif text-[1.15rem]">
                  <a
                    href={site.links.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="arrow-link inline-flex items-center gap-2 text-bone"
                  >
                    <span className="line-link">GitHub / Patient-Tap</span>
                    <span aria-hidden className="arr arr-out">
                      ↗
                    </span>
                  </a>
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
