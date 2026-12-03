import { strict as assert } from "node:assert";
import { test } from "node:test";
import { isRegion, sourceLabel, timeAgo, TREND_REGIONS, xSearchUrl } from "./trending";

test("isRegion accepts every configured region and rejects unknown values", () => {
  for (const region of TREND_REGIONS) assert.equal(isRegion(region.code), true);
  for (const value of ["ww", "XX", "", null, undefined, 1]) assert.equal(isRegion(value), false);
});

test("xSearchUrl encodes the complete topic and uses a typed search", () => {
  assert.equal(xSearchUrl("AI & cats / news?"), "https://x.com/search?q=AI%20%26%20cats%20%2F%20news%3F&src=typed_query");
});

test("timeAgo uses friendly minute, hour and day labels", () => {
  const now = Date.parse("2026-12-03T12:00:00.000Z");
  assert.equal(timeAgo("2026-12-03T11:59:40.000Z", now), "just now");
  assert.equal(timeAgo("2026-12-03T11:25:00.000Z", now), "35 min ago");
  assert.equal(timeAgo("2026-12-03T09:00:00.000Z", now), "3 h ago");
  assert.equal(timeAgo("2026-12-01T12:00:00.000Z", now), "2 d ago");
  assert.equal(timeAgo("not a date", now), "");
});

test("sourceLabel names each topic source", () => {
  assert.equal(sourceLabel("google"), "Google Trends");
  assert.equal(sourceLabel("wikipedia"), "Wikipedia");
  assert.equal(sourceLabel("searches"), "Searched on Community Scout");
});
