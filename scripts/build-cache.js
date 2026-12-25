import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { aggregateJobs } from "../src/lib/job-sources.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDirectory = path.resolve(__dirname, "..");
const dataDirectory = path.join(rootDirectory, "data");
const cacheFile = path.join(dataDirectory, "jobs-cache.json");

function buildNextWeekdayRefreshTimestamp(fromDate) {
  const refreshHoursUtc = [0, 6, 12, 18];
  const candidate = new Date(fromDate);

  while (true) {
    const day = candidate.getUTCDay();
    const isWeekday = day >= 1 && day <= 5;

    if (isWeekday) {
      for (const hour of refreshHoursUtc) {
        const slot = new Date(
          Date.UTC(
            candidate.getUTCFullYear(),
            candidate.getUTCMonth(),
            candidate.getUTCDate(),
            hour,
            0,
            0,
            0
          )
        );

        if (slot.getTime() > fromDate.getTime()) {
          return slot.toISOString();
        }
      }
    }

    candidate.setUTCDate(candidate.getUTCDate() + 1);
    candidate.setUTCHours(0, 0, 0, 0);
  }
}

async function main() {
  await fs.mkdir(dataDirectory, { recursive: true });

  let previousHistory = {};
  let previousJobs = [];

  try {
    const cached = JSON.parse(await fs.readFile(cacheFile, "utf8"));
    previousHistory = cached.history ?? {};
    previousJobs = Array.isArray(cached.jobs) ? cached.jobs : [];
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }

  const snapshot = await aggregateJobs({ previousHistory, previousJobs });

  // Skydd mot halvtrasig hämtning: tappar vi mer än 40 % av en stor cache skrivs inget,
  // så att arbetsflödet inte committar en nästan tom lista.
  const previousCount = previousJobs.length;
  const nextCount = snapshot.jobs.length;
  if (previousCount >= 200 && nextCount < previousCount * 0.6) {
    console.error(`Bara ${nextCount} av ${previousCount} jobb hämtades – behåller förra cachen (${cacheFile}).`);
    process.exitCode = 1;
    return;
  }

  await fs.writeFile(
    cacheFile,
    JSON.stringify(
      {
        jobs: snapshot.jobs,
        sourceSummaries: snapshot.sourceSummaries,
        stats: snapshot.stats,
        history: snapshot.history,
        lastUpdated: snapshot.lastUpdated,
        nextScheduledRefreshAt: buildNextWeekdayRefreshTimestamp(new Date()),
        lastError: null,
      },
      null,
      2
    ),
    "utf8"
  );

  console.log(`Skrev ${snapshot.jobs.length} jobb till ${cacheFile}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
