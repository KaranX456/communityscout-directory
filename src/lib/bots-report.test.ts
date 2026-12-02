import { strict as assert } from "node:assert";
import { test } from "node:test";
import { addReportedBotId, isReportReason, MAX_REPORTED_BOTS } from "./bots";

test("isReportReason accepts only the three valid bot report reasons", () => {
  assert.equal(isReportReason("not_working"), true);
  assert.equal(isReportReason("scam"), true);
  assert.equal(isReportReason("other"), true);
  for (const invalid of ["", "spam", "broken", null, undefined, 42]) {
    assert.equal(isReportReason(invalid), false);
  }
});

test("addReportedBotId deduplicates ids and moves the newest report to the front", () => {
  assert.deepEqual(addReportedBotId(["b", "a", "c"], "a"), ["a", "b", "c"]);
  assert.deepEqual(addReportedBotId(["a"], "   "), ["a"]);
});

test("addReportedBotId caps stored bot ids at 200 entries", () => {
  const full = Array.from({ length: MAX_REPORTED_BOTS }, (_, index) => `bot-${index}`);
  const updated = addReportedBotId(full, "bot-new");
  assert.equal(updated.length, MAX_REPORTED_BOTS);
  assert.equal(updated[0], "bot-new");
  assert.equal(updated.includes(`bot-${MAX_REPORTED_BOTS - 1}`), false);
});