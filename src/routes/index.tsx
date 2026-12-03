import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { GatedContent } from "@/components/age-gate";
import { MemberBar } from "@/components/member-bar";
import { SearchBar } from "@/components/search-bar";
import { Button } from "@/components/ui/button";
import { browse } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { formatMembers } from "@/lib/format";
import { trendingQuery } from "@/lib/trending";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: `${BRAND.name} — Find public Telegram communities` },
    { name: "description", content: BRAND.description },
    { property: "og:title", content: `${BRAND.name} — Find public Telegram communities` },
    { property: "og:description", content: BRAND.description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }), component: Index,
});

const PAGE_STEP = 10;

function Index() {
  const communities = useQuery({ queryKey: ["home-biggest-30"], queryFn: () => browse({ limit: 30, showAdult: false }), retry: false, staleTime: 300000 });
  const trending = useQuery(trendingQuery("WW", false));
  const trendingRows = trending.isError ? [] : trending.data ?? [];
  const rows = communities.isError ? [] : communities.data?.rows ?? [];
  const maximum = Math.max(0, ...rows.map(r => r.member_count ?? 0));
  const [visible, setVisible] = useState(PAGE_STEP);
  const shown = rows.slice(0, visible);
  return <div className="public-home mx-auto w-full max-w-[900px] px-4">
    <section className="text-center"><h1 className="home-heading font-bold">Find any public Telegram community.<br/><span className="text-muted-foreground">Biggest first.</span></h1>
      <div className="hero-search mx-auto mt-10 max-w-[720px]"><SearchBar /></div>
      <nav aria-label="Suggested searches" className="mt-5 flex flex-wrap justify-center gap-2">{["learn english", "football", "programming", "tech news"].map(q => <Link key={q} to="/search" search={{ q }} className="query-pill inline-flex min-h-11 items-center rounded-full border border-input px-4 text-sm text-muted-foreground hover:text-foreground">{q}</Link>)}</nav>
      <div className="mt-6"><Button asChild variant="outline" className="min-h-11"><Link to="/bots">Browse bots</Link></Button></div>
      {trendingRows.length > 0 ? <section className="mt-8" aria-labelledby="home-trending-title"><h2 id="home-trending-title" className="section-label text-xs text-muted-foreground">TRENDING NOW</h2><div className="mt-3 flex flex-wrap justify-center gap-2">{trendingRows.slice(0, 6).map(row => <Link key={`${row.region}-${row.rank}-${row.topic}`} to="/trending" search={{ region: "WW" }} className="query-pill inline-flex min-h-11 items-center rounded-full border border-input px-4 text-sm text-muted-foreground hover:text-foreground">{row.topic}</Link>)}</div></section> : null}
    </section>
    {rows.length > 0 ? <section className="mt-20" aria-labelledby="biggest-title"><h2 id="biggest-title" className="section-label text-xs text-muted-foreground">BIGGEST RIGHT NOW</h2><GatedContent><ul className="mt-5">{shown.map(row => <li key={row.id}><a href={`https://t.me/${row.username}`} target="_blank" rel="noopener noreferrer nofollow" className="biggest-row grid grid-cols-[minmax(0,1fr)_96px] items-center gap-5 border-b border-border py-5 sm:grid-cols-[minmax(0,1fr)_180px_110px]"><div className="min-w-0"><p className="break-words font-bold">{row.title}</p><p className="mt-1 truncate text-sm text-muted-foreground">@{row.username}</p></div><div className="hidden sm:block"><MemberBar members={row.member_count} maximum={maximum}/></div><p className="text-right font-mono text-lg">{formatMembers(row.member_count).replace("~", "")}</p></a></li>)}</ul>{visible < rows.length ? <div className="pt-6 text-center"><Button variant="outline" type="button" onClick={() => setVisible(v => Math.min(v + PAGE_STEP, rows.length))} className="min-h-11">Show more</Button></div> : null}</GatedContent></section> : null}
  </div>;
}
