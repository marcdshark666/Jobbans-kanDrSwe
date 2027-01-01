import express from "express";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import { fileURLToPath } from "node:url";

import { aggregateJobs, refreshIntervalMs } from "./src/lib/job-sources.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT || 3000);
const dataDirectory = path.join(__dirname, "data");
const cacheFile = path.join(dataDirectory, "jobs-cache.json");
const subscribersFile = path.join(dataDirectory, "subscribers.local.json");

// Vercel och andra serverless-plattformar har skrivskyddat filsystem utanför /tmp.
// Paketerade filer läses från projektmappen, allt som skrivs hamnar i /tmp.
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const writableDataDirectory = isServerless
  ? path.join(os.tmpdir(), "jobbans-data")
  : dataDirectory;
const writableCacheFile = path.join(writableDataDirectory, "jobs-cache.json");
const writableSubscribersFile = path.join(writableDataDirectory, "subscribers.local.json");

const state = {
  jobs: [],
  sourceSummaries: [],
  stats: {},
  history: {},
  lastUpdated: null,
  nextScheduledRefreshAt: null,
  lastError: null,
  isRefreshing: false,
};

const subscriptionState = {
  subscribers: [],
  updatedAt: null,
};

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Bara jobbcachen får serveras ur data/ - mappen innehåller även
// subscribers.local.json med e-postadresser och avregistreringsnycklar.
app.get("/data/jobs-cache.json", async (_req, res) => {
  for (const candidate of new Set([writableCacheFile, cacheFile])) {
    try {
      await fs.access(candidate);
      res.sendFile(candidate, { headers: { "cache-control": "no-cache" } });
      return;
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Kunde inte läsa " + candidate + ":", error.message);
      }
    }
  }

  res.status(404).json({ error: "Jobbcachen finns inte ännu." });
});
app.use("/data", (_req, res) => {
  res.status(404).json({ error: "Hittades inte" });
});

function escapeHtml(value = "") {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Endast http/https-länkar får hamna i mail (inga javascript:- eller data:-länkar).
function safeHttpUrl(value = "") {
  try {
    const url = new URL(String(value ?? ""));
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

// Enkel minnesbaserad begränsning per IP. Räcker för en instans; på Vercel
// gäller den per varm instans, vilket ändå bromsar upprepade anrop.
const rateLimitBuckets = new Map();

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim();
  return forwarded || req.ip || req.socket?.remoteAddress || "okänd";
}

function rateLimit({ name, max, windowMs }) {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}|${clientIp(req)}`;
    const recent = (rateLimitBuckets.get(key) ?? []).filter((timestamp) => now - timestamp < windowMs);

    if (recent.length >= max) {
      rateLimitBuckets.set(key, recent);
      res.set("retry-after", String(Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000))));
      res.status(429).json({ error: "För många förfrågningar. Vänta en stund och försök igen." });
      return;
    }

    recent.push(now);
    rateLimitBuckets.set(key, recent);

    if (rateLimitBuckets.size > 5000) {
      for (const [bucketKey, timestamps] of rateLimitBuckets) {
        if (!timestamps.some((timestamp) => now - timestamp < windowMs)) {
          rateLimitBuckets.delete(bucketKey);
        }
      }
    }

    next();
  };
}

const tenMinutesMs = 10 * 60 * 1000;
const refreshLimiter = rateLimit({ name: "refresh", max: 5, windowMs: tenMinutesMs });
const subscriptionLimiter = rateLimit({ name: "subscriptions", max: 5, windowMs: tenMinutesMs });
const subscriptionTestLimiter = rateLimit({ name: "subscriptions-test", max: 5, windowMs: tenMinutesMs });
// "Intresserad"-mejl till en själv. Bara jobb som finns i cachen kan skickas, och högst 20 per 10 min.
const interestLimiter = rateLimit({ name: "interest", max: 20, windowMs: tenMinutesMs });
// Google Maps-anrop kan kosta pengar.
const commuteLimiter = rateLimit({ name: "commute", max: 30, windowMs: tenMinutesMs });

async function ensureDataDirectory() {
  try {
    await fs.mkdir(writableDataDirectory, { recursive: true });
  } catch (error) {
    if (!isServerless) {
      throw error;
    }
    console.error("Kunde inte skapa " + writableDataDirectory + ":", error.message);
  }
}

async function readFirstExisting(candidates) {
  for (const candidate of candidates) {
    try {
      return await fs.readFile(candidate, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
  }

  const missing = new Error("Ingen av filerna finns: " + candidates.join(", "));
  missing.code = "ENOENT";
  throw missing;
}

// Skriver till en temporär fil och byter sedan namn, så att en avbruten
// skrivning aldrig lämnar en halv JSON-fil efter sig.
async function writeIfPossible(file, contents) {
  const temporaryFile = `${file}.tmp`;
  try {
    await fs.writeFile(temporaryFile, contents, "utf8");
    await fs.rename(temporaryFile, file);
    return true;
  } catch (error) {
    console.error("Kunde inte skriva " + file + ":", error.message);
    try {
      await fs.rm(temporaryFile, { force: true });
    } catch (cleanupError) {
      console.error("Kunde inte ta bort " + temporaryFile + ":", cleanupError.message);
    }
    return false;
  }
}

function normalizeEmail(email = "") {
  return String(email).trim().toLowerCase();
}

function looksLikeEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

function normalizeProfileId(value = "") {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

function toDate(value) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function normalizeIntervalSettings(settings = {}) {
  const rawFrequencyHours = Number(settings.frequencyHours ?? 6);
  const explicitUnit = settings.intervalUnit === "days" ? "days" : settings.intervalUnit === "hours" ? "hours" : "";

  let intervalUnit = explicitUnit;
  let intervalValue = Number(settings.intervalValue);

  if (!Number.isFinite(intervalValue) || intervalValue <= 0) {
    if (!intervalUnit) {
      intervalUnit = rawFrequencyHours >= 24 && rawFrequencyHours % 24 === 0 ? "days" : "hours";
    }

    intervalValue =
      intervalUnit === "days"
        ? Math.max(1, Math.round(rawFrequencyHours / 24 || 1))
        : Math.max(1, Math.round(rawFrequencyHours || 6));
  }

  if (!intervalUnit) {
    intervalUnit = rawFrequencyHours >= 24 && rawFrequencyHours % 24 === 0 ? "days" : "hours";
  }

  const maximum = intervalUnit === "days" ? 90 : 720;
  intervalValue = Math.min(maximum, Math.max(1, Math.round(intervalValue)));

  return {
    intervalUnit,
    intervalValue,
    frequencyHours: intervalUnit === "days" ? intervalValue * 24 : intervalValue,
  };
}

function createNotificationSettings(settings = {}) {
  const interval = normalizeIntervalSettings(settings);
  const templates = Array.isArray(settings.templates)
    ? settings.templates.slice(0, 25)
    : [];
  const categories = Array.isArray(settings.categories)
    ? settings.categories.slice(0, 12)
    : ["Underläkare", "BT-läkare", "ST-läkare", "Legitimerad läkare", "Specialist"];
  return {
    enabled: Boolean(settings.enabled),
    intervalUnit: interval.intervalUnit,
    intervalValue: interval.intervalValue,
    frequencyHours: interval.frequencyHours,
    templates: templates.length ? templates : ["stockholm", "uppsala", "hela-sverige"],
    categories: categories.length
      ? categories
      : ["Underläkare", "BT-läkare", "ST-läkare", "Legitimerad läkare", "Specialist"],
  };
}

function buildUnsubscribeToken() {
  return crypto.randomBytes(18).toString("hex");
}

function buildGoogleMapsLink({ origin, destination, modeId }) {
  const url = new URL("https://www.google.com/maps/dir/");
  url.searchParams.set("api", "1");
  url.searchParams.set("origin", origin);
  url.searchParams.set("destination", destination);

  if (modeId === "driving") {
    url.searchParams.set("travelmode", "driving");
  } else if (modeId === "bicycling") {
    url.searchParams.set("travelmode", "bicycling");
  } else {
    url.searchParams.set("travelmode", "transit");
  }

  return url.toString();
}

function formatDuration(seconds = 0) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  return `${minutes} min`;
}

function estimateVisualWidth(seconds = 0) {
  if (!seconds) {
    return 34;
  }

  const minutes = Math.max(10, Math.round(seconds / 60));
  return Math.max(18, Math.min(100, Math.round((minutes / 180) * 100)));
}

function buildFallbackCommuteResults(origin, destination) {
  return [
    {
      id: "driving",
      label: "Bil",
      pill: "Bil",
      durationText: "Beräknas i Google Maps",
      distanceText: "Öppna länk för exakt restid",
      note: "Google Maps öppnas med biltrafik och aktuell vardagstrafik för den valda tiden.",
      link: buildGoogleMapsLink({ origin, destination, modeId: "driving" }),
      visualWidth: 34,
    },
    {
      id: "bus",
      label: "Buss",
      pill: "Kollektivt",
      durationText: "Beräknas i Google Maps",
      distanceText: "Öppna länk för exakt restid",
      note: "Google Maps öppnas i kollektivtrafikläge. Buss och byten räknas där.",
      link: buildGoogleMapsLink({ origin, destination, modeId: "bus" }),
      visualWidth: 34,
    },
    {
      id: "rail",
      label: "Tåg",
      pill: "Kollektivt",
      durationText: "Beräknas i Google Maps",
      distanceText: "Öppna länk för exakt restid",
      note: "Google Maps öppnas i kollektivtrafikläge. Tåg och byten räknas där.",
      link: buildGoogleMapsLink({ origin, destination, modeId: "rail" }),
      visualWidth: 34,
    },
    {
      id: "bicycling",
      label: "Cykel",
      pill: "Cykel",
      durationText: "Beräknas i Google Maps",
      distanceText: "Öppna länk för exakt restid",
      note: "Google Maps öppnas i cykelläge så att du snabbt kan jämföra med andra alternativ.",
      link: buildGoogleMapsLink({ origin, destination, modeId: "bicycling" }),
      visualWidth: 34,
    },
  ];
}

async function loadSubscriptions() {
  await ensureDataDirectory();

  try {
    const stored = JSON.parse(
      await readFirstExisting([writableSubscribersFile, subscribersFile])
    );
    subscriptionState.subscribers = Array.isArray(stored.subscribers)
      ? stored.subscribers
          .map((subscriber) => normalizeSubscriber(subscriber))
          .filter((subscriber) => looksLikeEmail(subscriber.email))
      : [];
    subscriptionState.updatedAt = stored.updatedAt ?? null;
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Kunde inte läsa lokal prenumerationsfil:", error);
    }
  }
}

async function persistSubscriptions() {
  await ensureDataDirectory();
  await writeIfPossible(
    writableSubscribersFile,
    JSON.stringify(
      {
        subscribers: subscriptionState.subscribers,
        updatedAt: new Date().toISOString(),
      },
      null,
      2
    )
  );
}

function normalizeSubscriber(entry = {}) {
  const normalizedEmail = normalizeEmail(entry.email);
  const profileId = normalizeProfileId(entry.profileId || normalizedEmail);
  const now = new Date().toISOString();

  return {
    email: normalizedEmail,
    profileId,
    profileName: String(entry.profileName || profileId || normalizedEmail || "profil").trim(),
    notifications: createNotificationSettings(entry.notifications),
    unsubscribeToken: entry.unsubscribeToken || buildUnsubscribeToken(),
    createdAt: entry.createdAt ?? now,
    updatedAt: entry.updatedAt ?? now,
    confirmedAt: entry.confirmedAt ?? null,
    lastCheckedAt: entry.lastCheckedAt ?? null,
    lastEmailedAt: entry.lastEmailedAt ?? null,
    lastTestedAt: entry.lastTestedAt ?? null,
    unsubscribedAt: entry.unsubscribedAt ?? null,
  };
}

// E-postadressen är prenumerationens nyckel. Profil-id räcker aldrig ensamt,
// annars kan vem som helst med någon annans profil-id byta deras adress.
function findSubscriptionIndex({ profileId = "", email = "", requireProfileMatch = false } = {}) {
  const normalizedProfileId = normalizeProfileId(profileId);
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedEmail) {
    return -1;
  }

  if (normalizedProfileId) {
    const exact = subscriptionState.subscribers.findIndex(
      (subscriber) =>
        subscriber.profileId === normalizedProfileId && normalizeEmail(subscriber.email) === normalizedEmail
    );
    if (exact >= 0 || requireProfileMatch) {
      return exact;
    }
  } else if (requireProfileMatch) {
    return -1;
  }

  return subscriptionState.subscribers.findIndex(
    (subscriber) => normalizeEmail(subscriber.email) === normalizedEmail
  );
}

function findSubscription(criteria = {}) {
  const index = findSubscriptionIndex(criteria);
  return index >= 0 ? subscriptionState.subscribers[index] : null;
}

// Det som får skickas till webbläsaren: aldrig avregistreringsnyckeln.
function publicSubscriber(subscriber) {
  if (!subscriber) {
    return null;
  }

  return {
    email: subscriber.email,
    profileId: subscriber.profileId,
    profileName: subscriber.profileName,
    notifications: subscriber.notifications,
    createdAt: subscriber.createdAt,
    updatedAt: subscriber.updatedAt,
    confirmedAt: subscriber.confirmedAt,
    lastCheckedAt: subscriber.lastCheckedAt,
    lastEmailedAt: subscriber.lastEmailedAt,
    lastTestedAt: subscriber.lastTestedAt,
    unsubscribedAt: subscriber.unsubscribedAt,
  };
}

function upsertSubscription({ email, notifications, profileId = "", profileName = "" }) {
  const normalizedEmail = normalizeEmail(email);
  const now = new Date().toISOString();
  const normalizedProfileId = normalizeProfileId(profileId || normalizedEmail);
  // Uppdatera bara en befintlig post med samma e-postadress (helst samma profil).
  // En annan profils post med annan adress rörs aldrig - då skapas en ny post.
  const existingIndex = findSubscriptionIndex({
    profileId: normalizedProfileId,
    email: normalizedEmail,
  });
  const notificationSettings = createNotificationSettings(notifications);

  if (existingIndex >= 0) {
    subscriptionState.subscribers[existingIndex] = normalizeSubscriber({
      ...subscriptionState.subscribers[existingIndex],
      email: subscriptionState.subscribers[existingIndex].email,
      profileId: normalizedProfileId,
      profileName: profileName || subscriptionState.subscribers[existingIndex].profileName || normalizedProfileId,
      notifications: notificationSettings,
      confirmedAt: subscriptionState.subscribers[existingIndex].confirmedAt ?? now,
      updatedAt: now,
      unsubscribedAt: notificationSettings.enabled ? null : subscriptionState.subscribers[existingIndex].unsubscribedAt,
    });

    return subscriptionState.subscribers[existingIndex];
  }

  const subscriber = normalizeSubscriber({
    email: normalizedEmail,
    profileId: normalizedProfileId,
    profileName: profileName || normalizedProfileId || normalizedEmail,
    notifications: notificationSettings,
    createdAt: now,
    updatedAt: now,
    confirmedAt: now,
  });

  subscriptionState.subscribers.push(subscriber);
  return subscriber;
}

// Kräver både e-post och profil-id, eller avregistreringsnyckeln.
function removeSubscription({ profileId = "", email = "", token = "" } = {}) {
  const index = token
    ? subscriptionState.subscribers.findIndex((subscriber) => subscriber.unsubscribeToken === token)
    : findSubscriptionIndex({ profileId, email, requireProfileMatch: true });
  if (index < 0) {
    return null;
  }

  const [removed] = subscriptionState.subscribers.splice(index, 1);
  return removed ?? null;
}

function unsubscribeByToken(token = "") {
  const subscriber = subscriptionState.subscribers.find((entry) => entry.unsubscribeToken === token);
  if (!subscriber) {
    return null;
  }

  subscriber.notifications = {
    ...subscriber.notifications,
    enabled: false,
  };
  subscriber.unsubscribedAt = new Date().toISOString();
  subscriber.updatedAt = new Date().toISOString();
  return subscriber;
}

async function persistCache() {
  await ensureDataDirectory();
  await writeIfPossible(
    writableCacheFile,
    JSON.stringify(
      {
        jobs: state.jobs,
        sourceSummaries: state.sourceSummaries,
        stats: state.stats,
        history: state.history,
        lastUpdated: state.lastUpdated,
        nextScheduledRefreshAt: state.nextScheduledRefreshAt,
        lastError: state.lastError,
      },
      null,
      2
    )
  );
}

async function loadCache() {
  await ensureDataDirectory();

  // Är den skrivbara cachen trasig (t.ex. avbruten skrivning) provas nästa fil.
  for (const candidate of new Set([writableCacheFile, cacheFile])) {
    try {
      const cached = JSON.parse(await fs.readFile(candidate, "utf8"));
      Object.assign(state, {
        jobs: cached.jobs ?? [],
        sourceSummaries: cached.sourceSummaries ?? [],
        stats: cached.stats ?? {},
        history: cached.history ?? {},
        lastUpdated: cached.lastUpdated ?? null,
        nextScheduledRefreshAt: cached.nextScheduledRefreshAt ?? null,
        lastError: cached.lastError ?? null,
      });
      return;
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error("Kunde inte läsa cachefil " + candidate + ":", error.message);
      }
    }
  }
}

function buildNextRefreshTimestamp(fromDate = new Date()) {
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

async function fetchGoogleCommuteResults({ origin, destination, departureAt }) {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return {
      results: buildFallbackCommuteResults(origin, destination),
      message:
        "Google Maps-nyckel saknas på servern. Därför visas färdiga länkar men inte exakta restider ännu.",
    };
  }

  const departureTime = Math.floor((toDate(departureAt) ?? new Date()).getTime() / 1000);
  const definitions = [
    { id: "driving", label: "Bil", pill: "Bil", mode: "driving" },
    { id: "bus", label: "Buss", pill: "Kollektivt", mode: "transit", transitMode: "bus" },
    { id: "rail", label: "Tåg", pill: "Kollektivt", mode: "transit", transitMode: "rail" },
    { id: "bicycling", label: "Cykel", pill: "Cykel", mode: "bicycling" },
  ];

  const results = await Promise.all(
    definitions.map(async (definition) => {
      const url = new URL("https://maps.googleapis.com/maps/api/directions/json");
      url.searchParams.set("origin", origin);
      url.searchParams.set("destination", destination);
      url.searchParams.set("mode", definition.mode);
      url.searchParams.set("language", "sv");
      url.searchParams.set("region", "se");
      url.searchParams.set("key", apiKey);

      if (definition.mode !== "bicycling") {
        url.searchParams.set("departure_time", String(departureTime));
      }

      if (definition.transitMode) {
        url.searchParams.set("transit_mode", definition.transitMode);
      }

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Google Maps HTTP ${response.status}`);
      }

      const payload = await response.json();
      const leg = payload.routes?.[0]?.legs?.[0];

      if (!leg) {
        return {
          id: definition.id,
          label: definition.label,
          pill: definition.pill,
          durationText: "Ingen rutt hittades",
          distanceText: "Kontrollera adressen",
          note: "Google Maps kunde inte hitta en tydlig rutt för den här kombinationen ännu.",
          link: buildGoogleMapsLink({ origin, destination, modeId: definition.id }),
          visualWidth: 20,
        };
      }

      const durationSeconds = leg.duration_in_traffic?.value ?? leg.duration?.value ?? 0;
      const distanceText = leg.distance?.text ?? "Okänd distans";
      const summary = payload.routes?.[0]?.summary;

      return {
        id: definition.id,
        label: definition.label,
        pill: definition.pill,
        durationText: formatDuration(durationSeconds),
        distanceText,
        note: summary
          ? `Google Maps föreslår rutten via ${summary}.`
          : "Beräknat utifrån vald avresetid och aktuell ruttlogik i Google Maps.",
        link: buildGoogleMapsLink({ origin, destination, modeId: definition.id }),
        visualWidth: estimateVisualWidth(durationSeconds),
      };
    })
  );

  return {
    results,
    message: "Restider hämtade från Google Maps och klara att jämföra.",
  };
}

function matchesTemplatePreference(job, templates = []) {
  if (!templates.length) {
    return true;
  }

  if (templates.includes("hela-sverige")) {
    return true;
  }

  if (templates.includes("stockholm") && job.stockholmMatch) {
    return true;
  }

  if (templates.includes("uppsala") && job.uppsalaMatch) {
    return true;
  }

  if (job.region && templates.includes(`region:${job.region}`)) {
    return true;
  }

  return false;
}

function getUniqueJobsForNotifications(jobs = []) {
  const grouped = new Map();

  jobs.forEach((job) => {
    const key = job.historyKey || job.duplicateHintKey || job.id;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        ...job,
        sourceNames: [job.sourceName].filter(Boolean),
      });
      return;
    }

    existing.sourceNames = Array.from(new Set([...existing.sourceNames, job.sourceName].filter(Boolean)));
    if (!existing.employer && job.employer) {
      existing.employer = job.employer;
    }
    if (!existing.startInfo && job.startInfo) {
      existing.startInfo = job.startInfo;
    }
  });

  return Array.from(grouped.values());
}

function buildUnsubscribeLink(subscriber, baseUrl) {
  const base = safeHttpUrl(baseUrl);
  return base
    ? `${base.replace(/\/$/, "")}/unsubscribe?token=${encodeURIComponent(subscriber.unsubscribeToken)}`
    : "";
}

function buildNotificationEmailHtml(subscriber, jobsForSubscriber, baseUrl) {
  const unsubscribeLink = buildUnsubscribeLink(subscriber, baseUrl);

  const items = jobsForSubscriber
    .map((job) => {
      const jobLink = safeHttpUrl(job.link);
      return `
        <li style="margin:0 0 18px;padding:0;list-style:none;">
          <div style="padding:16px;border:1px solid #d8e6ee;border-radius:16px;background:#ffffff;">
            <strong style="display:block;font-size:16px;color:#10212b;">${escapeHtml(job.title)}</strong>
            <span style="display:block;margin-top:6px;color:#45606c;font-size:13px;">
              ${escapeHtml(job.category)} · ${escapeHtml(job.roleLabel ?? "Läkare")} · ${escapeHtml(job.employer || "Arbetsgivare ej angiven")}
            </span>
            <span style="display:block;margin-top:4px;color:#45606c;font-size:13px;">
              ${escapeHtml(job.location || "Okänd ort")} · ${escapeHtml(job.sourceNames?.join(", ") || job.sourceName || "Okänd källa")}
            </span>
            <p style="margin:10px 0 0;color:#2d4754;font-size:14px;line-height:1.6;">
              ${escapeHtml(job.roleSummary || "Ny matchande annons upptäckt.")}
            </p>
            ${
              jobLink
                ? `<a href="${escapeHtml(jobLink)}" style="display:inline-block;margin-top:12px;color:#0f7c8c;text-decoration:none;font-weight:700;">
              Öppna annons
            </a>`
                : ""
            }
          </div>
        </li>
      `;
    })
    .join("");

  return `
    <div style="font-family:Arial,sans-serif;background:#f4f8fb;padding:24px;color:#10212b;">
      <div style="max-width:760px;margin:0 auto;">
        <h1 style="margin:0 0 8px;font-size:28px;">Nya läkarjobb matchar ditt konto</h1>
        <p style="margin:0 0 18px;line-height:1.6;color:#45606c;">
          Hej. Här är ${jobsForSubscriber.length} nya annons${jobsForSubscriber.length === 1 ? "" : "er"} som matchar dina val för ${escapeHtml(subscriber.email)}.
        </p>
        <ul style="margin:0;padding:0;">${items}</ul>
        ${
          unsubscribeLink
            ? `<p style="margin-top:18px;color:#45606c;font-size:13px;line-height:1.6;">
                 Vill du inte ha fler notiser? <a href="${escapeHtml(unsubscribeLink)}" style="color:#0f7c8c;">Avregistrera dig här</a>.
               </p>`
            : ""
        }
      </div>
    </div>
  `;
}

function buildSubscriptionWelcomeEmailHtml(subscriber, baseUrl) {
  const unsubscribeLink = buildUnsubscribeLink(subscriber, baseUrl);
  const templates = subscriber.notifications.templates ?? [];
  const categories = subscriber.notifications.categories ?? [];

  return `
    <div style="font-family:Arial,sans-serif;background:#f4f8fb;padding:24px;color:#10212b;">
      <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #d8e6ee;border-radius:20px;padding:24px;">
        <h1 style="margin:0 0 10px;font-size:28px;">Din prenumeration är nu kopplad</h1>
        <p style="margin:0 0 14px;line-height:1.7;color:#45606c;">
          Profilen <strong>${escapeHtml(subscriber.profileName)}</strong> skickar nu jobbnotiser till <strong>${escapeHtml(subscriber.email)}</strong>.
        </p>
        <p style="margin:0 0 14px;line-height:1.7;color:#45606c;">
          Intervall: var ${escapeHtml(subscriber.notifications.intervalValue)} ${subscriber.notifications.intervalUnit === "days" ? "dag" : "timme"}${subscriber.notifications.intervalValue === 1 ? "" : "r"}.
        </p>
        <p style="margin:0 0 14px;line-height:1.7;color:#45606c;">
          Områden: ${templates.length ? escapeHtml(templates.join(", ")) : "alla"}.
          Roller: ${categories.length ? escapeHtml(categories.join(", ")) : "alla"}.
        </p>
        ${
          unsubscribeLink
            ? `<p style="margin:18px 0 0;color:#45606c;font-size:13px;line-height:1.6;">
                 Vill du koppla bort notiserna? <a href="${escapeHtml(unsubscribeLink)}" style="color:#0f7c8c;">Avregistrera dig här</a>.
               </p>`
            : ""
        }
      </div>
    </div>
  `;
}

function buildSubscriptionTestEmailHtml(subscriber, baseUrl) {
  const unsubscribeLink = buildUnsubscribeLink(subscriber, baseUrl);

  return `
    <div style="font-family:Arial,sans-serif;background:#f4f8fb;padding:24px;color:#10212b;">
      <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #d8e6ee;border-radius:20px;padding:24px;">
        <h1 style="margin:0 0 10px;font-size:28px;">Testmail från Läkarjobb Radar</h1>
        <p style="margin:0 0 14px;line-height:1.7;color:#45606c;">
          Det här mailet bekräftar att prenumerationen för <strong>${escapeHtml(subscriber.profileName)}</strong> kan nå <strong>${escapeHtml(subscriber.email)}</strong>.
        </p>
        <p style="margin:0 0 14px;line-height:1.7;color:#45606c;">
          Nästa riktiga utskick kommer när nya annonser matchar dina val.
        </p>
        ${
          unsubscribeLink
            ? `<p style="margin:18px 0 0;color:#45606c;font-size:13px;line-height:1.6;">
                 Vill du koppla bort notiserna? <a href="${escapeHtml(unsubscribeLink)}" style="color:#0f7c8c;">Avregistrera dig här</a>.
               </p>`
            : ""
        }
      </div>
    </div>
  `;
}

async function sendEmailMessage({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.EMAIL_FROM;

  if (!apiKey || !fromAddress) {
    return { sent: false, reason: "not-configured" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      html,
    }),
  });

  return {
    sent: response.ok,
    reason: response.ok ? "ok" : `http-${response.status}`,
  };
}

async function sendSubscriptionWelcomeEmail(subscriber) {
  const baseUrl = process.env.APP_BASE_URL || `http://localhost:${port}`;
  const result = await sendEmailMessage({
    to: subscriber.email,
    subject: `Prenumerationen är kopplad för ${subscriber.profileName}`,
    html: buildSubscriptionWelcomeEmailHtml(subscriber, baseUrl),
  });

  if (result.sent) {
    const now = new Date().toISOString();
    subscriber.confirmedAt = now;
    subscriber.updatedAt = now;
  }

  return result;
}

async function sendSubscriptionTestEmail(subscriber) {
  const baseUrl = process.env.APP_BASE_URL || `http://localhost:${port}`;
  const result = await sendEmailMessage({
    to: subscriber.email,
    subject: `Testmail från Läkarjobb Radar för ${subscriber.profileName}`,
    html: buildSubscriptionTestEmailHtml(subscriber, baseUrl),
  });

  if (result.sent) {
    const now = new Date().toISOString();
    subscriber.lastTestedAt = now;
    subscriber.updatedAt = now;
  }

  return result;
}

async function sendEmailNotifications(jobs = []) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !subscriptionState.subscribers.length) {
    return;
  }

  const baseUrl = process.env.APP_BASE_URL || `http://localhost:${port}`;
  const uniqueJobs = getUniqueJobsForNotifications(jobs);
  const now = new Date();

  try {
    for (const subscriber of subscriptionState.subscribers) {
      if (!subscriber.notifications?.enabled || subscriber.unsubscribedAt) {
        continue;
      }

      try {
        const lastCheckedAt = toDate(subscriber.lastCheckedAt) ?? toDate(subscriber.confirmedAt) ?? new Date(0);
        const lastEmailedAt = toDate(subscriber.lastEmailedAt);
        const minimumGapMs = (subscriber.notifications.frequencyHours ?? 6) * 60 * 60 * 1000;

        if (lastEmailedAt && now.getTime() - lastEmailedAt.getTime() < minimumGapMs) {
          continue;
        }

        const relevantJobs = uniqueJobs.filter((job) => {
          const discoveredAt = toDate(job.firstSeenAt) ?? toDate(job.detectedAt) ?? toDate(job.lastUpdated);
          if (!discoveredAt || discoveredAt.getTime() <= lastCheckedAt.getTime()) {
            return false;
          }

          if (!matchesTemplatePreference(job, subscriber.notifications.templates ?? [])) {
            return false;
          }

          const selectedCategories = subscriber.notifications.categories ?? [];
          return selectedCategories.length === 0 || selectedCategories.includes(job.category);
        });

        if (!relevantJobs.length) {
          // Inget att missa - flytta fram kontrollpunkten.
          subscriber.lastCheckedAt = now.toISOString();
          continue;
        }

        const response = await sendEmailMessage({
          to: subscriber.email,
          subject: `${relevantJobs.length} nya läkarjobb matchar dina filter`,
          html: buildNotificationEmailHtml(subscriber, relevantJobs, baseUrl),
        });

        // Misslyckas utskicket ligger kontrollpunkten kvar, så jobben skickas nästa gång.
        if (response.sent) {
          subscriber.lastCheckedAt = now.toISOString();
          subscriber.lastEmailedAt = now.toISOString();
          subscriber.updatedAt = now.toISOString();
        } else {
          console.error(`Jobbnotis till en prenumerant misslyckades: ${response.reason}`);
        }
      } catch (error) {
        console.error("Jobbnotis till en prenumerant misslyckades:", error instanceof Error ? error.message : error);
      }
    }
  } finally {
    await persistSubscriptions();
  }
}

function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

// Hittar jobbet i serverns egen cache. Mejlet byggs bara av cachens data, aldrig av text från
// webbläsaren, så endpointen kan inte användas för att skicka godtyckligt innehåll.
function findCachedJob(jobIds = []) {
  // Ordningen spelar roll: webbläsaren skickar huvudannonsen först.
  const wanted = (Array.isArray(jobIds) ? jobIds : [jobIds])
    .slice(0, 20)
    .map((value) => String(value ?? "").trim())
    .filter((value) => value && value.length <= 200);
  if (!wanted.length) {
    return null;
  }

  const byId = new Map(state.jobs.map((job) => [job.id, job]));
  for (const id of wanted) {
    if (byId.has(id)) {
      return byId.get(id);
    }
  }
  return null;
}

function buildInterestEmailHtml(job, baseUrl) {
  const jobLink = safeHttpUrl(job.link);
  const siteLink = safeHttpUrl(baseUrl);
  const rows = [
    ["Arbetsgivare", job.employer],
    ["Ort", job.location],
    ["Kategori", job.category],
    ["Sista ansökningsdag", job.applicationDeadline || "Ej angiven"],
  ].filter(([, value]) => String(value ?? "").trim());

  return `
    <div style="font-family:Arial,sans-serif;background:#f6f6f3;padding:24px;color:#1b2430;">
      <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #dcdcd6;border-radius:8px;padding:24px;">
        <p style="margin:0 0 6px;font-size:13px;color:#5b6670;">Du markerade jobbet som intressant i Läkarjobb Radar</p>
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#1d4f7c;">${escapeHtml(job.title)}</h1>
        <table style="border-collapse:collapse;margin:0 0 18px;font-size:14px;">
          ${rows
            .map(
              ([label, value]) =>
                `<tr><td style="padding:3px 16px 3px 0;color:#5b6670;">${escapeHtml(label)}</td><td style="padding:3px 0;">${escapeHtml(value)}</td></tr>`
            )
            .join("")}
        </table>
        ${
          jobLink
            ? `<p style="margin:0 0 18px;"><a href="${escapeHtml(jobLink)}" style="display:inline-block;background:#1d4f7c;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:4px;font-weight:bold;">Öppna annonsen</a></p>
               <p style="margin:0 0 18px;font-size:13px;color:#5b6670;word-break:break-all;">${escapeHtml(jobLink)}</p>`
            : ""
        }
        ${
          siteLink
            ? `<p style="margin:0;font-size:13px;color:#5b6670;">Jobbet ligger under Intresserad och Bokmärken i ditt konto på <a href="${escapeHtml(siteLink)}" style="color:#1d4f7c;">Läkarjobb Radar</a>.</p>`
            : ""
        }
      </div>
    </div>
  `;
}

function payload() {
  return {
    jobs: state.jobs,
    sourceSummaries: state.sourceSummaries,
    stats: state.stats,
    lastUpdated: state.lastUpdated,
    nextScheduledRefreshAt: state.nextScheduledRefreshAt,
    lastError: state.lastError,
    isRefreshing: state.isRefreshing,
    emailConfigured: isEmailConfigured(),
  };
}

async function refreshJobs({ reason = "manual" } = {}) {
  if (state.isRefreshing) {
    return { ...payload(), isRefreshing: true };
  }

  state.isRefreshing = true;
  state.lastError = null;
  let thrownError = null;

  try {
    const previousCount = state.jobs.length;
    const nextSnapshot = await aggregateJobs({ previousHistory: state.history, previousJobs: state.jobs });
    const nextCount = nextSnapshot.jobs.length;

    // Skydd mot halvtrasig hämtning: tappar vi mer än 40 % av en stor cache behålls den gamla.
    if (previousCount >= 200 && nextCount < previousCount * 0.6) {
      state.lastError = `Bara ${nextCount} av ${previousCount} jobb hämtades – behåller förra cachen`;
      console.error(`[refresh:${reason}] ${state.lastError}`);
      await persistCache();
    } else {
      state.jobs = nextSnapshot.jobs;
      state.sourceSummaries = nextSnapshot.sourceSummaries;
      state.stats = nextSnapshot.stats;
      state.history = nextSnapshot.history;
      state.lastUpdated = nextSnapshot.lastUpdated;
      state.nextScheduledRefreshAt = buildNextRefreshTimestamp();

      await persistCache();
      await sendEmailNotifications(state.jobs);

      console.log(
        `[refresh:${reason}] ${state.jobs.length} jobb hämtade från ${state.sourceSummaries.length} källor`
      );
    }
  } catch (error) {
    state.lastError = error instanceof Error ? error.message : String(error);
    await persistCache();
    thrownError = error;
  } finally {
    state.isRefreshing = false;
  }

  if (thrownError) {
    throw thrownError;
  }

  return payload();
}

app.get("/api/jobs", (req, res, next) => (req.query.refresh === "1" ? refreshLimiter(req, res, next) : next()), async (req, res) => {
  try {
    if (req.query.refresh === "1") {
      await refreshJobs({ reason: "query" });
    }

    res.json(payload());
  } catch (error) {
    res.status(500).json({
      ...payload(),
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});

app.post("/api/refresh", refreshLimiter, async (_req, res) => {
  try {
    const refreshed = await refreshJobs({ reason: "button" });
    res.json(refreshed);
  } catch (error) {
    res.status(500).json({
      ...payload(),
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});

app.get("/api/status", (_req, res) => {
  res.json(payload());
});

app.get("/api/subscriptions", (req, res) => {
  const profileId = String(req.query.profileId ?? "");
  // Med profil-id måste både profil och e-post stämma; utan e-post svarar vi aldrig med en adress.
  const subscription = findSubscription({
    profileId,
    email: String(req.query.email ?? ""),
    requireProfileMatch: Boolean(normalizeProfileId(profileId)),
  });

  res.json({ subscription: publicSubscriber(subscription) });
});

app.post("/api/subscriptions", subscriptionLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!looksLikeEmail(email)) {
      res.status(400).json({ error: "Ogiltig e-postadress" });
      return;
    }

    const subscription = upsertSubscription({
      email,
      profileId: String(req.body?.profileId ?? ""),
      profileName: String(req.body?.profileName ?? ""),
      notifications: req.body?.notifications ?? {},
    });
    await persistSubscriptions();

    const welcomeRequested = req.body?.sendWelcome !== false;
    let welcomeResult = { sent: false, reason: "skipped" };
    if (welcomeRequested) {
      welcomeResult = await sendSubscriptionWelcomeEmail(subscription);
      await persistSubscriptions();
    }

    const message = welcomeResult.sent
      ? `E-postnotiser är sparade för ${subscription.email}. Ett bekräftelsemail har skickats.`
      : `E-postnotiser är sparade för ${subscription.email}.`;

    res.json({
      message,
      subscription: publicSubscriber(subscription),
      welcomeSent: welcomeResult.sent,
      welcomeReason: welcomeResult.reason,
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});

app.post("/api/subscriptions/test", subscriptionTestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!looksLikeEmail(email)) {
      res.status(400).json({ error: "Ogiltig e-postadress" });
      return;
    }

    const subscription = upsertSubscription({
      email,
      profileId: String(req.body?.profileId ?? ""),
      profileName: String(req.body?.profileName ?? ""),
      notifications: req.body?.notifications ?? {},
    });
    await persistSubscriptions();

    const testResult = await sendSubscriptionTestEmail(subscription);
    if (!testResult.sent) {
      res.status(503).json({
        error: "Mailtjänsten är inte konfigurerad just nu.",
        reason: testResult.reason,
      });
      return;
    }

    await persistSubscriptions();
    res.json({
      message: `Testmail skickat till ${subscription.email}.`,
      sentAt: subscription.lastTestedAt,
      subscription: publicSubscriber(subscription),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});

// Knappen "Intresserad" på jobbkortet: mejlar annonsens länk till personen själv.
// Saknas mejltjänst svarar vi 503 not-configured, och webbläsaren öppnar då mejlappen i stället.
app.post("/api/interest", interestLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!looksLikeEmail(email) || email.length > 254) {
      res.status(400).json({ error: "Ogiltig e-postadress" });
      return;
    }

    const job = findCachedJob(req.body?.jobIds);
    if (!job) {
      res.status(404).json({ error: "Jobbet finns inte i den senaste listan. Ladda om sidan och försök igen." });
      return;
    }

    if (!isEmailConfigured()) {
      res.status(503).json({ error: "Mailtjänsten är inte konfigurerad just nu.", reason: "not-configured" });
      return;
    }

    const baseUrl = process.env.APP_BASE_URL || `http://localhost:${port}`;
    const result = await sendEmailMessage({
      to: email,
      subject: `Intresserad: ${String(job.title ?? "Läkarjobb").slice(0, 140)}`,
      html: buildInterestEmailHtml(job, baseUrl),
    });

    if (!result.sent) {
      console.error(`Intresserad-mejl misslyckades: ${result.reason}`);
      res.status(502).json({ error: "Mejlet kunde inte skickas just nu.", reason: result.reason });
      return;
    }

    res.json({ message: `Länken är mejlad till ${email}.`, sent: true });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});

app.delete("/api/subscriptions", async (req, res) => {
  try {
    const token = String(req.body?.token ?? "").trim();
    const profileId = String(req.body?.profileId ?? "");
    const email = String(req.body?.email ?? "");

    if (!token && (!normalizeEmail(email) || !normalizeProfileId(profileId))) {
      res.status(400).json({ error: "Både e-postadress och profil behövs för att koppla bort prenumerationen." });
      return;
    }

    const removed = removeSubscription({ profileId, email, token });

    if (!removed) {
      res.status(404).json({ error: "Prenumerationen kunde inte hittas." });
      return;
    }

    await persistSubscriptions();
    res.json({
      message: `E-postprenumerationen för ${removed.email} är bortkopplad.`,
      removed: publicSubscriber(removed),
    });
  } catch (error) {
    res.status(500).json({
      error: error instanceof Error ? error.message : "Okänt fel",
    });
  }
});
app.get("/unsubscribe", async (req, res) => {
  try {
    const token = String(req.query.token ?? "");
    if (!token) {
      res.status(400).send("<h1>Ogiltig avregistreringslänk</h1>");
      return;
    }

    const subscriber = unsubscribeByToken(token);
    if (!subscriber) {
      res.status(404).send("<h1>Kunde inte hitta prenumerationen</h1>");
      return;
    }

    await persistSubscriptions();
    res.send(`
      <!doctype html>
      <html lang="sv">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>Avregistrerad</title>
        </head>
        <body style="font-family:Arial,sans-serif;padding:32px;background:#f4f8fb;color:#10212b;">
          <h1>Du är nu avregistrerad</h1>
          <p>Inga fler jobbnotiser skickas till <strong>${escapeHtml(subscriber.email)}</strong>.</p>
        </body>
      </html>
    `);
  } catch (error) {
    res.status(500).send(`<h1>Något gick fel</h1><p>${escapeHtml(error instanceof Error ? error.message : "Okänt fel")}</p>`);
  }
});

app.post("/api/commute", commuteLimiter, async (req, res) => {
  try {
    const origin = String(req.body?.origin ?? "").trim();
    const destination = String(req.body?.destination ?? "").trim();
    const departureAt = String(req.body?.departureAt ?? "").trim();

    if (!origin || !destination) {
      res.status(400).json({ error: "Både start och destination behövs." });
      return;
    }

    const payload = await fetchGoogleCommuteResults({
      origin,
      destination,
      departureAt,
    });
    res.json(payload);
  } catch (error) {
    res.status(500).json({
      results: buildFallbackCommuteResults(
        String(req.body?.origin ?? ""),
        String(req.body?.destination ?? "")
      ),
      message: error instanceof Error ? error.message : "Kunde inte räkna restider just nu.",
    });
  }
});

app.use((_req, res) => {
  if (isServerless) {
    res.status(404).json({ error: "Hittades inte" });
    return;
  }

  res.sendFile(path.join(__dirname, "public", "index.html"));
});

await loadSubscriptions();
await loadCache();

if (!state.lastUpdated && !isServerless) {
  try {
    await refreshJobs({ reason: "startup" });
  } catch (error) {
    console.error("Första uppdateringen misslyckades:", error);
  }
}

// Är cachen äldre än ett uppdateringsintervall (t.ex. efter att den lokala Tailscale-servern
// legat nere i flera dagar) hämtas nytt direkt i bakgrunden, i stället för att visa gammal data
// i upp till 6 h. Servern börjar lyssna direkt och visar den gamla cachen under tiden.
const cacheAgeMs = state.lastUpdated ? Date.now() - Date.parse(state.lastUpdated) : 0;
if (!isServerless && state.lastUpdated && !(cacheAgeMs <= refreshIntervalMs)) {
  refreshJobs({ reason: "startup-stale" }).catch((error) => {
    console.error("Uppdateringen av gammal cache vid start misslyckades:", error);
  });
}

if (!isServerless) {
  setInterval(() => {
    refreshJobs({ reason: "schedule" }).catch((error) => {
      console.error("Schemalagd uppdatering misslyckades:", error);
    });
  }, refreshIntervalMs);
}

state.nextScheduledRefreshAt ||= buildNextRefreshTimestamp();

if (!isServerless) {
  app.listen(port, () => {
    console.log(`Läkarjobb-servern kör på http://localhost:${port}`);
  });
}

export default app;
