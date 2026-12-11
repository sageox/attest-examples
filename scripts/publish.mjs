import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { coverage, lastRuns, readJSON, verifyExport } from "./evidence.mjs";

function json(output) {
  try { return JSON.parse(output); } catch { return {}; }
}

export function preflight(dir, entry) {
  const cwd = dirname(dir);
  const repo = entry.sageox_repo_id;
  console.log(`Public destination: ${entry.sageox_team} (${repo})`);
  const options = { cwd, encoding: "utf8", timeout: 30000 };
  const help = spawnSync("ox", ["attest", "publish", "--help"], options);
  if (help.status !== 0 || !["--repo", "--from", "--out", "--json", "--timeout"].every(
    (flag) => new RegExp(`^\\s*${flag}\\s`, "m").test(help.stdout)))
    throw new Error("Install ox 0.29.0 or later with ox attest publish --repo, --json and --timeout");
  const result = spawnSync("ox", ["status", "--json"], options);
  const auth = json(result.stdout)?.auth;
  if (auth?.authenticated !== true) throw new Error("Sign in with ox login before publishing");
  if (![auth.endpoint, process.env.SAGEOX_ENDPOINT || auth.endpoint].every(
    (endpoint) => ["sageox.ai", "https://sageox.ai", "https://sageox.ai/"].includes(endpoint)))
    throw new Error("Check your ox endpoint. Public reports require https://sageox.ai");
}

function save(batch) {
  mkdirSync(dirname(batch.file), { recursive: true });
  writeFileSync(batch.file + ".tmp", JSON.stringify(batch));
  renameSync(batch.file + ".tmp", batch.file);
}

// Keep the original destination and paths beside the CLI's resume journals.
// A retry must never rebuild a missing export from a different fixture.
export async function freeze(dir, entry, runScript, full, previous) {
  const runs = lastRuns(dir);
  if (runs.some((run) => previous?.has(run))) throw new Error("Test returned a pre-existing run");
  const file = join(dir, ".attest", "publications", runs[0] + ".json");
  const target = entry.sageox_repo_id;
  const paths = runs.map((run) => join(dir, ".attest", "exports", run));
  const batch = { file, target, team: entry.sageox_team, runs, paths, full, published: [] };
  if (existsSync(file)) {
    const prior = readJSON(file);
    if (prior.target !== target || prior.team !== entry.sageox_team || prior.file !== file ||
        typeof prior.full !== "boolean" || !Array.isArray(prior.published) || prior.published.length > runs.length ||
        JSON.stringify(prior.runs) !== JSON.stringify(runs) ||
        JSON.stringify(prior.paths) !== JSON.stringify(paths))
      throw new Error("The original publication target or run list changed");
    batch.full = prior.full;
    batch.published = prior.published;
  }
  const reports = coverage(dir, runs, batch.full);
  if (!existsSync(file)) {
    const exported = await runScript(dir, "export", [], true);
    if (exported.code) throw new Error(`Export failed (exit ${exported.code}). Check run completion and fixture version records.`);
    const lines = exported.stdout.trim().split(/\r?\n/);
    if (JSON.stringify(lines) !== JSON.stringify(paths))
      throw new Error("Export must print one matching absolute path per run in order");
  }
  for (const report of reports) verifyExport(dir, report, batch.full);
  save(batch);
  return batch;
}

function argsFor(batch, i) {
  return ["attest", "publish", "--from", batch.paths[i], "--out",
    join(dirname(batch.file), batch.runs[i]), "--repo", batch.target, "--json", "--timeout", "10m"];
}

function quote(arg) {
  return /^[a-zA-Z0-9._/-]+$/.test(arg) ? arg : "'" + arg.replaceAll("'", "'\\''") + "'";
}

// Ox can include transport URLs and server text in stderr. Give the
// operator a concrete next step without echoing either into a recording.
function failureReason(stderr) {
  if (/attest API 403|public_team_publish_requires_admin/i.test(stderr))
    return "Access denied. Check repository access and the destination team's admin role.";
  if (/attest API 401|authenticate publication|ox login/i.test(stderr))
    return "Sign in again with ox login.";
  if (/attest API 404/i.test(stderr)) return "Check the repository ID and Attest availability.";
  if (/attest API 409|immutable frozen package/i.test(stderr))
    return "Package conflict. Check the original export and journal before retrying.";
  if (/did not finish within|deadline exceeded|timed out/i.test(stderr))
    return "Timed out. The same journal resumes this upload.";
  if (/attest API 5|temporarily unavailable/i.test(stderr)) return "SageOx is temporarily unavailable.";
  if (/local packaging|validate frozen|manifest/i.test(stderr)) return "Check the frozen export and local journal.";
  return "Check network connectivity and publication status before retrying.";
}

export async function publish(dir, batch, execute) {
  const { runs, published } = batch;
  let code = 0;
  for (let i = 0; i < runs.length; i++) {
    if (i >= published.length) {
      const result = await execute("ox", argsFor(batch, i), dirname(dir), true);
      const receipt = json(result.stdout);
      if (result.code || receipt?.status !== "published") {
        code = result.code || 1;
        const terminal = code === 3 || ["deleted", "rejected"].includes(receipt?.status) ||
          result.stderr.includes("publication identity was deleted");
        if (terminal) {
          const reason = code === 3 || receipt?.status === "rejected" ? "rejected" : "deleted";
          console.error(`${runs[i]} ${reason}. Do not retry this run.`);
        } else {
          console.error(`${runs[i]} publication unconfirmed (ox exit ${result.code}). ${failureReason(result.stderr)}`);
          console.error(`Retry before another test: ./example ${basename(dir)} publish`);
        }
        if (i + 1 < runs.length) console.error("Not attempted:", runs.slice(i + 1).join(", "));
        if (!terminal || i + 1 < runs.length) {
          console.error("After another test, use these commands from the repository root:");
          for (let j = terminal ? i + 1 : i; j < runs.length; j++)
            console.error("ox", argsFor(batch, j).map(quote).join(" "));
        }
        break;
      }
      const url = /^https:\/\/sageox\.ai\/[a-zA-Z0-9_./-]+$/.test(receipt.url) ? receipt.url : null;
      published.push(url);
      save(batch);
    }
    console.log(`${runs[i]} published: ${published[i] ?? "no report link returned, verify on the team page"}`);
  }
  console.log(`SageOx: ${published.length} of ${runs.length} published`);
  return code;
}
