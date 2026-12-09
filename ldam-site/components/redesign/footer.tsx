import Link from "next/link";
import { Parallax } from "@/components/ui/parallax";
import { site } from "@/lib/site";

const EXPLORE = [
  { label: "Hardware", href: "/hardware" },
  { label: "App", href: "/app" },
  { label: "Research", href: "/research" },
  { label: "People", href: "/people" },
];

const linkCls = "line-link text-[15px] text-bone/65 hover:text-bone";

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-bone/10 bg-canvas pt-16 text-bone">
      <div className="shell">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_0.7fr_1fr_1fr]">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="max-w-xs font-serif text-lg leading-snug text-bone/80">{site.tagline}</p>
            <p className="mt-5 font-mono text-xs leading-relaxed text-bone/55">
              {site.course}
              <br />
              {site.institute}
              <br />
              {site.academicYear}
            </p>
          </div>

          <nav aria-label="Explore">
            <p className="label text-bone/45">Explore</p>
            <ul className="mt-4 space-y-2.5">
              {EXPLORE.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkCls}>
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <a href={site.links.github} target="_blank" rel="noopener noreferrer" className={linkCls}>
                  GitHub <span aria-hidden>↗</span>
                </a>
              </li>
            </ul>
          </nav>

          <div className="sm:col-span-2">
            <p className="label text-bone/45">Authors</p>
            <ul className="mt-4 grid gap-x-8 gap-y-2.5 sm:grid-cols-2">
              {site.team.map((m) => (
                <li key={m.name} className="text-[15px] text-bone/80">
                  {m.name}
                </li>
              ))}
            </ul>
            <p className="label mt-6 text-bone/45">Guide</p>
            <p className="mt-2 text-[15px] text-bone/80">{site.guide.name}</p>
          </div>
        </div>

        <div className="mt-14 border-t border-bone/10 pt-8">
          <p className="border-l-4 border-scarlet pl-4 font-serif text-[17px] leading-snug text-bone/80">
            A student course project. Not a medical device.
          </p>
        </div>
      </div>

      <Parallax speed={-0.06} className="mt-12 select-none overflow-hidden">
        <p aria-hidden className="display whitespace-nowrap text-center text-[17.4vw] leading-[0.8] text-bone">
          Patient-Tap
        </p>
      </Parallax>

      <div className="shell flex flex-col gap-2 py-6 font-mono text-xs text-bone/45 md:flex-row md:justify-between">
        <p>
          © {new Date().getFullYear()} {site.name}
        </p>
        <p>{site.institute}</p>
      </div>
    </footer>
  );
}
