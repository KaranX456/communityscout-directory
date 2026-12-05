import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { GatedContent } from "@/components/age-gate";
import { PageShell } from "@/components/site-chrome";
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
const REGION_GROUPS: { label: string; codes: readonly TrendRegion[] }[] = [
  { label: "Top", codes: ["WW", "NEWS", "ENT", "SITE"] },
  { label: "Countries", codes: ["KE", "NG", "ZA", "US", "GB", "IN"] },
  { label: "Languages", codes: ["L_SW", "L_AR", "L_HI", "L_ES", "L_FR", "L_PT"] },
  { label: "Social", codes: ["SOCIAL"] },
];
const REGION_BY_CODE = new Map(TREND_REGIONS.map(region => [region.code, region]));
const INITIAL_CHANNELS = 3;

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
    <p className="mt-3 max-w-3xl text-sm text-muted-foreground">Topic lists come from Google Trends, Google News, Wikipedia (in several languages), Mastodon and what people search for here. Listings are not endorsements.</p>
    <nav aria-label="Trending regions" className="mt-8 flex items-center gap-2 overflow-x-auto pb-2">
      {REGION_GROUPS.map((group, groupIndex) => <div key={group.label} role="group" aria-label={group.label} className={`flex shrink-0 items-center gap-2 ${groupIndex > 0 ? "pl-3" : ""}`}>
        <span className="shrink-0 text-xs font-medium text-muted-foreground">{group.label}</span>
        {group.codes.map(code => {
          const region = REGION_BY_CODE.get(code);
          if (!region) return null;
          return <Button key={region.code} type="button" variant="outline" aria-pressed={activeRegion === region.code} className={`min-h-11 shrink-0 rounded-full ${activeRegion === region.code ? "border-primary text-primary" : "text-muted-foreground"}`} onClick={() => chooseRegion(region.code)}>{region.label}</Button>;
        })}
      </div>)}
    </nav>
    <div className="mt-5 flex min-h-11 items-center gap-3">
      <Switch id="trending-adult" className="min-h-5!" checked={state.adult === true} onCheckedChange={setAdult} />
      <label htmlFor="trending-adult" className="text-sm font-medium">Show adult topics</label>
    </div>
    <GatedContent>
      <section className="mt-8" aria-label="Trending topic results" aria-busy={isFetching}>
        {rows.length === 0 ? <p role="status" className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">{activeRegion === "SITE" ? "Not enough searches yet. Popular searches from our visitors will appear here as the site grows." : "Nothing is trending here right now. Check back soon."}</p> : <>
          <ul className="grid gap-5 sm:grid-cols-2">{rows.map((row, index) => <TopicCard key={`${row.region}-${row.rank}-${row.topic}`} row={row} position={index + 1} />)}</ul>
          {updated ? <p className="mt-8 text-sm text-muted-foreground" aria-live="polite" aria-atomic="true">Updated {updated}</p> : null}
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

function TopicCard({ row, position }: { row: TrendingTopic; position: number }) {
  const [expanded, setExpanded] = useState(false);
  const display = row.region === "SOCIAL" ? `#${row.topic}` : row.topic.charAt(0).toUpperCase() + row.topic.slice(1);
  const hiddenCount = Math.max(0, row.channels.length - INITIAL_CHANNELS);
  const visibleChannels = expanded ? row.channels : row.channels.slice(0, INITIAL_CHANNELS);

  return <li className="min-w-0">
    <Card className="flex h-full flex-col rounded-lg border-border/60">
      <CardHeader className="px-5 pt-4 pb-3">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="shrink-0 font-mono text-xs text-muted-foreground" aria-label={`Position ${position}`}>{position}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="break-words text-base font-semibold leading-snug">{display}</h2>
              {row.adult ? <span className="adult-tag inline-flex rounded-full px-2 py-0.5 text-xs">Adult</span> : null}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{row.traffic ? `${row.traffic} · ` : ""}{sourceLabel(row.source)}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent className="flex-1 px-5 py-0">
        {row.channels.length > 0 ? <>
          <ul className="divide-y divide-border/50 border-t border-border/50">
            {visibleChannels.map(channel => {
              const label = channel.title?.trim() || `@${channel.username}`;
              const kindLabel = channel.kind === "group" ? "Group" : "Channel";
              return <li key={channel.username}>
                <a href={`https://t.me/${channel.username}`} target="_blank" rel="noopener noreferrer nofollow" className="group flex min-h-11 flex-col justify-center py-2 transition-colors hover:text-primary">
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium">{label}</span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-muted-foreground" aria-label={`${formatMembers(channel.member_count)} members`}>
                      {formatMembers(channel.member_count).replace("~", "")}
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground/70 transition-colors group-hover:text-primary" aria-hidden="true" />
                    </span>
                  </div>
                  <span className="truncate text-xs text-muted-foreground">@{channel.username} · {kindLabel}</span>
                  <span className="sr-only">Open in Telegram</span>
                </a>
              </li>;
            })}
          </ul>
          {hiddenCount > 0 ? <button type="button" onClick={() => setExpanded(current => !current)} className="mt-1 inline-flex min-h-11 items-center text-xs font-medium text-muted-foreground hover:text-foreground">
            {expanded ? "Show less" : `Show ${hiddenCount} more`}
          </button> : null}
        </> : <p className="border-t border-border/50 py-3 text-sm text-muted-foreground">No channels linked to this topic yet.</p>}
      </CardContent>
      <CardFooter className="flex gap-2 px-5 pt-3 pb-4">
        <Button asChild variant="outline" size="sm" className="min-h-11 flex-1 border-border/60 text-xs font-normal text-muted-foreground hover:text-foreground"><a href={xSearchUrl(row.topic)} target="_blank" rel="noopener noreferrer nofollow">Search on X</a></Button>
        <Button asChild variant="outline" size="sm" className="min-h-11 flex-1 border-border/60 text-xs font-normal text-muted-foreground hover:text-foreground"><Link to="/search" search={{ q: row.topic }}>More channels</Link></Button>
      </CardFooter>
    </Card>
  </li>;
}
