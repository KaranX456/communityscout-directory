import { queryOptions } from "@tanstack/react-query";
import { supabase } from "./supabase";

export const BOT_PAGE_SIZE = 24;
export const BOT_VERIFICATION_LABEL = "Not yet verified";
export const REPORTED_BOTS_KEY = "reported-bots";
export const MAX_REPORTED_BOTS = 200;
export const BOT_REPORT_REASONS = [
  { value: "not_working", label: "Bot doesn't respond" },
  { value: "scam", label: "Scam or harmful" },
  { value: "other", label: "Something else" },
] as const;
export type BotReportReason = (typeof BOT_REPORT_REASONS)[number]["value"];
export type BotSearch = { q?: string | undefined; category?: string | undefined; page?: number | undefined };
export type Bot = { id: string; username: string; title: string | null; description: string | null; category: string | null; adult: boolean; verified: boolean; total_count: number };
export type BotFacets = { total: number; verified?: number | undefined; categories: { slug: string; name: string; count: number }[] };

export function validateBotSearch(raw: Record<string, unknown>): BotSearch {
  const page = Number(raw["page"]);
  return {
    q: typeof raw["q"] === "string" ? raw["q"].trim() : "",
    category: typeof raw["category"] === "string" && raw["category"].trim() ? raw["category"].trim() : undefined,
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}

export function botBrowseArgs(state: BotSearch) {
  return {
    p_q: state.q?.trim() || null,
    p_category: state.category || null,
    p_show_adult: false,
    p_limit: BOT_PAGE_SIZE,
    p_offset: ((state.page ?? 1) - 1) * BOT_PAGE_SIZE,
  };
}

export const botFacetsQuery = queryOptions({
  queryKey: ["bot_facets"],
  staleTime: Infinity,
  retry: false,
  queryFn: async (): Promise<BotFacets> => {
    const { data, error } = await supabase.rpc("bot_facets", {});
    if (error) throw new Error("Bot categories couldn't be loaded. Please try again.");
    return (data as BotFacets | null) ?? { total: 0, categories: [] };
  },
});

export const botsQuery = (state: BotSearch) => queryOptions({
  queryKey: ["browse_bots", botBrowseArgs(state)],
  staleTime: 60_000,
  retry: false,
  queryFn: async () => {
    const { data, error } = await supabase.rpc("browse_bots", botBrowseArgs(state));
    if (error) throw new Error("Bots couldn't be loaded. Please try again.");
    const rows = (data as Bot[] | null) ?? [];
    return { rows, total: Number(rows[0]?.total_count ?? 0) };
  },
});

export function isReportReason(value: unknown): value is BotReportReason {
  return value === "not_working" || value === "scam" || value === "other";
}

export function addReportedBotId(list: readonly string[], id: string, limit = MAX_REPORTED_BOTS): string[] {
  const clean = id.trim();
  if (!clean) return list.slice(0, limit);
  return [clean, ...list.filter(entry => entry !== clean)].slice(0, limit);
}

export function readReportedBots(): string[] {
  try {
    const raw = window.localStorage.getItem(REPORTED_BOTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0).slice(0, MAX_REPORTED_BOTS);
  } catch {
    return [];
  }
}

export function saveReportedBot(id: string): string[] {
  const next = addReportedBotId(readReportedBots(), id);
  try {
    window.localStorage.setItem(REPORTED_BOTS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors when localStorage is unavailable or blocked.
  }
  return next;
}

export async function reportBot(id: string, reason: BotReportReason): Promise<number> {
  const { data, error } = await supabase.rpc("report_bot", { p_bot_id: id, p_reason: reason });
  if (error) throw new Error("Couldn't send your report. Please try again.");
  return Number(data ?? 0);
}