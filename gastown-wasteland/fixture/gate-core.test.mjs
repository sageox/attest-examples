import assert from "node:assert/strict";
import { test } from "node:test";
import { GateState, jobInsert, ruleMatches, searchProfiles, seedRequest } from "./gate-core.mjs";

const url = (path) => new URL(path, "http://gate.invalid");

test("a hold takes only the first request that matches it, by method, path and every named query key", () => {
  const state = new GateState(() => 0);
  const rule = state.arm({ path: "/api/wanted", query: { status: "open" } });
  assert.equal(state.receive("GET", url("/api/wanted")).rule, undefined);
  assert.equal(state.receive("GET", url("/api/wanted?status=claimed")).rule, undefined);
  assert.equal(state.receive("POST", url("/api/wanted?status=open")).rule, undefined);
  const caught = state.receive("GET", url("/api/wanted?status=open&sort=priority"));
  assert.equal(caught.rule, rule);
  assert.equal(caught.exchange.hold, rule.id);
  assert.equal(state.receive("GET", url("/api/wanted?status=open")).rule, undefined, "one-shot");
});

test("ruleMatches compares the path exactly", () => {
  const rule = { method: "GET", path: "/api/profile", query: { q: "alice" } };
  assert.equal(ruleMatches(rule, "GET", url("/api/profile?q=alice")), true);
  assert.equal(ruleMatches(rule, "GET", url("/api/profile/alice?q=alice")), false);
  assert.equal(ruleMatches(rule, "GET", url("/api/profile?q=ali")), false);
});

test("a hold must name an /api/ path", () => {
  assert.throws(() => new GateState().arm({ path: "/__attest/reset" }), /\/api\//);
});

test("the exchange log reports plain data, filtered by path and by id", () => {
  let now = 100;
  const state = new GateState(() => now);
  state.receive("GET", url("/api/wanted"));
  now = 200;
  const { exchange } = state.receive("GET", url("/api/profile?q=a"));
  exchange.release = () => {};
  exchange.onConsumed = () => {};
  assert.deepEqual(
    state.list({ path: "/api/profile" }).map((e) => [e.id, e.receivedAt, e.query.q]),
    [[2, 200, "a"]],
  );
  assert.deepEqual(state.list({ since: 1 }).map((e) => e.id), [2]);
  assert.ok(!("release" in state.list()[1]) && !("onConsumed" in state.list()[1]));
});

test("reset lets every held answer go and forgets holds, profiles and exchanges", () => {
  const state = new GateState();
  state.arm({ path: "/api/wanted" });
  const { exchange } = state.receive("GET", url("/api/wanted"));
  let released = false;
  exchange.release = () => {
    released = true;
  };
  state.profiles = [{ handle: "alice" }];
  state.reset();
  assert.equal(released, true);
  assert.deepEqual([state.rules, state.exchanges, state.profiles], [[], [], []]);
});

test("the profile lookup matches handle or display name, case-insensitively, and an empty query finds no one", () => {
  const profiles = [
    { handle: "alice", display_name: "Alice" },
    { handle: "bob", display_name: "Bob" },
  ];
  assert.deepEqual(searchProfiles(profiles, "ALI"), [{ handle: "alice", display_name: "Alice" }]);
  assert.deepEqual(searchProfiles(profiles, "  "), []);
});

test("seeded jobs go to the upstream and to every actor's fork, quoted", () => {
  const seed = seedRequest([{ id: "w-x", title: "Don't panic", status: "claimed" }]);
  assert.deepEqual(
    seed.repositories.map((r) => `${r.owner}/${r.db}`),
    ["e2e/wl-commons", "alice/wl-commons", "bob/wl-commons", "charlie/wl-commons"],
  );
  assert.match(seed.repositories[0].main_sql[0], /'Don''t panic'/);
  assert.match(seed.repositories[0].main_sql[0], /'charlie', 'claimed'/);
  assert.match(jobInsert({ id: "w-y", title: "Open" }), /NULL, 'open'/);
  assert.throws(() => jobInsert({ id: "x'; DROP", title: "t" }), /w-name/);
});

test("an unmerged job is only on its poster's fork branch, with an open pull request, as a PR-mode post leaves it", () => {
  const seed = seedRequest([
    { id: "w-merged", title: "On the board", status: "open" },
    { id: "w-new", title: "Just posted", status: "open", merged: false },
  ]);
  for (const repo of seed.repositories) {
    assert.equal(repo.main_sql.length, 1, `${repo.owner} main holds only the merged job`);
    assert.doesNotMatch(repo.main_sql[0], /w-new/);
  }
  const alice = seed.repositories.find((r) => r.owner === "alice");
  assert.deepEqual(alice.branches.map((b) => b.name), ["wl/alice/w-new"]);
  assert.match(alice.branches[0].sql[0], /'w-new', 'Just posted'/);
  assert.equal(seed.repositories.filter((r) => r.branches).length, 1, "no other repository gets a branch");
  assert.deepEqual(seed.prs, [
    {
      upstream_owner: "e2e",
      upstream_db: "wl-commons",
      from_owner: "alice",
      from_branch: "wl/alice/w-new",
      author: "alice",
      title: "[wl] Just posted",
    },
  ]);
  assert.equal(seedRequest([{ id: "w-x", title: "x" }]).prs, undefined, "no pull requests when every job is merged");
  assert.throws(() => seedRequest([{ id: "w-x", title: "x", merged: false, postedBy: "e2e" }]), /fork/);
});
