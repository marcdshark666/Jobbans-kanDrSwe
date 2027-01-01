import * as cheerio from "cheerio";

import {
  buildRoleSummary,
  buildDuplicateHintKey,
  buildHistoryKey,
  buildJobId,
  categoryRank,
  classifyJob,
  cleanEmployerValue,
  cleanJobRecord,
  cleanUrl,
  containsExcludedNonDoctorRole,
  createHistoryEntry,
  extractApplicationDeadline,
  extractContactEntries,
  extractEmployer,
  extractEmployerSafe,
  extractLocation,
  extractPublishedDate,
  extractStartInfo,
  extractStartInfoSafe,
  hasExpiredDeadlineNotice,
  inferRoleLabel,
  isIgnoredHref,
  isNoiseTitle,
  matchesStockholm,
  matchesUppsala,
  resolveRegionMatches,
  detectRegion,
  isForeignJob,
  normalizeWhitespace,
  summarizeTitle,
} from "./job-utils.js";

// Standard för sidan (Marc 2027-01-01): jobben uppdateras två gånger om dagen, morgon och kväll,
// alla dagar. 05 och 17 UTC = 06:00 och 18:00 svensk vintertid (07:00/19:00 sommartid).
// Samma tider står i .github/workflows/refresh-cache.yml och i public/app.js (getNextRefreshDate).
export const refreshHoursUtc = [5, 17];
export const refreshIntervalMs = 12 * 60 * 60 * 1000;

// Nästa planerade uppdatering efter fromDate (ISO-sträng).
export function buildNextRefreshTimestamp(fromDate = new Date()) {
  const from = new Date(fromDate);
  for (let dayOffset = 0; dayOffset <= 1; dayOffset += 1) {
    for (const hour of refreshHoursUtc) {
      const slot = new Date(
        Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + dayOffset, hour, 0, 0, 0)
      );
      if (slot.getTime() > from.getTime()) {
        return slot.toISOString();
      }
    }
  }
  return new Date(from.getTime() + refreshIntervalMs).toISOString();
}

const requestTimeoutMs = 25000;

// Regioner med publik Varbi-lista (verifierade med curl 2026-12-04). Hela listan ligger pa en sida;
// lakarannonserna filtreras fram av samma klassificering som for ovriga kallor.
const regionalVarbiSources = [
  { slug: "vastragotaland", host: "vgregion", label: "Västra Götaland" },
  { slug: "ostergotland", host: "regionostergotland", label: "Östergötland" },
  { slug: "halland", host: "regionhalland", label: "Halland" },
  { slug: "varmland", host: "regionvarmland", label: "Värmland" },
  { slug: "norrbotten", host: "norrbotten", label: "Norrbotten" },
  { slug: "kalmar", host: "regionkalmar", label: "Kalmar" },
  { slug: "gotland", host: "regiongotland", label: "Gotland" },
];

const sources = [
  {
    id: "lakartidningen",
    name: "Läkartidningen / Läkarkarriär",
    url: "https://lakarkarriar.se/",
    allowHref: ["http"],
    blockHref: [
      "lakarkarriar.se/annonsera",
      "lakarkarriar.se/arbetsplatsprofiler",
      "lakarkarriar.se/om-lakarkarriar",
      "lakarkarriar.se/ovriga-annonser",
      "lakartidningen.se/",
    ],
    requireContext: ["Ansök senast", "Sverige,", "Övriga Norden"],
  },
  {
    id: "capio",
    name: "Capio",
    url: "https://jobba.capio.se/departments/lakare",
    allowHref: ["/jobs/"],
    blockHref: ["/people", "/departments/", "/locations"],
  },
  {
    id: "meliva",
    name: "Meliva",
    url: "https://meliva.weselect.com/",
    allowHref: ["/p/"],
  },
  {
    id: "kry",
    name: "Kry",
    url: "https://career.kry.se/jobs",
    allowHref: ["/jobs/"],
  },
  {
    id: "praktikertjanst",
    name: "Praktikertjänst",
    url: "https://praktikertjanst.teamtailor.com/pages/lediga-jobb-st-lakare",
    allowHref: ["ledigajobb.praktikertjanst.se/jobs/"],
    useJobPostingLd: true,
  },
  {
    id: "region-stockholm",
    name: "Region Stockholm",
    url: "https://www.regionstockholm.se/jobb/lediga-jobb/",
    allowHref: ["/jobb/lediga-jobb/"],
    requireContext: ["Ansök", "Publicerad", "Sista ansökningsdag"],
  },
  {
    id: "slso",
    name: "Stockholms läns sjukvårdsområde",
    url: "https://prod18.slso.regionstockholm.se/jobba-hos-oss/lediga-jobb/",
    allowHref: ["/jobb/lediga-jobb/", "/jobba-hos-oss/lediga-jobb/"],
    blockHref: ["/kompetensutveckling", "/mote", "/formaner"],
    requireContext: ["Sista ansökningsdag", "Heltid", "Deltid", "Publicerad"],
  },
  {
    id: "sodersjukhuset",
    name: "Södersjukhuset",
    url: "https://www.sodersjukhuset.se/jobba-pa-sos/lediga-jobb/",
    allowHref: ["/jobb/lediga-jobb/", "/jobba-pa-sos/lediga-jobb/"],
    requireContext: ["Ansök senast", "Publicerad", "Taggar"],
  },
  {
    id: "arbetsformedlingen",
    name: "Arbetsförmedlingen",
    url: "https://arbetsformedlingen.se/platsbanken/annonser?q=l%C3%A4kare",
    allowHref: ["/platsbanken/annonser/"],
    // Platsbanken renderas i webbläsaren, så HTML-skrapningen gav noll träffar.
    // JobTech Devs öppna sök-API är samma annonsdatabas, gratis och utan nyckel.
    collect: collectArbetsformedlingen,
    skipDetailFetch: true,
  },
  {
    id: "internetmedicin",
    name: "Internetmedicin Jobb",
    url: "https://jobb.internetmedicin.se/",
    allowHref: ["/jobb/"],
    requireContext: ["Publicerad", "Sista ansök", "Sista ansökningsdag"],
  },
  {
    id: "vakanser",
    name: "Vakanser.se",
    // /jobb/lakare/ ar en sokruta utan traffar; lakarlistan ligger pa /alla/lakarjobb/.
    url: "https://vakanser.se/alla/lakarjobb/",
    allowHref: ["/jobb/"],
    // Listan saknar egna kort per annons; en container med flera annonslankar
    // gav grannannonsens ort. Da anvands bara lankens egen text.
    singleLinkContext: true,
  },
  {
    id: "varbi",
    name: "Varbi",
    url: "https://regionstockholm.varbi.com/se/",
    allowHref: ["jobID:"],
  },
  ...regionalVarbiSources.map((entry) => ({
    id: `varbi-${entry.slug}`,
    name: `Varbi ${entry.label}`,
    url: `https://${entry.host}.varbi.com/se/`,
    allowHref: ["jobID:"],
    region: entry.label,
  })),
  {
    id: "linkedin",
    name: "LinkedIn",
    url: "https://www.linkedin.com/jobs/doctor-jobs-stockholm",
    allowHref: ["/jobs/view/"],
    blockHref: ["/company/"],
  },
  {
    id: "ledigajobb",
    name: "Ledigajobb.se",
    url: "https://ledigajobb.se/pr/l%C3%A4kare",
    allowHref: ["https://ledigajobb.se/jobb/"],
  },
  {
    id: "region-uppsala",
    name: "Region Uppsala",
    url: "https://regionuppsala.se/jobb-och-utbildning/lediga-tjanster/?occupationGroup=0&query=l%C3%A4kare&sortBy=enddate&summerJob=false",
    allowHref: ["/jobb-och-utbildning/lediga-tjanster/"],
    // Listan renderas av en Vue-komponent, så HTML-skrapningen gav noll träffar.
    // Samma data ligger bakom deras egen JSON-endpoint /api/VacancyApi/GetVacancies/.
    collect: collectRegionUppsala,
  },
];

async function fetchHtml(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(source.url, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/135.0.0.0 Safari/537.36",
        "accept-language": "sv-SE,sv;q=0.9,en;q=0.8",
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "cache-control": "no-cache",
      },
      redirect: "follow",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

const arbetsformedlingenApiUrl = "https://jobsearch.api.jobtechdev.se/search";
const arbetsformedlingenPageSize = 100;
// JobTech tillater max offset 2000 med limit 100. Varje fraga hamtar upp till 2000 annonser.
const arbetsformedlingenPages = 20;
// Fritext "lakare" plus yrkesgrupperna 2211 (lakare utan specialistinriktning) och 2212 (specialistlakare)
// samt specialitetsord, sa att annonser utan ordet "lakare" i rubriken ocksa kommer med.
const arbetsformedlingenQueries = [
  "q=l%C3%A4kare",
  "occupation-group=2211",
  "occupation-group=2212",
  "q=distriktsl%C3%A4kare",
  "q=ST-l%C3%A4kare",
  "q=specialist%20l%C3%A4kare",
  "q=%C3%B6verl%C3%A4kare",
  "q=underl%C3%A4kare",
  "q=BT-l%C3%A4kare",
];

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(url, {
      headers: {
        accept: "application/json",
        "accept-language": "sv-SE,sv;q=0.9,en;q=0.8",
        "user-agent": "Jobbans-kanDrSwe/1.0 (jobbevakning for lakare)",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

async function postJson(url, body, extraHeaders = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json;charset=utf-8",
        accept: "application/json, text/plain, */*",
        "accept-language": "sv-SE,sv;q=0.9,en;q=0.8",
        "user-agent": "Jobbans-kanDrSwe/1.0 (jobbevakning for lakare)",
        ...extraHeaders,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const text = await response.text();

    try {
      // Region Uppsala svarar med HTTP 200 + en HTML-felsida när payloaden är fel,
      // så JSON-parsningen är det enda som avslöjar ett trasigt anrop.
      return JSON.parse(text.replace(/^﻿/, ""));
    } catch {
      throw new Error("Svaret var inte JSON");
    }
  } finally {
    clearTimeout(timeout);
  }
}

function deadlineHasPassed(deadline) {
  if (!deadline) {
    return false;
  }

  const parsed = Date.parse(deadline);
  return Number.isFinite(parsed) && parsed < Date.now();
}

async function collectArbetsformedlingen(source) {
  const candidates = [];
  const seenLinks = new Set();

  for (const query of arbetsformedlingenQueries) {
  for (let page = 0; page < arbetsformedlingenPages; page += 1) {
    const url = `${arbetsformedlingenApiUrl}?${query}&limit=${arbetsformedlingenPageSize}&offset=${
      page * arbetsformedlingenPageSize
    }&sort=pubdate-desc`;

    let payload;
    try {
      payload = await fetchJson(url);
    } catch (error) {
      // En trasig deldfraga ska inte tappa det som redan hamtats; forsta fragan maste dock lyckas.
      if (!candidates.length) {
        throw error;
      }
      break;
    }
    const hits = Array.isArray(payload?.hits) ? payload.hits : [];

    if (!hits.length) {
      break;
    }

    for (const hit of hits) {
      const title = summarizeTitle(hit?.headline ?? "");
      const rawLink = hit?.webpage_url ?? "";

      if (!title || !rawLink) {
        continue;
      }

      const link = cleanUrl(rawLink);
      if (seenLinks.has(link)) {
        continue;
      }

      const description = normalizeWhitespace(hit?.description?.text ?? "").slice(0, 1200);
      const employer = normalizeWhitespace(hit?.employer?.name ?? "");
      const address = hit?.workplace_address ?? {};
      const location = normalizeWhitespace(address.municipality || address.city || address.region || "");
      const deadline = hit?.application_deadline ?? "";
      const deadlineText = deadline ? `Sista ansökningsdag ${deadline.slice(0, 10)}` : "";
      const combined = normalizeWhitespace(
        [title, hit?.occupation?.label, employer, location, deadlineText, description]
          .filter(Boolean)
          .join(" | ")
      );

      const category = classifyJob(title, combined);
      if (!category) {
        continue;
      }

      if (
        containsExcludedNonDoctorRole(title) ||
        /psykolog|arbetsterapeut|fysioterapeut|tandlakare/i.test(title) ||
        deadlineHasPassed(deadline) ||
        hasExpiredDeadlineNotice(combined)
      ) {
        continue;
      }

      seenLinks.add(link);

      candidates.push({
        sourceId: source.id,
        sourceName: source.name,
        sourceUrl: source.url,
        title,
        category,
        roleLabel: inferRoleLabel(title, combined),
        roleSummary: buildRoleSummary(title, combined),
        location: location || extractLocation(combined),
        employer: employer || extractEmployerSafe(combined, source.name),
        startInfo: extractStartInfoSafe(combined),
        applicationDeadline: deadline ? deadline.slice(0, 10) : extractApplicationDeadline(combined),
        publishedAt: hit?.publication_date ? hit.publication_date.slice(0, 19) : extractPublishedDate(combined, deadline.slice(0, 10)),
        link,
        stockholmMatch: matchesStockholm(combined),
        uppsalaMatch: matchesUppsala(combined),
        rawContext: combined,
        detailSnippet: description.slice(0, 320),
        contacts: extractContactEntries(combined, employer || source.name),
        regionHint: normalizeWhitespace(address.region || ""),
      });
    }

    if (hits.length < arbetsformedlingenPageSize) {
      break;
    }
  }
  }

  return candidates;
}

const regionUppsalaApiUrl = "https://regionuppsala.se/api/VacancyApi/GetVacancies/";
const regionUppsalaListUrl = "https://regionuppsala.se/jobb-och-utbildning/lediga-tjanster/";
const regionUppsalaPageSize = 100;
const regionUppsalaMaxPages = 15;
// CurrentPageId kommer från :model på <vacancy-list> i deras egen sida.
const regionUppsalaCurrentPageId = 18;

async function collectRegionUppsala(source) {
  const candidates = [];
  const seenLinks = new Set();

  for (let page = 1; page <= regionUppsalaMaxPages; page += 1) {
    const payload = await postJson(
      regionUppsalaApiUrl,
      {
        RegionId: 0,
        AdministrationId: 0,
        // SelectedAdministrations måste vara null - både [] och utelämnat fält ger felsida.
        SelectedAdministrations: null,
        OccupationGroup: "0",
        SummerJob: false,
        SortBy: "enddate",
        Page: page,
        PageSize: regionUppsalaPageSize,
        // Deras fritextsök viker inte å/ä/ö, så vi hämtar hela listan och filtrerar själva.
        SearchQuery: "",
        CurrentPageId: regionUppsalaCurrentPageId,
      },
      { referer: regionUppsalaListUrl }
    );

    const items = Array.isArray(payload?.VacancyListItems) ? payload.VacancyListItems : [];
    if (!items.length) {
      break;
    }

    for (const item of items) {
      const title = summarizeTitle(item?.Heading ?? "");
      const rawLink = item?.Url ?? "";

      if (!title || !rawLink) {
        continue;
      }

      const absoluteLink = absolutize(regionUppsalaListUrl, rawLink);
      if (!absoluteLink) {
        continue;
      }

      const link = cleanUrl(absoluteLink);
      if (seenLinks.has(link)) {
        continue;
      }

      const location = normalizeWhitespace(item?.Region ?? "");
      const employer = normalizeWhitespace(item?.Administration ?? "");
      const occupationGroup = normalizeWhitespace(item?.OccupationGroup ?? "");
      const deadline = typeof item?.EndDate === "string" ? item.EndDate.slice(0, 10) : "";
      const deadlineText = deadline ? `Sista ansökningsdag ${deadline}` : "";
      const combined = normalizeWhitespace(
        [title, occupationGroup, "Lediga jobb i Region Uppsala", employer, location, deadlineText]
          .filter(Boolean)
          .join(" | ")
      );

      // Yrkesgruppen är annonsens egen tagg och är mer tillförlitlig än rubriken,
      // som annars gör "HR-specialist" och "Avdelningschef" till läkarjobb.
      if (occupationGroup && !/läkare/i.test(occupationGroup) && !/läkare/i.test(title)) {
        continue;
      }

      const category = classifyJob(title, combined);
      if (!category) {
        continue;
      }

      if (
        containsExcludedNonDoctorRole(title) ||
        /psykolog|arbetsterapeut|fysioterapeut|tandlakare/i.test(title) ||
        // EndDate är bara ett datum - jobbet går att söka hela sista dagen.
        deadlineHasPassed(deadline ? `${deadline}T23:59:59` : "") ||
        hasExpiredDeadlineNotice(combined)
      ) {
        continue;
      }

      seenLinks.add(link);

      candidates.push({
        sourceId: source.id,
        sourceName: source.name,
        sourceUrl: source.url,
        title,
        category,
        roleLabel: inferRoleLabel(title, combined),
        roleSummary: buildRoleSummary(title, combined),
        location: location || extractLocation(combined),
        employer: employer || extractEmployerSafe(combined, source.name),
        startInfo: extractStartInfoSafe(combined),
        applicationDeadline: deadline || extractApplicationDeadline(combined),
        // combined innehaller bara sista ansokningsdagen, sa extractDate gav deadline som publiceringsdatum.
        publishedAt: pickRegionUppsalaPublishedAt(item),
        link,
        stockholmMatch: matchesStockholm(combined),
        uppsalaMatch: matchesUppsala(combined),
        rawContext: combined,
        contacts: [],
      });
    }

    if (items.length < regionUppsalaPageSize) {
      break;
    }

    // Saknas TotalCount fortsatter vi sa lange sidorna ar fulla.
    const totalCount = Number(payload?.TotalCount);
    if (Number.isFinite(totalCount) && totalCount > 0 && page * regionUppsalaPageSize >= totalCount) {
      break;
    }
  }

  return candidates;
}

function pickRegionUppsalaPublishedAt(item = {}) {
  const value = [item?.PublishDate, item?.PublishedDate, item?.PublicationDate, item?.Published].find(
    (candidate) => typeof candidate === "string" && /^\d{4}-\d{2}-\d{2}/.test(candidate)
  );
  return value ? value.slice(0, 19) : null;
}

function extractDocumentText(html = "") {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg").remove();
  return normalizeWhitespace($("body").text());
}

function extractRelatedContactLinks(html = "", currentUrl = "") {
  const $ = cheerio.load(html);
  const current = new URL(currentUrl);
  const results = [];
  const seen = new Set();

  $("a[href]").each((_, element) => {
    const href = absolutize(currentUrl, $(element).attr("href"));
    if (!href || seen.has(href)) {
      return;
    }

    let parsed;
    try {
      parsed = new URL(href);
    } catch {
      return;
    }

    if (parsed.origin !== current.origin) {
      return;
    }

    const label = normalizeWhitespace($(element).text());
    const combined = `${label} ${href}`.toLowerCase();
    if (!/(kontakt|contact|om oss|mottagning|verksamhet|medarbetare|team|klinik)/i.test(combined)) {
      return;
    }

    if (/(jobb|career|karriar|lediga-jobb|jobID:|apply|ansok)/i.test(combined)) {
      return;
    }

    seen.add(href);
    results.push(href);
  });

  return results.slice(0, 2);
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let currentIndex = 0;

  async function worker() {
    while (currentIndex < items.length) {
      const index = currentIndex;
      currentIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

// Schema.org JobPosting i annonssidan (t.ex. Teamtailor) ger full titel, ort och län.
// Används bara för källor med useJobPostingLd: där är listsidans länktext avkortad ("...")
// och saknar ort, så regionen blev okänd.
function extractJobPostingLd(html = "") {
  const $ = cheerio.load(html);
  const isoDate = (value) => (/^\d{4}-\d{2}-\d{2}/.test(String(value ?? "")) ? String(value).slice(0, 10) : "");

  for (const element of $('script[type="application/ld+json"]').toArray()) {
    try {
      const parsed = JSON.parse($(element).contents().text());
      const items = [].concat(parsed?.["@graph"] ?? parsed);
      const posting = items.find((item) => [].concat(item?.["@type"]).includes("JobPosting"));
      if (!posting) {
        continue;
      }

      const address = [].concat(posting.jobLocation ?? [])[0]?.address ?? {};
      return {
        title: normalizeWhitespace(String(posting.title ?? "")),
        location: normalizeWhitespace(String(address.addressLocality ?? "")),
        regionHint: normalizeWhitespace(String(address.addressRegion ?? "")),
        publishedAt: isoDate(posting.datePosted),
        applicationDeadline: isoDate(posting.validThrough),
      };
    } catch {
      // Ogiltig JSON-LD: nästa block provas, annars används listsidans uppgifter.
    }
  }

  return null;
}

async function enrichJobFromDetail(job, source) {
  let detailText = "";
  let relatedContactText = "";

  try {
    const html = await fetchHtml({ ...source, url: job.link });
    const posting = source.useJobPostingLd ? extractJobPostingLd(html) : null;
    if (posting?.title) {
      job = { ...job, title: posting.title };
    }
    if (posting?.location) {
      job = { ...job, location: posting.location };
    }
    if (posting?.regionHint && !job.regionHint) {
      job = { ...job, regionHint: posting.regionHint };
    }
    if (posting?.applicationDeadline && !job.applicationDeadline) {
      job = { ...job, applicationDeadline: posting.applicationDeadline };
    }
    if (posting?.publishedAt && !job.publishedAt) {
      job = { ...job, publishedAt: posting.publishedAt };
    }
    detailText = extractDocumentText(html);

    let contacts = extractContactEntries(detailText, source.name);

    if (!contacts.length) {
      const relatedLinks = extractRelatedContactLinks(html, job.link);

      for (const relatedLink of relatedLinks) {
        try {
          const relatedHtml = await fetchHtml({ ...source, url: relatedLink });
          const relatedText = extractDocumentText(relatedHtml);
          relatedContactText = `${relatedContactText} ${relatedText}`.trim();
          contacts = contacts.concat(extractContactEntries(relatedText, source.name));

          if (contacts.length >= 3) {
            break;
          }
        } catch {
          // Best effort only for fallback contact pages.
        }
      }
    }

    const combinedContext = normalizeWhitespace(
      [job.rawContext, detailText, relatedContactText].filter(Boolean).join(" | ")
    );

    if (hasExpiredDeadlineNotice(combinedContext)) {
      return null;
    }

    const upgradedCategory = classifyJob(job.title, combinedContext) ?? job.category;

    return {
      ...job,
      category: upgradedCategory,
      roleLabel: inferRoleLabel(job.title, combinedContext),
      roleSummary: buildRoleSummary(job.title, combinedContext),
      employer: job.listEmployer || extractEmployerSafe(combinedContext, job.employer || source.name),
      startInfo: extractStartInfoSafe(combinedContext) || job.startInfo || "",
      applicationDeadline:
        job.applicationDeadline || extractApplicationDeadline(combinedContext) || "",
      publishedAt:
        job.publishedAt ||
        extractPublishedDate(
          combinedContext,
          job.applicationDeadline || extractApplicationDeadline(combinedContext)
        ),
      detailSnippet: detailText.slice(0, 320),
      contacts,
      uppsalaMatch: matchesUppsala(combinedContext),
      stockholmMatch: matchesStockholm(combinedContext),
      rawContext: combinedContext,
    };
  } catch {
    return {
      ...job,
      roleLabel: inferRoleLabel(job.title, job.rawContext),
      roleSummary: buildRoleSummary(job.title, job.rawContext),
      contacts: [],
    };
  }
}

function absolutize(sourceUrl, href = "") {
  try {
    return new URL(href, sourceUrl).toString();
  } catch {
    return null;
  }
}

function countAllowedLinks($, $container, source) {
  const links = new Set();
  $container.find("a[href]").each((_, element) => {
    const href = absolutize(source.url, $(element).attr("href"));
    if (href && !isIgnoredHref(href) && hrefMatchesRules(href, source)) {
      links.add(cleanUrl(href));
    }
  });
  return links.size;
}

function pickContextContainer($anchor, $, source) {
  const selectors = [
    "article",
    "li",
    "tr",
    ".job",
    ".jobs-item",
    ".job-item",
    ".opening",
    ".vacancy",
    ".listing",
    ".position",
    ".teaser",
    ".card",
    "section",
    "div",
  ];

  for (const selector of selectors) {
    const candidate = $anchor.closest(selector);
    if (!candidate.length) {
      continue;
    }

    const text = normalizeWhitespace(candidate.text());
    if (text.length >= 12 && text.length <= 1600) {
      // Innehaller containern flera annonser ar den inte annonsens eget kort.
      if (source?.singleLinkContext && countAllowedLinks($, candidate.first(), source) > 1) {
        return $anchor;
      }
      return candidate.first();
    }
  }

  return source?.singleLinkContext ? $anchor : $anchor.parent();
}

function pickTitle(parts) {
  const cleaned = parts
    .map((value) => summarizeTitle(value))
    .filter(Boolean)
    .filter((value) => !isNoiseTitle(value));

  const medicallyRelevant = cleaned
    .filter((value) => classifyJob(value, value))
    .sort((left, right) => left.length - right.length);

  if (medicallyRelevant.length) {
    return medicallyRelevant[0];
  }

  const ordered = cleaned.sort((left, right) => left.length - right.length);
  return ordered[0] ?? null;
}

function hrefMatchesRules(href, source) {
  const normalized = href.toLowerCase();

  if (source.allowHref?.length) {
    const allowHit = source.allowHref.some((fragment) => normalized.includes(fragment.toLowerCase()));
    if (!allowHit) {
      return false;
    }
  }

  if (source.blockHref?.length) {
    const blocked = source.blockHref.some((fragment) => normalized.includes(fragment.toLowerCase()));
    if (blocked) {
      return false;
    }
  }

  return true;
}

function contextMatchesRules(combined, source) {
  if (!source.requireContext?.length) {
    return true;
  }

  return source.requireContext.some((fragment) => combined.includes(fragment));
}

function extractCandidates(html, source) {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg").remove();

  const candidates = [];
  const seenLinks = new Set();

  $("a[href]").each((_, element) => {
    const $anchor = $(element);
    const href = absolutize(source.url, $anchor.attr("href"));

    if (!href || isIgnoredHref(href) || !hrefMatchesRules(href, source)) {
      return;
    }

    const cleanedHref = cleanUrl(href);
    if (seenLinks.has(cleanedHref)) {
      return;
    }

    const $container = pickContextContainer($anchor, $, source);
    // Varbis listor är tabeller med egna celler för ort och organisation. Texten i hela raden
    // gick inte att dela upp säkert, så ~200 annonser fick "Okänd ort".
    const $row = $anchor.closest("tr");
    const listTown = normalizeWhitespace($row.find(".pos-town").first().text());
    const listEmployer = cleanEmployerValue($row.find(".pos-subcompany").first().text());
    const textParts = [
      $anchor.attr("aria-label"),
      $anchor.attr("title"),
      $anchor.find("h1,h2,h3,h4").first().text(),
      $anchor.text(),
      $container.find("h1,h2,h3,h4").first().text(),
      $container.text(),
    ]
      .map((value) => normalizeWhitespace(value ?? ""))
      .filter(Boolean);

    const combined = textParts.join(" | ");
    const title = pickTitle(textParts);
    const category = classifyJob(title ?? "", combined);

    if (!title || !category || !contextMatchesRules(combined, source)) {
      return;
    }

    if (
      containsExcludedNonDoctorRole(title) ||
      /psykolog|arbetsterapeut|fysioterapeut|tandlakare/i.test(title) ||
      hasExpiredDeadlineNotice(combined)
    ) {
      return;
    }

    seenLinks.add(cleanedHref);
    const applicationDeadline = extractApplicationDeadline(combined);

    candidates.push({
      sourceId: source.id,
      sourceName: source.name,
      sourceUrl: source.url,
      title,
      category,
      roleLabel: inferRoleLabel(title, combined),
      roleSummary: buildRoleSummary(title, combined),
      location: listTown || extractLocation(combined),
      employer: listEmployer || extractEmployerSafe(combined, source.name),
      listEmployer,
      startInfo: extractStartInfoSafe(combined),
      applicationDeadline,
      // Forsta datumet i listtexten ar oftast sista ansokningsdagen, inte publiceringen.
      publishedAt: extractPublishedDate(combined, applicationDeadline),
      link: cleanedHref,
      stockholmMatch: matchesStockholm(combined),
      uppsalaMatch: matchesUppsala(combined),
      rawContext: combined,
      contacts: [],
    });
  });

  return candidates;
}

function dedupeWithinRefresh(jobs) {
  const unique = new Map();

  for (const job of jobs) {
    const key = `${job.sourceId}|${cleanUrl(job.link)}|${job.title}|${job.location}`;
    if (!unique.has(key)) {
      unique.set(key, job);
    }
  }

  return Array.from(unique.values());
}

const historyRetentionMs = 120 * 24 * 60 * 60 * 1000;

function enrichJobs(jobs, previousHistory = {}) {
  const now = new Date().toISOString();
  const history = { ...previousHistory };
  const duplicateMap = new Map();
  const groupedHistoryContext = new Map();

  for (const job of jobs) {
    const duplicateHintKey = buildDuplicateHintKey(job);
    if (!duplicateMap.has(duplicateHintKey)) {
      duplicateMap.set(duplicateHintKey, []);
    }
    duplicateMap.get(duplicateHintKey).push(job);

    const historyKey = buildHistoryKey(job);
    if (!groupedHistoryContext.has(historyKey)) {
      groupedHistoryContext.set(historyKey, []);
    }
    groupedHistoryContext.get(historyKey).push(job);
  }

  for (const [historyKey, group] of groupedHistoryContext.entries()) {
    const referenceJob = group[0];
    const previousEntry = previousHistory[historyKey];
    const sourceNames = Array.from(new Set(group.map((item) => item.sourceName)));

    history[historyKey] = createHistoryEntry(referenceJob, now, previousEntry, sourceNames);
  }

  // Historik for annonser som inte setts pa 120 dagar rensas sa att cachen inte vaxer for evigt.
  const pruneBefore = Date.now() - historyRetentionMs;
  for (const [historyKey, entry] of Object.entries(history)) {
    const lastSeen = Date.parse(entry?.lastSeenAt ?? "");
    if (Number.isFinite(lastSeen) && lastSeen < pruneBefore) {
      delete history[historyKey];
    }
  }

  const enrichedJobs = jobs.map((job) => {
    const historyKey = buildHistoryKey(job);
    const duplicateHintKey = buildDuplicateHintKey(job);
    const group = duplicateMap.get(duplicateHintKey) ?? [job];
    const previousEntry = previousHistory[historyKey];
    const duplicateSources = Array.from(
      new Set(group.map((item) => item.sourceName).filter((name) => name !== job.sourceName))
    );

    return {
      ...job,
      id: buildJobId(job),
      historyKey,
      duplicateHintKey,
      duplicateSources,
      isDuplicate: duplicateSources.length > 0,
      seenBefore: Boolean(previousEntry),
      firstSeenAt: history[historyKey].firstSeenAt,
      firstSeenSource: history[historyKey].firstSource,
      timesSeenAcrossRefreshes: history[historyKey].timesSeenAcrossRefreshes,
      detectedAt: now,
      searchTemplate: job.stockholmMatch ? "stockholm" : "hela-sverige",
    };
  });

  enrichedJobs.sort((left, right) => {
    const categoryDifference = categoryRank(left.category) - categoryRank(right.category);
    if (categoryDifference !== 0) {
      return categoryDifference;
    }

    if (left.stockholmMatch !== right.stockholmMatch) {
      return left.stockholmMatch ? -1 : 1;
    }

    return left.title.localeCompare(right.title, "sv");
  });

  return { jobs: enrichedJobs, history };
}

function buildStats(jobs, sourceSummaries) {
  return {
    totalJobs: jobs.length,
    stockholmJobs: jobs.filter((job) => job.stockholmMatch).length,
    uppsalaJobs: jobs.filter((job) => job.uppsalaMatch).length,
    sverigeJobs: jobs.filter((job) => !job.stockholmMatch).length,
    regionCount: new Set(jobs.map((job) => job.region).filter(Boolean)).size,
    regionCounts: jobs.reduce((acc, job) => {
      if (job.region) {
        acc[job.region] = (acc[job.region] ?? 0) + 1;
      }
      return acc;
    }, {}),
    duplicateJobs: jobs.filter((job) => job.isDuplicate).length,
    sourceCount: sourceSummaries.filter((source) => source.status === "ok").length,
  };
}

function isApplicationDeadlinePassed(job) {
  const deadline = typeof job.applicationDeadline === "string" ? job.applicationDeadline : "";
  // Bara datum (AAAA-MM-DD): annonsen gar att soka hela sista dagen.
  return /^\d{4}-\d{2}-\d{2}$/.test(deadline) && deadlineHasPassed(`${deadline}T23:59:59`);
}

export async function aggregateJobs({ previousHistory = {}, previousJobs = [] } = {}) {
  const sourceSummaries = [];
  const collectedJobs = [];
  const detailConcurrency = 4;

  for (const source of sources) {
    try {
      const sourceJobs = dedupeWithinRefresh(
        source.collect ? await source.collect(source) : extractCandidates(await fetchHtml(source), source)
      );
      const enrichedSourceJobs = source.skipDetailFetch
        ? sourceJobs
        : (
            await mapWithConcurrency(sourceJobs, detailConcurrency, (job) => enrichJobFromDetail(job, source))
          ).filter(Boolean);

      collectedJobs.push(
        ...enrichedSourceJobs.map((job) => (source.region ? { ...job, sourceRegion: source.region } : job))
      );
      sourceSummaries.push({
        id: source.id,
        name: source.name,
        url: source.url,
        status: "ok",
        count: enrichedSourceJobs.length,
        message: enrichedSourceJobs.length
          ? `${enrichedSourceJobs.length} relevanta läkarjobb hittades`
          : "Inga relevanta läkarjobb hittades just nu",
      });
    } catch (error) {
      // En kalla som ar nere ska inte tomma listan: behall dess jobb fran forra hamtningen.
      const carriedJobs = Array.isArray(previousJobs)
        ? previousJobs.filter((job) => job?.sourceId === source.id)
        : [];
      collectedJobs.push(...carriedJobs);
      const errorMessage = error instanceof Error ? error.message : "Okänt fel";
      sourceSummaries.push({
        id: source.id,
        name: source.name,
        url: source.url,
        status: "error",
        count: 0,
        carriedOver: carriedJobs.length,
        message: carriedJobs.length
          ? `${errorMessage} – visar ${carriedJobs.length} jobb från förra hämtningen`
          : errorMessage,
      });
    }
  }

  const cleanedJobs = collectedJobs
    // Icke-läkarjobb bort och tvättade fält (även för jobb som bärs över från förra hämtningen).
    .map(cleanJobRecord)
    .filter(Boolean)
    .filter((job) => !isForeignJob(job) && !isNoiseTitle(job.title) && !isApplicationDeadlinePassed(job))
    .map((job) => {
      const matches = resolveRegionMatches(job);
      const region =
        detectRegion(job) ||
        (matches.stockholmMatch ? "Stockholm" : matches.uppsalaMatch ? "Uppsala" : null) ||
        job.region ||
        null;
      // Nar regionen ar kand avgor den Stockholm/Uppsala; annars de gamla matcharna.
      return region
        ? { ...job, ...matches, region, stockholmMatch: region === "Stockholm", uppsalaMatch: region === "Uppsala" }
        : { ...job, ...matches, region: null };
    });
  const { jobs, history } = enrichJobs(dedupeWithinRefresh(cleanedJobs), previousHistory);

  return {
    jobs,
    history,
    sourceSummaries,
    stats: buildStats(jobs, sourceSummaries),
    lastUpdated: new Date().toISOString(),
  };
}
