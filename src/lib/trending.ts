import { queryOptions } from "@tanstack/react-query";
import { supabase } from "./supabase";

export const TREND_REGIONS = [
  { code: "WW", label: "Worldwide" },
  { code: "SITE", label: "Popular on Community Scout" },
  { code: "NEWS", label: "World news" },
  { code: "ENT", label: "Entertainment" },
  { code: "KE", label: "Kenya" },
  { code: "NG", label: "Nigeria" },
  { code: "ZA", label: "South Africa" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "IN", label: "India" },
  { code: "L_SW", label: "Swahili" },
  { code: "L_AR", label: "Arabic" },
  { code: "L_HI", label: "Hindi" },
  { code: "L_ES", label: "Spanish" },
  { code: "L_FR", label: "French" },
  { code: "L_PT", label: "Portuguese" },
  { code: "SOCIAL", label: "Social buzz" },
] as const;

export type TrendRegion = (typeof TREND_REGIONS)[number]["code"];
export type TrendSource = "google" | "wikipedia" | "mastodon" | "news" | "searches";
export type TrendChannel = {
  username: string;
  title: string | null;
  member_count: number;
  kind: "channel" | "group" | string;
};
export type TrendingTopic = {
  region: string;
  rank: number;
  topic: string;
  traffic: string | null;
  source: TrendSource;
  adult: boolean;
  channels: TrendChannel[];
  fetched_at: string;
};
export type TrendingSearch = { region?: TrendRegion | undefined; adult?: boolean | undefined };

export function isRegion(value: unknown): value is TrendRegion {
  return TREND_REGIONS.some(region => region.code === value);
}

export function validateTrendingSearch(raw: Record<string, unknown>): TrendingSearch {
  return {
    region: raw["region"] === undefined ? undefined : isRegion(raw["region"]) ? raw["region"] : "WW",
    adult: raw["adult"] === true || raw["adult"] === "true" ? true : undefined,
  };
}

export const trendingQuery = (region: TrendRegion, showAdult: boolean) => queryOptions({
  queryKey: ["trending_topics", region, showAdult],
  staleTime: 300_000,
  retry: false,
  queryFn: async (): Promise<TrendingTopic[]> => {
    const { data, error } = await supabase.rpc("trending_topics", { p_region: region, p_show_adult: showAdult });
    if (error) throw new Error("Trending topics couldn't be loaded. Please try again.");
    return (data as TrendingTopic[] | null) ?? [];
  },
});

export function xSearchUrl(topic: string): string {
  return `https://x.com/search?q=${encodeURIComponent(topic)}&src=typed_query`;
}

export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.max(0, Math.floor((now - then) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

export function sourceLabel(source: TrendSource): string {
  if (source === "google") return "Google Trends";
  if (source === "wikipedia") return "Wikipedia";
  if (source === "mastodon") return "Mastodon";
  if (source === "news") return "Google News";
  return "Searched on Community Scout";
}
