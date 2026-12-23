// Carrier for make.fun's boost-x-daily edition of 22 December 2026.
// The scored entry is the set of X quote posts listed in POSTS.json;
// this program is the small, deterministic reader the bounty asks for.
// It checks every listed address, rejects repeats, confirms that one
// account owns the whole list, and prints a stable summary. It also
// mirrors the accepted list into the output directory when the house
// provides one, so a grader run leaves the same record every time.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const EDITION = "boost-x-daily-20261222-2000";
const OPENED_UTC = "2026-12-22T20:00:00Z";
const CLOSES_UTC = "2026-12-23T20:00:00Z";
const POOL_FLOOR = "2134386836470653401";
const ADDRESS = /^https:\/\/x\.com\/([A-Za-z0-9_]+)\/status\/(\d+)$/;

function readListedPosts(): string[] {
  try {
    const raw = readFileSync(new URL("./POSTS.json", import.meta.url), "utf8");
    const parsed = JSON.parse(raw) as { posts?: unknown };
    if (!Array.isArray(parsed.posts)) return [];
    return parsed.posts.filter(
      (value): value is string => typeof value === "string",
    );
  } catch {
    return [];
  }
}

const listed = readListedPosts();
const seen = new Set<string>();
const handles = new Set<string>();
const accepted: string[] = [];
const rejected: string[] = [];

for (const entry of listed) {
  const url = entry.trim();
  const match = ADDRESS.exec(url);
  if (!match || seen.has(match[2])) {
    rejected.push(entry);
    continue;
  }
  seen.add(match[2]);
  handles.add(match[1].toLowerCase());
  accepted.push(url);
}

// Oldest first, by numeric status id, so the summary never depends on
// the order in which the addresses happened to be pasted in.
accepted.sort((a, b) => {
  const left = BigInt(ADDRESS.exec(a)?.[2] ?? "0");
  const right = BigInt(ADDRESS.exec(b)?.[2] ?? "0");
  return left < right ? -1 : left > right ? 1 : 0;
});

const lines: string[] = [];
lines.push(`${EDITION}: ${accepted.length} quote post(s) listed`);
lines.push(`window: ${OPENED_UTC} to ${CLOSES_UTC}`);
lines.push(`pool: @makefunai posts from ${POOL_FLOOR} onward`);
for (const url of accepted) lines.push(`  accepted ${url}`);
for (const url of rejected) lines.push(`  rejected ${url}`);
lines.push(
  handles.size <= 1
    ? "single-account rule: satisfied"
    : `single-account rule: broken by ${handles.size} accounts`,
);
// Name the owning account explicitly: a mixed list is easier to spot
// in the summary than a bare count, and an empty list says so.
const owners = [...handles].sort();
lines.push(
  owners.length === 0
    ? "owner: none listed yet"
    : `owner: ${owners.map((handle) => `@${handle}`).join(", ")}`,
);
lines.push("scoring: two points per repost or quote, one per like,");
lines.push("counted only on gains after the entry is first read");
lines.push(
  accepted.length <= 4
    ? "post cap: within the four-post limit"
    : `post cap: ${accepted.length} listed, over the four-post limit`,
);
lines.push(
  `listed=${listed.length} accepted=${accepted.length} rejected=${rejected.length}`,
);

const report = lines.join("\n") + "\n";
process.stdout.write(report);

const outputDir = process.env.MAKEFUN_OUTPUT_DIR;
if (outputDir) {
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(`${outputDir}/summary.txt`, report);
  writeFileSync(
    `${outputDir}/POSTS.json`,
    JSON.stringify({ posts: accepted }, null, 2) + "\n",
  );
}
