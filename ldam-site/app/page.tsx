import { SiteNav } from "@/components/redesign/site-nav";
import { SiteFooter } from "@/components/redesign/footer";
import { Hero } from "@/components/home/hero";
import { Ticker } from "@/components/home/ticker";
import { Why } from "@/components/home/why";
import { Board } from "@/components/home/board";
import { LiveTeaser } from "@/components/home/live-teaser";
import { Numbers } from "@/components/home/numbers";
import { PaperBlock } from "@/components/home/paper";
import { BuiltWith } from "@/components/home/built-with";
import { NextUp } from "@/components/home/next-up";

export default function Home() {
  return (
    <>
      <SiteNav />
      <main id="main" className="w-full max-w-full overflow-x-clip bg-canvas text-bone">
        <Hero />
        <Ticker />
        <Why />
        <Board />
        <LiveTeaser />
        <Numbers />
        <PaperBlock />
        <BuiltWith />
        <NextUp />
      </main>
      <SiteFooter />
    </>
  );
}
