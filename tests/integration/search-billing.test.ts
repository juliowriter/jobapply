/**
 * Runs the real search pipeline and credit code against a scratch database.
 * Opt-in, never against production:
 *   TEST_DB=jobapply_scratch DB_NAME=jobapply_scratch DB_USER=root DB_PASSWORD= npx vitest run tests/integration
 */
import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import type { JobSearchResult } from "@/services/job-search/types";

const enabled = !!process.env.TEST_DB && process.env.TEST_DB === process.env.DB_NAME && process.env.TEST_DB !== "jobapply";

const source = vi.hoisted(() => ({ jobs: [] as unknown[], fail: false }));
vi.mock("@/services/job-search/sources/jsearch", () => ({
  searchJSearch: async () => {
    if (source.fail) throw new Error("JSearch: 429");
    return source.jobs;
  },
}));
vi.mock("@/lib/email", () => ({ sendEmail: async () => true }));

const judge = { fail: false, reject: [] as string[], missing: false };
vi.stubEnv("OPENAI_API_KEY", "test");
vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
  if (judge.fail) return new Response("down", { status: 500 });
  const prompt = JSON.parse(init.body).messages[1].content as string;
  const verdicts = Array.from(prompt.matchAll(/^<job id="(\d+)">\n(.+?) at /gm)).map((m) => ({
    id: Number(m[1]), relevant: !judge.reject.includes(m[2]), score: 80, reason: "test",
    requirements: judge.missing ? [{ name: "Azure", core: true, evidence: "", status: "missing" }] : [],
  }));
  return Response.json({ choices: [{ message: { content: JSON.stringify({ verdicts }) } }] });
});

function job(n: number): JobSearchResult {
  return {
    source: "jsearch", sourceId: `id-${n}`, sourceUrl: `https://example.com/${n}`, title: `Engineer ${n}`,
    company: "Acme", workType: "remote", employmentType: "full_time", location: "US",
    description: "A long enough description of the work to pass the minimum length filter.", postedAt: new Date(),
  };
}

describe.skipIf(!enabled)("search billing", async () => {
  if (!enabled) return;
  const { db, pool } = await import("@/lib/db");
  const { users, searchConfigs, jobListings, applications } = await import("@/lib/schema");
  const { runSearchBackground, recheckJobs, getRecheckState } = await import("@/services/job-search");
  const { deductCredits } = await import("@/lib/credits");

  let userId = 0;
  let configId = 0;
  const credits = async () => (await db.select().from(users).where(eq(users.id, userId)))[0].credits;
  const config = async () => (await db.select().from(searchConfigs).where(eq(searchConfigs.id, configId)))[0];
  const listings = () => db.select().from(jobListings).where(eq(jobListings.userId, userId));
  const run = async () => {
    await runSearchBackground(configId, userId, false);
    return JSON.parse((await config()).searchResult!);
  };

  beforeEach(async () => {
    source.jobs = [1, 2, 3, 4].map(job);
    source.fail = false;
    judge.fail = false;
    judge.reject = [];
    judge.missing = false;
    const [u] = await db.insert(users).values({ email: `t${Date.now()}-${Math.random()}@example.com`, passwordHash: "x", name: "T", credits: 100 });
    userId = Number(u.insertId);
    const [c] = await db.insert(searchConfigs).values({
      userId, name: "c", jobTitles: ["Engineer"], sources: { jsearch: true, weworkremotely: false, remotive: false, himalayas: false },
    });
    configId = Number(c.insertId);
  });
  afterAll(() => pool.end());

  it("charges for approved jobs only, and nothing when the search is repeated", async () => {
    judge.reject = ["Engineer 4"];
    expect(await run()).toMatchObject({ totalNew: 4, aiApproved: 3, aiRejected: 1, creditsCharged: 1 });
    expect(await credits()).toBe(99);

    expect(await run()).toMatchObject({ totalFound: 4, totalNew: 0, aiApproved: 0, creditsCharged: 0 });
    expect(await credits()).toBe(99);
  });

  it("does not add the same job again under a new ID", async () => {
    await run();
    source.jobs = [{ ...job(1), sourceId: "reposted" }];
    expect(await run()).toMatchObject({ totalNew: 0 });
  });

  it("never judges the user's own jobs or jobs with an application", async () => {
    const base = { userId, sourceUrl: "", company: "X", matchScore: "50", matchReasoning: "1/1 skills" };
    await db.insert(jobListings).values({ ...base, source: "manual", sourceId: "m", title: "Mine" });
    const [a] = await db.insert(jobListings).values({ ...base, source: "jsearch", sourceId: "a", title: "Applied" });
    await db.insert(applications).values({ userId, jobListingId: Number(a.insertId) });
    judge.reject = ["Mine", "Applied"];
    await run();
    const kept = (await listings()).filter((j) => ["Mine", "Applied"].includes(j.title));
    expect(kept.map((j) => j.isHidden)).toEqual([false, false]);
  });

  it("hides unjudged jobs without charging, then shows them once judged", async () => {
    judge.fail = true;
    expect(await run()).toMatchObject({ totalNew: 4, aiApproved: 0, aiPending: 4, creditsCharged: 0 });
    expect((await listings()).every((j) => j.isHidden)).toBe(true);

    judge.fail = false;
    expect(await run()).toMatchObject({ totalNew: 0, creditsCharged: 0 });
    expect((await listings()).every((j) => !j.isHidden)).toBe(true);
  });

  it("hides jobs with a missing core requirement for free, unless the search is open", async () => {
    judge.missing = true;
    expect(await run()).toMatchObject({ totalNew: 4, aiApproved: 0, aiRejected: 4, creditsCharged: 0 });
    source.jobs = [5, 6].map(job);
    await db.update(searchConfigs).set({ requirementLevel: "open" }).where(eq(searchConfigs.id, configId));
    expect(await run()).toMatchObject({ totalNew: 2, aiApproved: 2 });
    expect((await listings()).filter((j) => !j.isHidden).map((j) => j.title).sort()).toEqual(["Engineer 5", "Engineer 6"]);
  });

  it("re-checks for free, and leaves the user's own choices and outages alone", async () => {
    judge.missing = true;
    judge.reject = [];
    await run();
    const before = await credits();
    const all = await listings();
    await db.update(jobListings).set({ dismissReason: "no" }).where(eq(jobListings.id, all[0].id));

    judge.missing = false;
    judge.fail = true;
    await recheckJobs(userId);
    expect(getRecheckState(userId)).toMatchObject({ status: "completed", shown: 0, unchecked: 3 });
    expect((await listings()).every((j) => j.isHidden)).toBe(true);

    judge.fail = false;
    const search = runSearchBackground(configId, userId, false); // the re-check must wait for it
    await recheckJobs(userId);
    await search;
    expect(getRecheckState(userId)).toMatchObject({ status: "completed", shown: 3, hidden: 0 });
    expect((await listings()).filter((j) => j.isHidden).map((j) => j.id)).toEqual([all[0].id]);

    // Hidden by the user without a reason: stays hidden
    await db.update(jobListings).set({ isHidden: true }).where(eq(jobListings.id, all[1].id));
    await recheckJobs(userId);
    expect((await listings()).find((j) => j.id === all[1].id)!.isHidden).toBe(true);
    expect(await credits()).toBe(before);
  });

  it("reports an outage as a failure and keeps the search window open", async () => {
    source.fail = true;
    expect(await run()).toHaveProperty("error");
    const c = await config();
    expect(c.searchStatus).toBe("failed");
    expect(c.lastSearchedAt).toBeNull();
    expect(await credits()).toBe(100);
  });

  it("accepts a price of zero", async () => {
    expect((await deductCredits(userId, 0, "free")).success).toBe(true);
    expect((await deductCredits(userId, 101, "too much")).success).toBe(false);
  });
});
