import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { GatedContent } from "@/components/age-gate";
import { PageShell } from "@/components/site-chrome";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { BRAND } from "@/lib/brand";
import { formatMembers } from "@/lib/format";
import { acceptAdult, adultAccepted } from "@/lib/local-consent";
import { isRegion, sourceLabel, timeAgo, TREND_REGIONS, trendingQuery, validateTrendingSearch, xSearchUrl, type TrendRegion, type TrendingTopic } from "@/lib/trending";

const TITLE = `Trending on Telegram — ${BRAND.name}`;
const DESCRIPTION = "See what is trending right now in your country and worldwide, and jump straight to the Telegram channels and groups about it.";
const CANONICAL = "https://communityscout-directory.lovable.app/trending";

export const Route = createFileRoute("/trending")({
  validateSearch: validateTrendingSearch,
  loaderDeps: ({ search }) => ({ region: search.region ?? "WW", adult: search.adult }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(trendingQuery(deps.region, deps.adult === true && adultAccepted()));
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: CANONICAL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: CANONICAL }],
  }),
  pendingMs: 150,
  pendingComponent: TrendingPending,
  errorComponent: TrendingError,
  notFoundComponent: () => <PageShell><h1 className="text-2xl font-bold">Trending topics not found</h1></PageShell>,
  component: TrendingPage,
});

function TopicSkeletons() {
  return <div className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
    {Array.from({ length: 4 }, (_, index) => <Card key={index} className="rounded-lg border-border">
      <CardHeader className="p-5"><Skeleton className="h-6 w-3/4" /><Skeleton className="h-4 w-1/2" /></CardHeader>
      <CardContent className="space-y-4 px-5">{Array.from({ length: 3 }, (_, row) => <div key={row}><Skeleton className="h-5 w-4/5" /><Skeleton className="mt-2 h-4 w-1/2" /></div>)}</CardContent>
      <CardFooter className="gap-2 px-5"><Skeleton className="h-11 flex-1" /><Skeleton className="h-11 flex-1" /></CardFooter>
    </Card>)}
  </div>;
}

function TrendingPending() {
  return <PageShell><h1 className="text-3xl font-bold">Trending on Telegram</h1><p role="status" className="my-6 text-muted-foreground">Loading trending topics…</p><TopicSkeletons /></PageShell>;
}

function TrendingError() {
  const router = useRouter();
  return <PageShell><h1 className="text-3xl font-bold">Trending on Telegram</h1><div role="alert" className="mt-6"><p className="text-muted-foreground">Trending topics couldn't be loaded. Please try again.</p><Button variant="outline" className="mt-4 min-h-11" onClick={() => void router.invalidate()}>Retry</Button></div></PageShell>;
}

function TrendingPage() {
  const state = Route.useSearch();
  const navigate = useNavigate({ from: "/trending" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const activeRegion = state.region ?? "WW";
  const showAdult = state.adult === true && adultAccepted();
  const { data: rows, isFetching } = useSuspenseQuery(trendingQuery(activeRegion, showAdult));
  const updated = rows[0] ? timeAgo(rows[0].fetched_at) : "";

  useEffect(() => {
    try {
      if (state.region) {
        window.localStorage.setItem("trend-region", state.region);
      } else {
        const saved = window.localStorage.getItem("trend-region");
        if (isRegion(saved) && saved !== "WW") {
          void navigate({ search: previous => ({ ...previous, region: saved }), replace: true });
        }
      }
    } catch {
      // Storage can be unavailable; Worldwide remains the default.
    }
  }, [navigate, state.region]);

  const chooseRegion = (region: TrendRegion) => {
    try { window.localStorage.setItem("trend-region", region); } catch { /* Keep the choice in the URL. */ }
    void navigate({ search: previous => ({ ...previous, region }) });
  };
  const setAdult = (checked: boolean) => {
    if (!checked) {
      void navigate({ search: previous => ({ ...previous, adult: undefined }) });
    } else if (adultAccepted()) {
      void navigate({ search: previous => ({ ...previous, adult: true }) });
    } else {
      setConfirmOpen(true);
    }
  };

  return <PageShell>
    <h1 className="text-3xl font-bold">Trending on Telegram</h1>
    <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Topic lists come from Google Trends, Wikipedia (in several languages), Mastodon and what people search for here. Listings are not endorsements.</p>
    <nav aria-label="Trending regions" className="mt-6 flex gap-2 overflow-x-auto pb-2">
      {TREND_REGIONS.map(region => <Button key={region.code} type="button" variant="outline" aria-pressed={activeRegion === region.code} className={`min-h-11 shrink-0 rounded-full ${activeRegion === region.code ? "border-primary text-primary" : "text-muted-foreground"}`} onClick={() => chooseRegion(region.code)}>{region.label}</Button>)}
    </nav>
    <div className="mt-4 flex min-h-11 items-center gap-3">
      <Switch id="trending-adult" className="min-h-5!" checked={state.adult === true} onCheckedChange={setAdult} />
      <label htmlFor="trending-adult" className="text-sm font-medium">Show adult topics</label>
    </div>
    <GatedContent>
      <section className="mt-6" aria-label="Trending topic results" aria-busy={isFetching}>
        {rows.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">{activeRegion === "SITE" ? "Not enough searches yet. Popular searches from our visitors will appear here as the site grows." : "Nothing is trending here right now. Check back soon."}</p> : <>
          <ul className="grid gap-4 sm:grid-cols-2">{rows.map(row => <TopicCard key={`${row.region}-${row.rank}-${row.topic}`} row={row} />)}</ul>
          {updated ? <p className="mt-6 text-sm text-muted-foreground" aria-live="polite" aria-atomic="true">Updated {updated}</p> : null}
        </>}
      </section>
    </GatedContent>
    <AlertDialog.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-background/80" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6">
          <AlertDialog.Title className="text-base font-semibold">Adult topics</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">Adult topics may link to adult communities. Continue only if you are 18+ and it is lawful where you live.</AlertDialog.Description>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
            <AlertDialog.Action onClick={() => { acceptAdult(); void navigate({ search: previous => ({ ...previous, adult: true }) }); }} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">Continue</AlertDialog.Action>
            <AlertDialog.Cancel className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium hover:bg-muted">Cancel</AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  </PageShell>;
}

function TopicCard({ row }: { row: TrendingTopic }) {
  const display = row.region === "SOCIAL" ? `#${row.topic}` : row.topic.charAt(0).toUpperCase() + row.topic.slice(1);
  return <li className="min-w-0">
    <Card className="flex h-full flex-col rounded-lg border-border">
      <CardHeader className="p-5">
        <div className="flex min-w-0 items-start gap-3"><span className="shrink-0 font-mono text-sm text-muted-foreground" aria-label={`Rank ${row.rank}`}>#{row.rank}</span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-lg font-bold">{display}</h2>{row.adult ? <span className="adult-tag inline-flex rounded-full px-2 py-0.5 text-xs">Adult</span> : null}</div><p className="mt-2 text-xs text-muted-foreground">{row.traffic ? `${row.traffic} · ` : ""}{sourceLabel(row.source)}</p></div></div>
      </CardHeader>
      <CardContent className="flex-1 px-5">
        {row.channels.length > 0 ? <ul>{row.channels.slice(0, 5).map(channel => <li key={channel.username} className="border-t border-border py-4 first:border-t-0 first:pt-0">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            <div className="min-w-0"><h3 className="break-words text-sm font-semibold">{channel.title?.trim() || `@${channel.username}`}</h3><p className="mt-1 break-all text-xs text-muted-foreground">@{channel.username}</p></div>
            <div className="flex shrink-0 flex-wrap items-start justify-end gap-2"><Badge variant="secondary">{channel.kind === "group" ? "Group" : "Channel"}</Badge><span className="font-mono text-xs text-muted-foreground" aria-label={`${formatMembers(channel.member_count)} members`}>{formatMembers(channel.member_count).replace("~", "")}</span></div>
          </div>
          <a href={`https://t.me/${channel.username}`} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-primary">Open in Telegram<span className="sr-only">: {channel.title?.trim() || `@${channel.username}`}</span></a>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">No channels linked to this topic yet.</p>}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 px-5">
        <Button asChild variant="outline" size="sm" className="min-h-11 flex-1"><a href={xSearchUrl(row.topic)} target="_blank" rel="noopener noreferrer nofollow">Search on X</a></Button>
        <Button asChild variant="outline" size="sm" className="min-h-11 flex-1"><Link to="/search" search={{ q: row.topic }}>More channels</Link></Button>
      </CardFooter>
    </Card>
  </li>;
}
