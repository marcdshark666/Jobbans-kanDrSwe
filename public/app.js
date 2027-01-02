import { SPECIALTY_LABELS, UNKNOWN_SPECIALTY, classifySpecialties } from "./specialties.js";
import { createSwipeMode } from "./swipe.js";

const dataUrl = "./data/jobs-cache.json";

// Rena statiska värdar (GitHub Pages, file://) saknar backend och läser cachen.
// Allt annat - localhost och Vercel - har API:t bakom sig.
const staticOnlyHosts = ["github.io"];

function hasBackendApi() {
  const { hostname, protocol } = window.location;

  if (protocol === "file:") {
    return false;
  }

  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return true;
  }

  return !staticOnlyHosts.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`)
  );
}

const templates = [
  {
    id: "stockholm",
    label: "Stockholm",
    description: "Fokuserar på jobb i Stockholm och Stockholms län.",
  },
  {
    id: "uppsala",
    label: "Uppsala",
    description: "Visar jobb i Uppsala, Enköping, Knivsta och övriga delar av Uppsala län.",
  },
  {
    id: "region:Södermanland",
    label: "Södermanland",
    description: "Visar läkarjobb i Södermanland.",
    region: "Södermanland",
  },
  {
    id: "region:Östergötland",
    label: "Östergötland",
    description: "Visar läkarjobb i Östergötland.",
    region: "Östergötland",
  },
  {
    id: "region:Jönköping",
    label: "Jönköping",
    description: "Visar läkarjobb i Jönköping.",
    region: "Jönköping",
  },
  {
    id: "region:Kronoberg",
    label: "Kronoberg",
    description: "Visar läkarjobb i Kronoberg.",
    region: "Kronoberg",
  },
  {
    id: "region:Kalmar",
    label: "Kalmar",
    description: "Visar läkarjobb i Kalmar.",
    region: "Kalmar",
  },
  {
    id: "region:Gotland",
    label: "Gotland",
    description: "Visar läkarjobb i Gotland.",
    region: "Gotland",
  },
  {
    id: "region:Blekinge",
    label: "Blekinge",
    description: "Visar läkarjobb i Blekinge.",
    region: "Blekinge",
  },
  {
    id: "region:Skåne",
    label: "Skåne",
    description: "Visar läkarjobb i Skåne.",
    region: "Skåne",
  },
  {
    id: "region:Halland",
    label: "Halland",
    description: "Visar läkarjobb i Halland.",
    region: "Halland",
  },
  {
    id: "region:Västra Götaland",
    label: "Västra Götaland",
    description: "Visar läkarjobb i Västra Götaland.",
    region: "Västra Götaland",
  },
  {
    id: "region:Värmland",
    label: "Värmland",
    description: "Visar läkarjobb i Värmland.",
    region: "Värmland",
  },
  {
    id: "region:Örebro",
    label: "Örebro",
    description: "Visar läkarjobb i Örebro.",
    region: "Örebro",
  },
  {
    id: "region:Västmanland",
    label: "Västmanland",
    description: "Visar läkarjobb i Västmanland.",
    region: "Västmanland",
  },
  {
    id: "region:Dalarna",
    label: "Dalarna",
    description: "Visar läkarjobb i Dalarna.",
    region: "Dalarna",
  },
  {
    id: "region:Gävleborg",
    label: "Gävleborg",
    description: "Visar läkarjobb i Gävleborg.",
    region: "Gävleborg",
  },
  {
    id: "region:Västernorrland",
    label: "Västernorrland",
    description: "Visar läkarjobb i Västernorrland.",
    region: "Västernorrland",
  },
  {
    id: "region:Jämtland Härjedalen",
    label: "Jämtland Härjedalen",
    description: "Visar läkarjobb i Jämtland Härjedalen.",
    region: "Jämtland Härjedalen",
  },
  {
    id: "region:Västerbotten",
    label: "Västerbotten",
    description: "Visar läkarjobb i Västerbotten.",
    region: "Västerbotten",
  },
  {
    id: "region:Norrbotten",
    label: "Norrbotten",
    description: "Visar läkarjobb i Norrbotten.",
    region: "Norrbotten",
  },
  {
    id: "hela-sverige",
    label: "Hela Sverige",
    description: "Visar alla relevanta läkarjobb i hela Sverige.",
  },
];

const categories = [
  "Underläkare",
  "BT-läkare",
  "ST-läkare",
  "Legitimerad läkare",
  "Specialist",
];

const pipelineViews = [
  { id: "all", label: "Aktiva" },
  { id: "bookmarks", label: "Bokmärken" },
  { id: "interested", label: "Intresserad" },
  { id: "applied", label: "Sökt" },
  { id: "interview", label: "Intervju" },
  { id: "rejected", label: "Avböjt" },
  { id: "not_interested", label: "Ej intressant" },
];

const ageFilters = [
  { id: "all", label: "Alla datum" },
  { id: "24h", label: "Senaste 24h" },
  { id: "month", label: "Den här månaden" },
  { id: "2months", label: "Senaste 2 månaderna" },
];

const sortOptions = [
  { id: "earliest", label: "Tidigast publicerad först" },
  { id: "latest", label: "Senast publicerad först" },
  { id: "deadline", label: "Sista ansökningsdag först" },
  { id: "title", label: "Titel A-Ö" },
];

const vipProfiles = [
  { id: "marcdshark", label: "marcdshark" },
  { id: "adawozniak", label: "adawozniak" },
];
const legacyStorageKeys = ["doctor-jobs-radar-v5", "doctor-jobs-radar-v4", "doctor-jobs-radar-v3"];
const legacyLocalProfileIds = ["lokal-profil", "local-profile", "legacy-profile", "default-profile"];

const storageKey = "doctor-jobs-radar-v6";
const unknownLocationLabels = new Set(["", "okänd ort", "okand ort", "unknown", "remote", "distans"]);

const state = {
  jobs: [],
  sourceSummaries: [],
  stats: {},
  lastUpdated: null,
  nextScheduledRefreshAt: null,
  activeTemplates: new Set(),
  activePipeline: "all",
  activeAgeFilter: "all",
  activeSort: "earliest",
  searchQuery: "",
  activeCategories: new Set(),
  showConsultOnly: false,
  activeSpecialties: new Set(),
  specialtySearchQuery: "",
  activeEmployers: new Set(),
  employerSearchQuery: "",
  activeSources: new Set(),
  hideExpired: true,
  // Sätts från API:t: true när servern kan skicka mejl själv (Resend). Annars öppnas mejlappen.
  emailConfigured: false,
  bookmarks: new Set(),
  statuses: {},
  accounts: {},
  activeAccountId: "",
  activeAccountName: "",
  selectedCommuteJobId: "",
  commuteOrigin: "",
  commuteDestination: "",
  commuteDepartureAt: "",
  commuteResults: [],
  commuteStatusMessage: "",
};

const elements = {
  accountInput: document.querySelector("#accountInput"),
  createAccountButton: document.querySelector("#createAccountButton"),
  loginButton: document.querySelector("#loginButton"),
  signoutButton: document.querySelector("#signoutButton"),
  accountBadge: document.querySelector("#accountBadge"),
  accountHint: document.querySelector("#accountHint"),
  accountPresets: document.querySelector("#accountPresets"),
  notificationEmailInput: document.querySelector("#notificationEmailInput"),
  notificationToggle: document.querySelector("#notificationToggle"),
  notificationIntervalValue: document.querySelector("#notificationIntervalValue"),
  notificationIntervalUnit: document.querySelector("#notificationIntervalUnit"),
  notificationSaveButton: document.querySelector("#notificationSaveButton"),
  notificationTestButton: document.querySelector("#notificationTestButton"),
  notificationDisconnectButton: document.querySelector("#notificationDisconnectButton"),
  notificationTemplateFilters: document.querySelector("#notificationTemplateFilters"),
  notificationCategoryFilters: document.querySelector("#notificationCategoryFilters"),
  notificationHint: document.querySelector("#notificationHint"),
  templateButtons: document.querySelector("#templateButtons"),
  pipelineTabs: document.querySelector("#pipelineTabs"),
  categoryFilters: document.querySelector("#categoryFilters"),
  specialtyFilters: document.querySelector("#specialtyFilters"),
  specialtySearchInput: document.querySelector("#specialtySearchInput"),
  employerFilters: document.querySelector("#employerFilters"),
  employerSearchInput: document.querySelector("#employerSearchInput"),
  ageFilters: document.querySelector("#ageFilters"),
  sourceList: document.querySelector("#sourceList"),
  summaryGrid: document.querySelector("#summaryGrid"),
  categoryBoards: document.querySelector("#categoryBoards"),
  boardTitle: document.querySelector("#boardTitle"),
  boardSubTitle: document.querySelector("#boardSubTitle"),
  refreshButton: document.querySelector("#refreshButton"),
  refreshStatus: document.querySelector("#refreshStatus"),
  clearFiltersButton: document.querySelector("#clearFiltersButton"),
  searchInput: document.querySelector("#searchInput"),
  sortSelect: document.querySelector("#sortSelect"),
  heroLiveCount: document.querySelector("#heroLiveCount"),
  heroSourceCount: document.querySelector("#heroSourceCount"),
  heroDuplicateCount: document.querySelector("#heroDuplicateCount"),
  heroNextRefresh: document.querySelector("#heroNextRefresh"),
  jobCardTemplate: document.querySelector("#jobCardTemplate"),
  commuteSelectedJob: document.querySelector("#commuteSelectedJob"),
  commuteOriginInput: document.querySelector("#commuteOriginInput"),
  commuteDestinationInput: document.querySelector("#commuteDestinationInput"),
  commuteDepartureInput: document.querySelector("#commuteDepartureInput"),
  useLocationButton: document.querySelector("#useLocationButton"),
  calculateCommuteButton: document.querySelector("#calculateCommuteButton"),
  commuteResultGrid: document.querySelector("#commuteResultGrid"),
  commuteStatus: document.querySelector("#commuteStatus"),
  jobJumpControls: null,
  jobJumpUpButton: null,
  jobJumpDownButton: null,
};

const JOB_JUMP_SCROLL_OFFSET = 18;
const JOB_JUMP_THRESHOLD = 44;
const JOB_JUMP_TOP_TOLERANCE = 28;

let jobJumpWakeTimeout = null;

function normalizeLookup(value = "") {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Jobbdata kommer från skrapade externa sidor: allt som hamnar i innerHTML escapas,
// och bara http(s)-länkar släpps igenom (inga javascript:-länkar).
function escapeHtml(value = "") {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]
  );
}

// Egna SVG-ikoner ur sprite-arket i index.html (inga emojis eller Unicode-symboler).
const SVG_NS = "http://www.w3.org/2000/svg";
function createIcon(name) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG_NS, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

function safeUrl(value = "") {
  try {
    const url = new URL(String(value ?? ""), window.location.href);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "#";
  } catch {
    return "#";
  }
}

// Lokalt datum som YYYY-MM-DD (inte UTC), för jämförelser med sista ansökningsdag.
function toLocalIsoDate(date = new Date()) {
  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseDeadline(value = "") {
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : "";
}

function isDeadlinePassed(value = "") {
  const deadline = parseDeadline(value);
  return Boolean(deadline) && deadline < toLocalIsoDate();
}

// Annonser visas kvar i 2 månader efter passerad sista ansökningsdag.
// Först därefter döljs de (data tas inte bort, bara visningen).
function isDeadlineOlderThanGrace(value = "") {
  const deadline = parseDeadline(value);
  if (!deadline) {
    return false;
  }

  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 2);
  return deadline < toLocalIsoDate(cutoff);
}

function daysUntilDeadline(value = "") {
  const deadline = parseDeadline(value);
  if (!deadline) {
    return null;
  }

  const [year, month, day] = deadline.split("-").map(Number);
  const target = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

function containsExcludedNonDoctorSignals(value = "") {
  return /sjukskotersk|underskotersk|skotersk|barnmorsk|omvardnad|nurse|nursing/i.test(
    normalizeLookup(value)
  );
}

function ensureJobJumpControls() {
  if (elements.jobJumpControls) {
    return;
  }

  const controls = document.createElement("div");
  controls.className = "job-jump-controls";
  controls.setAttribute("aria-label", "Snabbnavigering mellan annonser");

  const upButton = document.createElement("button");
  upButton.type = "button";
  upButton.className = "job-jump-button";
  upButton.setAttribute("aria-label", "Hoppa till föregående annons");
  upButton.title = "Föregående annons";
  upButton.append(createIcon("chevron-up"));

  const downButton = document.createElement("button");
  downButton.type = "button";
  downButton.className = "job-jump-button";
  downButton.setAttribute("aria-label", "Hoppa till nästa annons");
  downButton.title = "Nästa annons";
  downButton.append(createIcon("chevron-down"));

  upButton.addEventListener("click", () => {
    wakeJobJumpControls();
    jumpBetweenJobCards(-1);
  });

  downButton.addEventListener("click", () => {
    wakeJobJumpControls();
    jumpBetweenJobCards(1);
  });

  controls.addEventListener("pointerenter", wakeJobJumpControls);
  controls.addEventListener("focusin", wakeJobJumpControls);

  controls.append(upButton, downButton);
  document.body.append(controls);

  elements.jobJumpControls = controls;
  elements.jobJumpUpButton = upButton;
  elements.jobJumpDownButton = downButton;
}

function wakeJobJumpControls() {
  if (!elements.jobJumpControls) {
    return;
  }

  elements.jobJumpControls.classList.add("is-awake");
  window.clearTimeout(jobJumpWakeTimeout);
  jobJumpWakeTimeout = window.setTimeout(() => {
    elements.jobJumpControls?.classList.remove("is-awake");
  }, 1400);
}

function getRenderedJobCards() {
  return Array.from(document.querySelectorAll(".job-card")).filter(
    (card) => card instanceof HTMLElement && card.getClientRects().length
  );
}

function getJobJumpAnchor(cards = getRenderedJobCards()) {
  if (!cards.length) {
    return {
      cards,
      currentIndex: -1,
      currentTop: Number.POSITIVE_INFINITY,
    };
  }

  const nextIndex = cards.findIndex((card) => card.getBoundingClientRect().top > JOB_JUMP_THRESHOLD);
  const currentIndex = nextIndex === -1 ? cards.length - 1 : Math.max(0, nextIndex - 1);

  return {
    cards,
    currentIndex,
    currentTop: cards[currentIndex].getBoundingClientRect().top,
  };
}

function scrollToJobCard(card) {
  if (!card) {
    return;
  }

  const targetTop = Math.max(0, window.scrollY + card.getBoundingClientRect().top - JOB_JUMP_SCROLL_OFFSET);
  window.scrollTo({
    top: targetTop,
    behavior: "smooth",
  });
}

function jumpBetweenJobCards(direction) {
  const cards = getRenderedJobCards();
  if (!cards.length) {
    return;
  }

  const { currentIndex, currentTop } = getJobJumpAnchor(cards);
  if (currentIndex < 0) {
    return;
  }

  let targetIndex = currentIndex;

  if (direction < 0) {
    targetIndex =
      currentTop < JOB_JUMP_THRESHOLD - JOB_JUMP_TOP_TOLERANCE ? currentIndex : Math.max(0, currentIndex - 1);
  } else if (cards[0].getBoundingClientRect().top > JOB_JUMP_THRESHOLD) {
    targetIndex = 0;
  } else {
    targetIndex = Math.min(cards.length - 1, currentIndex + 1);
  }

  scrollToJobCard(cards[targetIndex]);
}

function updateJobJumpControls() {
  if (!elements.jobJumpControls || !elements.jobJumpUpButton || !elements.jobJumpDownButton) {
    return;
  }

  const cards = getRenderedJobCards();
  if (!cards.length) {
    elements.jobJumpControls.hidden = true;
    elements.jobJumpUpButton.disabled = true;
    elements.jobJumpDownButton.disabled = true;
    return;
  }

  elements.jobJumpControls.hidden = false;

  const { currentIndex, currentTop } = getJobJumpAnchor(cards);
  const firstCardTop = cards[0].getBoundingClientRect().top;
  const hasUpTarget =
    currentIndex > 0 || currentTop < JOB_JUMP_THRESHOLD - JOB_JUMP_TOP_TOLERANCE;
  const hasDownTarget =
    firstCardTop > JOB_JUMP_THRESHOLD || currentIndex < cards.length - 1;

  elements.jobJumpUpButton.disabled = !hasUpTarget;
  elements.jobJumpDownButton.disabled = !hasDownTarget;
}

function isUnknownLocation(location = "") {
  return unknownLocationLabels.has(normalizeLookup(location));
}

function toDate(value) {
  if (!value) {
    return null;
  }

  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// Formatterarna skapas en gång: att bygga en ny Intl.DateTimeFormat per anrop kostade
// över en sekund per rendering med ~1300 jobb.
const timestampFormatter = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium",
  timeStyle: "short",
});
const dateOnlyFormatter = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium",
});

function formatTimestamp(value) {
  const date = toDate(value);
  if (!date) {
    return value || "Ingen uppdatering ännu";
  }

  return timestampFormatter.format(date);
}

function formatDateOnly(value) {
  const date = toDate(value);
  if (!date) {
    return value || "Ej angivet";
  }

  return dateOnlyFormatter.format(date);
}

// Visar bara datum när klockslaget är exakt midnatt (källan angav då inget klockslag).
function formatPublicationDate(date) {
  return date && date.getHours() === 0 && date.getMinutes() === 0
    ? formatDateOnly(date)
    : formatTimestamp(date);
}

function isRelativePublicationValue(value = "") {
  return /(sedan|early applicant|actively hiring)/i.test(String(value));
}

function parsePublicationValue(value, fallbackTimestamp = null) {
  if (!value) {
    return null;
  }

  const normalized = String(value).trim();
  if (!normalized) {
    return null;
  }

  const isoDateTimeMatch = normalized.match(/\b20\d{2}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?\b/);
  if (isoDateTimeMatch) {
    return toDate(isoDateTimeMatch[0].replace(" ", "T"));
  }

  const isoDateMatch = normalized.match(/\b20\d{2}-\d{2}-\d{2}\b/);
  if (isoDateMatch) {
    return toDate(`${isoDateMatch[0]}T00:00:00`);
  }

  const directDate = toDate(normalized);
  if (directDate) {
    return directDate;
  }

  const relativeMatch = normalizeLookup(normalized).match(
    /(\d+)\s+(minut|minuter|timme|timmar|hour|hours|dag|dagar|day|days|vecka|veckor|week|weeks|manad|manader|month|months|ar|year|years)\s+sedan/
  );

  if (relativeMatch) {
    const amount = Number(relativeMatch[1]);
    const unit = relativeMatch[2];
    const base = toDate(fallbackTimestamp) ?? toDate(state.lastUpdated) ?? new Date();
    const result = new Date(base);

    if (/minut/.test(unit)) {
      result.setMinutes(result.getMinutes() - amount);
      return result;
    }

    // "timmar" måste fångas här: annars träffade /ar|year/ nedan och "15 timmar sedan" blev 15 år sedan.
    if (/^(?:timme|timmar|hour|hours)$/.test(unit)) {
      result.setHours(result.getHours() - amount);
      return result;
    }

    if (/dag|day/.test(unit)) {
      result.setDate(result.getDate() - amount);
      return result;
    }

    // "veckor" innehåller inte "vecka", så "2 veckor sedan" blev tidigare inget datum alls.
    if (/^(?:vecka|veckor|week|weeks)$/.test(unit)) {
      result.setDate(result.getDate() - amount * 7);
      return result;
    }

    if (/manad|month/.test(unit)) {
      result.setMonth(result.getMonth() - amount);
      return result;
    }

    if (/^(?:ar|year|years)$/.test(unit)) {
      result.setFullYear(result.getFullYear() - amount);
      return result;
    }
  }

  if (/be an early applicant|actively hiring/i.test(normalized)) {
    return toDate(fallbackTimestamp) ?? toDate(state.lastUpdated);
  }

  return null;
}

function buildPublicationLabel(rawValue, publicationDate, fallbackDate, isVerified) {
  if (rawValue && isVerified && !isRelativePublicationValue(rawValue)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(rawValue.trim())) {
      return `Publicerad ${formatDateOnly(publicationDate)}`;
    }

    return `Publicerad ${formatPublicationDate(publicationDate)}`;
  }

  if (rawValue && publicationDate && isRelativePublicationValue(rawValue)) {
    return `Publicerad cirka ${formatTimestamp(publicationDate)} · ${rawValue}`;
  }

  if (rawValue && !isVerified) {
    return `Datum på sidan: ${rawValue}`;
  }

  if (publicationDate) {
    return `Publicerad ${formatPublicationDate(publicationDate)}`;
  }

  if (fallbackDate) {
    return `Upptäckt ${formatTimestamp(fallbackDate)}`;
  }

  return "Ej angivet";
}

function getPublicationMeta(job) {
  const detectedDate = toDate(job.detectedAt) ?? toDate(job.firstSeenAt) ?? toDate(state.lastUpdated);
  // Vissa skrapare (Varbi m.fl.) har sparat sista ansökningsdag som publiceringsdatum.
  // Ett "publicerat" datum som är exakt sista dagen är därför inget publiceringsdatum.
  const deadline = parseDeadline(job.applicationDeadline);
  const publishedAtIsDeadline =
    Boolean(deadline) && String(job.publishedAt ?? "").trim().slice(0, 10) === deadline;
  const rawPublishedAt = publishedAtIsDeadline ? null : job.publishedAt ?? null;
  const parsedPublication = parsePublicationValue(rawPublishedAt, detectedDate);
  const now = Date.now();
  const isFutureLikePublication =
    Boolean(parsedPublication) && parsedPublication.getTime() > now + 24 * 60 * 60 * 1000;
  const verifiedPublicationDate = isFutureLikePublication ? null : parsedPublication;
  const referenceDate = verifiedPublicationDate ?? detectedDate;

  return {
    rawPublishedAt,
    publicationDate: verifiedPublicationDate,
    referenceDate,
    publicationLabel: buildPublicationLabel(
      rawPublishedAt ?? "",
      verifiedPublicationDate,
      detectedDate,
      Boolean(verifiedPublicationDate)
    ),
  };
}

function normalizeAccountId(value = "") {
  const trimmed = value.trim().toLowerCase();
  if (trimmed.includes("@")) {
    return trimmed.slice(0, 120);
  }

  return trimmed
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function resolveAccountMode(value = "") {
  if (looksLikeEmail(value)) {
    return "email";
  }

  if (isVipAccount(value)) {
    return "vip";
  }

  return null;
}

function getVipProfile(value = "") {
  const normalized = normalizeAccountId(value);
  return vipProfiles.find((profile) => profile.id === normalized) ?? null;
}

function isVipAccount(value = "") {
  return Boolean(getVipProfile(value));
}

function hasAccountData(account = {}) {
  return Boolean((account.bookmarks ?? []).length || Object.keys(account.statuses ?? {}).length);
}

function mergeUniqueValues(primary = [], fallback = []) {
  return Array.from(new Set([...(fallback ?? []), ...(primary ?? [])]));
}

function pickLatestTimestamp(...candidates) {
  return candidates
    .map((candidate) => toDate(candidate))
    .filter(Boolean)
    .sort((left, right) => right.getTime() - left.getTime())[0]
    ?.toISOString() ?? new Date().toISOString();
}

function mergeStatuses(primary = {}, fallback = {}) {
  const merged = { ...(fallback ?? {}), ...(primary ?? {}) };
  Object.entries(fallback ?? {}).forEach(([jobId, status]) => {
    if (!(jobId in (primary ?? {})) || primary[jobId] === "active") {
      merged[jobId] = status;
    }
  });
  return merged;
}

function normalizeNotificationIntervalValue(rawValue, unit = "hours") {
  const parsed = Number(rawValue);
  const fallback = unit === "days" ? 1 : 6;
  const bounded = Number.isFinite(parsed) ? Math.round(parsed) : fallback;
  const maximum = unit === "days" ? 90 : 720;
  return Math.min(maximum, Math.max(1, bounded));
}

function deriveNotificationInterval(settings = {}, legacyAccount = {}) {
  const explicitUnit = settings.intervalUnit === "days" ? "days" : settings.intervalUnit === "hours" ? "hours" : "";
  const rawFrequencyHours = Number(settings.frequencyHours ?? legacyAccount.notificationFrequencyHours ?? 6);

  let intervalUnit = explicitUnit;
  let intervalValue = Number(settings.intervalValue);

  if (!Number.isFinite(intervalValue) || intervalValue <= 0) {
    if (!intervalUnit) {
      intervalUnit = rawFrequencyHours >= 24 && rawFrequencyHours % 24 === 0 ? "days" : "hours";
    }
    intervalValue =
      intervalUnit === "days"
        ? Math.max(1, Math.round(rawFrequencyHours / 24))
        : Math.max(1, Math.round(rawFrequencyHours || 6));
  }

  if (!intervalUnit) {
    intervalUnit = rawFrequencyHours >= 24 && rawFrequencyHours % 24 === 0 ? "days" : "hours";
  }

  intervalValue = normalizeNotificationIntervalValue(intervalValue, intervalUnit);

  return {
    intervalUnit,
    intervalValue,
    frequencyHours: intervalUnit === "days" ? intervalValue * 24 : intervalValue,
  };
}

function createNotificationSettings() {
  const interval = deriveNotificationInterval({ intervalValue: 6, intervalUnit: "hours", frequencyHours: 6 });
  return {
    enabled: false,
    email: "",
    intervalUnit: interval.intervalUnit,
    intervalValue: interval.intervalValue,
    frequencyHours: interval.frequencyHours,
    templates: [],
    categories: [],
    syncMode: "local",
    syncedAt: null,
    confirmedAt: null,
    lastTestedAt: null,
    statusMessage: "",
  };
}

function normalizeNotificationSettings(settings = {}, legacyAccount = {}) {
  const interval = deriveNotificationInterval(settings, legacyAccount);
  const templatesCandidate = Array.isArray(settings.templates)
    ? settings.templates
    : [];
  const categoriesCandidate = Array.isArray(settings.categories)
    ? settings.categories
    : [];
  const emailCandidate = String(
    settings.email ?? legacyAccount.notificationEmail ?? legacyAccount.email ?? ""
  )
    .trim()
    .toLowerCase();
  const normalizedTemplates = templatesCandidate.filter((templateId) =>
    templates.some((template) => template.id === templateId)
  );
  const normalizedCategories = categoriesCandidate.filter((category) => categories.includes(category));

  return {
    enabled: Boolean(settings.enabled ?? legacyAccount.notificationsEnabled ?? false),
    email: looksLikeEmail(emailCandidate) ? emailCandidate : "",
    intervalUnit: interval.intervalUnit,
    intervalValue: interval.intervalValue,
    frequencyHours: interval.frequencyHours,
    templates: normalizedTemplates,
    categories: normalizedCategories,
    syncMode: settings.syncMode ?? "local",
    syncedAt: settings.syncedAt ?? null,
    confirmedAt: settings.confirmedAt ?? null,
    lastTestedAt: settings.lastTestedAt ?? null,
    statusMessage: settings.statusMessage ?? "",
  };
}

function mergeNotificationSettings(primary = {}, fallback = {}) {
  const normalizedPrimary = normalizeNotificationSettings(primary);
  const normalizedFallback = normalizeNotificationSettings(fallback);
  const primaryHasTemplates = Array.isArray(primary?.templates);
  const primaryHasCategories = Array.isArray(primary?.categories);

  return normalizeNotificationSettings({
    ...normalizedFallback,
    ...normalizedPrimary,
    enabled: Boolean(normalizedPrimary.enabled || normalizedFallback.enabled),
    frequencyHours: [6, 12, 24].includes(Number(normalizedPrimary.frequencyHours))
      ? Number(normalizedPrimary.frequencyHours)
      : Number(normalizedFallback.frequencyHours) || 6,
    templates: primaryHasTemplates ? normalizedPrimary.templates : normalizedFallback.templates,
    categories: primaryHasCategories ? normalizedPrimary.categories : normalizedFallback.categories,
    syncMode:
      normalizedPrimary.syncMode && normalizedPrimary.syncMode !== "local"
        ? normalizedPrimary.syncMode
        : normalizedFallback.syncMode ?? normalizedPrimary.syncMode ?? "local",
    syncedAt: normalizedPrimary.syncedAt ?? normalizedFallback.syncedAt ?? null,
    statusMessage: normalizedPrimary.statusMessage || normalizedFallback.statusMessage || "",
  });
}

function createAccountProfile(accountName = "") {
  return {
    name: accountName,
    bookmarks: [],
    statuses: {},
    notificationSettings: createNotificationSettings(),
    lastUsedAt: new Date().toISOString(),
  };
}

function normalizeAccountProfile(accountId, account = {}) {
  const base = createAccountProfile(account.name || accountId);
  return {
    ...base,
    ...account,
    name: account.name || base.name || accountId,
    bookmarks: Array.isArray(account.bookmarks) ? account.bookmarks : [],
    statuses: account.statuses && typeof account.statuses === "object" ? account.statuses : {},
    notificationSettings: normalizeNotificationSettings(account.notificationSettings, account),
  };
}

function mergeAccountProfiles(accountId, primary = {}, fallback = {}) {
  const normalizedPrimary = normalizeAccountProfile(accountId, primary);
  const normalizedFallback = normalizeAccountProfile(accountId, fallback);

  return normalizeAccountProfile(accountId, {
    ...normalizedFallback,
    ...normalizedPrimary,
    name: normalizedPrimary.name || normalizedFallback.name || accountId,
    bookmarks: mergeUniqueValues(normalizedPrimary.bookmarks, normalizedFallback.bookmarks),
    statuses: mergeStatuses(normalizedPrimary.statuses, normalizedFallback.statuses),
    notificationSettings: mergeNotificationSettings(
      normalizedPrimary.notificationSettings,
      normalizedFallback.notificationSettings
    ),
    lastUsedAt: pickLatestTimestamp(normalizedPrimary.lastUsedAt, normalizedFallback.lastUsedAt),
  });
}

function ensureAccountProfile(accountId, accountName = "") {
  state.accounts[accountId] = normalizeAccountProfile(
    accountId,
    state.accounts[accountId] ?? createAccountProfile(accountName)
  );
  return state.accounts[accountId];
}

function ensureVipProfiles() {
  vipProfiles.forEach((profile) => {
    ensureAccountProfile(profile.id, profile.label);
  });
}

function getActiveAccountProfile() {
  return state.activeAccountId ? ensureAccountProfile(state.activeAccountId, state.activeAccountName) : null;
}

function getActiveNotificationSettings() {
  return getActiveAccountProfile()?.notificationSettings ?? createNotificationSettings();
}

function getNotificationEmail(settings = getActiveNotificationSettings()) {
  const directEmail = String(settings?.email ?? "")
    .trim()
    .toLowerCase();
  if (looksLikeEmail(directEmail)) {
    return directEmail;
  }

  const accountEmail = String(state.activeAccountName ?? "")
    .trim()
    .toLowerCase();
  return looksLikeEmail(accountEmail) ? accountEmail : "";
}

function describeNotificationInterval(settings = getActiveNotificationSettings()) {
  const unit = settings.intervalUnit === "days" ? "days" : "hours";
  const value = normalizeNotificationIntervalValue(settings.intervalValue, unit);
  if (unit === "days") {
    return `${value} ${value === 1 ? "dag" : "dagar"}`;
  }

  return `${value} ${value === 1 ? "timme" : "timmar"}`;
}

function saveActiveAccountState() {
  if (!state.activeAccountId) {
    return;
  }

  state.accounts[state.activeAccountId] = {
    ...ensureAccountProfile(state.activeAccountId, state.activeAccountName),
    name: state.activeAccountName || state.activeAccountId,
    bookmarks: Array.from(state.bookmarks),
    statuses: state.statuses,
    lastUsedAt: new Date().toISOString(),
  };
}

function safeReadStoredState(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function extractAccountsFromStoredPayload(payload = {}) {
  const extractedAccounts = Object.fromEntries(
    Object.entries(payload.accounts ?? {}).map(([accountId, account]) => [
      accountId,
      normalizeAccountProfile(accountId, account),
    ])
  );

  const legacyBookmarks = Array.isArray(payload.bookmarks) ? payload.bookmarks : [];
  const legacyStatuses = payload.statuses && typeof payload.statuses === "object" ? payload.statuses : {};
  if (legacyBookmarks.length || Object.keys(legacyStatuses).length) {
    const fallbackName = String(payload.activeAccountName || payload.activeAccountId || "lokal-profil").trim();
    const fallbackId = normalizeAccountId(fallbackName) || "lokal-profil";
    extractedAccounts[fallbackId] = mergeAccountProfiles(fallbackId, extractedAccounts[fallbackId], {
      name: fallbackName || fallbackId,
      bookmarks: legacyBookmarks,
      statuses: legacyStatuses,
      lastUsedAt: payload.lastUsedAt ?? new Date().toISOString(),
    });
  }

  return {
    accounts: extractedAccounts,
    activeAccountId: normalizeAccountId(payload.activeAccountId || payload.activeAccountName || ""),
    activeAccountName: String(payload.activeAccountName || payload.activeAccountId || "").trim(),
  };
}

function recoverLegacyAccounts(currentPayload = null) {
  let recoveredAccounts = {};
  let recoveredActiveAccountId = "";
  let recoveredActiveAccountName = "";

  const mergePayload = (payload) => {
    if (!payload) {
      return;
    }

    const extracted = extractAccountsFromStoredPayload(payload);
    Object.entries(extracted.accounts).forEach(([accountId, account]) => {
      recoveredAccounts[accountId] = recoveredAccounts[accountId]
        ? mergeAccountProfiles(accountId, recoveredAccounts[accountId], account)
        : normalizeAccountProfile(accountId, account);
    });

    if (!recoveredActiveAccountId && extracted.activeAccountId) {
      recoveredActiveAccountId = extracted.activeAccountId;
    }

    if (!recoveredActiveAccountName && extracted.activeAccountName) {
      recoveredActiveAccountName = extracted.activeAccountName;
    }
  };

  mergePayload(currentPayload);
  legacyStorageKeys.forEach((key) => {
    mergePayload(safeReadStoredState(key));
  });

  return {
    accounts: recoveredAccounts,
    activeAccountId: recoveredActiveAccountId,
    activeAccountName: recoveredActiveAccountName,
  };
}

function pickLegacySeedAccount(vipAccountId) {
  const candidates = Object.entries(state.accounts).filter(
    ([accountId, account]) =>
      accountId !== vipAccountId &&
      !isVipAccount(accountId) &&
      !accountId.includes("@") &&
      hasAccountData(account)
  );
  if (!candidates.length) {
    return null;
  }

  const aliasMatch = candidates.find(([accountId]) => legacyLocalProfileIds.includes(accountId));
  if (aliasMatch) {
    return aliasMatch[1];
  }

  return candidates
    .sort((left, right) => {
      const leftTime = toDate(left[1]?.lastUsedAt)?.getTime() ?? 0;
      const rightTime = toDate(right[1]?.lastUsedAt)?.getTime() ?? 0;
      return rightTime - leftTime;
    })[0]?.[1] ?? null;
}

function recoverVipProfileIfNeeded(accountId) {
  if (!isVipAccount(accountId)) {
    return;
  }

  const vipProfile = getVipProfile(accountId);
  const currentProfile = ensureAccountProfile(accountId, vipProfile?.label ?? accountId);
  if (hasAccountData(currentProfile)) {
    return;
  }

  const seedAccount = pickLegacySeedAccount(accountId);
  if (!seedAccount) {
    return;
  }

  state.accounts[accountId] = mergeAccountProfiles(
    accountId,
    {
      ...currentProfile,
      name: vipProfile?.label ?? currentProfile.name ?? accountId,
    },
    {
      ...seedAccount,
      name: vipProfile?.label ?? accountId,
    }
  );
}

function loadAccountState(accountId) {
  const account = accountId ? ensureAccountProfile(accountId, state.activeAccountName) : null;
  state.bookmarks = new Set(account?.bookmarks ?? []);
  state.statuses = account?.statuses ?? {};
}

function setActiveAccount(accountName) {
  saveActiveAccountState();

  const normalizedId = normalizeAccountId(accountName);
  if (!normalizedId) {
    state.activeAccountId = "";
    state.activeAccountName = "";
    state.bookmarks = new Set();
    state.statuses = {};
    return;
  }

  ensureAccountProfile(normalizedId, accountName.trim());
  recoverVipProfileIfNeeded(normalizedId);

  state.activeAccountId = normalizedId;
  state.activeAccountName = state.accounts[normalizedId].name || accountName.trim() || normalizedId;
  loadAccountState(normalizedId);
}

function isSignedIn() {
  return Boolean(state.activeAccountId);
}

function looksLikeEmail(value = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());
}

// datetime-local vill ha lokal tid. toISOString() ger UTC och visade därför 07:00 i stället för 08:00.
function buildNextMondayEight() {
  const date = new Date();
  const day = date.getDay();
  const daysUntilMonday = ((8 - day) % 7) || 7;
  date.setDate(date.getDate() + daysUntilMonday);
  return `${toLocalIsoDate(date)}T08:00`;
}

function resolveCommuteDeparture(value = "") {
  const parsed = toDate(value);
  return parsed && parsed.getTime() > Date.now() ? value : buildNextMondayEight();
}

function loadStoredState() {
  try {
    const parsed = safeReadStoredState(storageKey);
    const recovered = recoverLegacyAccounts(parsed);

    if (!parsed && Object.keys(recovered.accounts).length === 0) {
      ensureVipProfiles();
      return;
    }

    if (parsed) {
      // Okända värden (gamla versioner) får inte krascha rubriken: fall tillbaka på standard.
      if (pipelineViews.some((view) => view.id === parsed.activePipeline)) {
        state.activePipeline = parsed.activePipeline;
      }
      if (ageFilters.some((filter) => filter.id === parsed.activeAgeFilter)) {
        state.activeAgeFilter = parsed.activeAgeFilter;
      }
      if (sortOptions.some((option) => option.id === parsed.activeSort)) {
        state.activeSort = parsed.activeSort;
      }
      if (typeof parsed.hideExpired === "boolean") {
        state.hideExpired = parsed.hideExpired;
      }
      if (typeof parsed.showConsultOnly === "boolean") {
        state.showConsultOnly = parsed.showConsultOnly;
      }

      const restoredTemplates = Array.isArray(parsed.activeTemplates)
        ? parsed.activeTemplates.filter((templateId) => templates.some((template) => template.id === templateId))
        : parsed.activeTemplate && parsed.activeTemplate !== "stockholm"
          ? templates.some((template) => template.id === parsed.activeTemplate)
            ? [parsed.activeTemplate]
            : []
          : [];
      state.activeTemplates = new Set(restoredTemplates);

      const restoredCategories = (parsed.activeCategories ?? []).filter((item) =>
        categories.includes(item)
      );
      state.activeCategories = new Set(restoredCategories);
      const restoredSpecialties = (parsed.activeSpecialties ?? []).filter((item) =>
        SPECIALTY_LABELS.includes(item)
      );
      state.activeSpecialties = new Set(restoredSpecialties);
      state.activeEmployers = new Set(
        (Array.isArray(parsed.activeEmployers) ? parsed.activeEmployers : []).filter(
          (item) => typeof item === "string" && item.trim()
        )
      );
      state.activeSources = new Set(Array.isArray(parsed.activeSources) ? parsed.activeSources : []);
      state.selectedCommuteJobId = parsed.selectedCommuteJobId ?? "";
      state.commuteOrigin = parsed.commuteOrigin ?? "";
      state.commuteDestination = parsed.commuteDestination ?? "";
      state.commuteDepartureAt = resolveCommuteDeparture(parsed.commuteDepartureAt);
    }

    state.accounts = recovered.accounts;
    state.activeAccountId =
      normalizeAccountId(parsed?.activeAccountId || recovered.activeAccountId || "") || "";
    state.activeAccountName =
      String(parsed?.activeAccountName || recovered.activeAccountName || "").trim() ||
      state.accounts[state.activeAccountId]?.name ||
      "";

    ensureVipProfiles();
    recoverVipProfileIfNeeded(state.activeAccountId);
    loadAccountState(state.activeAccountId);
  } catch (error) {
    console.warn("Kunde inte läsa sparat tillstånd", error);
    ensureVipProfiles();
  }
}

function persistState() {
  // Full lagringskvot eller privat läge i Safari kastar fel. Då ska knapparna ändå fungera,
  // bara utan att valen sparas.
  try {
    saveActiveAccountState();
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        activeTemplates: Array.from(state.activeTemplates),
        activePipeline: state.activePipeline,
        activeAgeFilter: state.activeAgeFilter,
        activeSort: state.activeSort,
        activeCategories: Array.from(state.activeCategories),
        activeSpecialties: Array.from(state.activeSpecialties),
        activeEmployers: Array.from(state.activeEmployers),
        activeSources: Array.from(state.activeSources),
        hideExpired: state.hideExpired,
        showConsultOnly: state.showConsultOnly,
        accounts: state.accounts,
        activeAccountId: state.activeAccountId,
        activeAccountName: state.activeAccountName,
        selectedCommuteJobId: state.selectedCommuteJobId,
        commuteOrigin: state.commuteOrigin,
        commuteDestination: state.commuteDestination,
        commuteDepartureAt: state.commuteDepartureAt,
      })
    );
  } catch (error) {
    console.warn("Kunde inte spara tillståndet i webbläsaren", error);
  }
}

// Dubblettnyckeln. Allmänna titlar ("Läkare", "ST-läkare") är inte samma jobb bara för att de heter lika:
// korta titlar kräver samma ort, och riktigt korta även samma arbetsgivare (annars hålls annonsen för sig).
function getDuplicateKey(job) {
  if (!job.duplicateHintKey) {
    return "";
  }

  const words = normalizeLookup(job.title || "").split(/[\s-]+/).filter(Boolean).length;
  if (words > 4) {
    return job.duplicateHintKey;
  }

  const location = normalizeLookup(job.location || "");
  if (words > 2) {
    return `${job.duplicateHintKey}|${location}`;
  }

  const employer = normalizeLookup(job.employer || "");
  return `${job.duplicateHintKey}|${location}|${employer || job.link || job.id}`;
}

// Samma långa titel i två olika regioner är två jobb (t.ex. "Specialistläkare i allmänmedicin
// sökes - långtidsuppdrag" på Gotland och i Karlstad). Har nyckeln jobb i flera kända regioner
// delas den per region; jobb utan känd region behåller grundnyckeln.
function buildDuplicateKeyMap(jobs) {
  const keys = new Map();
  const regionsByKey = new Map();

  jobs.forEach((job) => {
    const key = getDuplicateKey(job);
    keys.set(job, key);
    if (key && job.region) {
      if (!regionsByKey.has(key)) {
        regionsByKey.set(key, new Set());
      }
      regionsByKey.get(key).add(job.region);
    }
  });

  jobs.forEach((job) => {
    const key = keys.get(job);
    if (key && job.region && (regionsByKey.get(key)?.size ?? 0) > 1) {
      keys.set(job, `${key}|${normalizeLookup(job.region)}`);
    }
  });

  return keys;
}

function getMergedGroupKey(job, duplicateKeys, duplicateCounts) {
  const key = duplicateKeys.get(job) ?? "";
  const duplicateCount = key ? duplicateCounts.get(key) ?? 0 : 0;
  return duplicateCount > 1 ? `duplicate:${key}` : `history:${job.historyKey || job.id}`;
}

// Status och bokmärken sparas per sammanslagen annons. Gruppens id byts när en dubblett dyker upp
// eller försvinner, så varje annons har även alias (varje källannons historik-id) som följer med.
function buildJobAliasIds(groupKey, groupJobs, duplicateKeys) {
  const aliases = new Set([`group:${groupKey}`]);
  groupJobs.forEach((job) => {
    aliases.add(`group:history:${job.historyKey || job.id}`);
    const duplicateKey = duplicateKeys.get(job);
    if (duplicateKey) {
      aliases.add(`group:duplicate:${duplicateKey}`);
      aliases.add(`group:duplicate:${getDuplicateKey(job)}`);
    }
  });
  return Array.from(aliases);
}

function buildSourceEntries(groupJobs) {
  const entries = groupJobs.map((job) => {
    const publication = getPublicationMeta(job);

    return {
      sourceId: job.sourceId,
      sourceName: job.sourceName,
      title: job.title,
      location: job.location,
      link: job.link,
      rawPublishedAt: publication.rawPublishedAt,
      publicationDate: publication.publicationDate,
      referenceDate: publication.referenceDate,
      publicationLabel: publication.publicationLabel,
      detectedAt: job.detectedAt,
      firstSeenAt: job.firstSeenAt,
      roleSummary: job.roleSummary ?? "",
      roleLabel: job.roleLabel ?? job.category ?? "Läkare",
      category: job.category ?? "Legitimerad läkare",
      detailSnippet: job.detailSnippet ?? "",
      employer: job.employer ?? "",
      startInfo: job.startInfo ?? "",
      applicationDeadline: job.applicationDeadline ?? "",
      contacts: Array.isArray(job.contacts) ? job.contacts : [],
    };
  });

  entries.sort((left, right) => {
    if (left.referenceDate && right.referenceDate) {
      const difference = left.referenceDate.getTime() - right.referenceDate.getTime();
      if (difference !== 0) {
        return difference;
      }
    }

    if (left.referenceDate && !right.referenceDate) {
      return -1;
    }

    if (!left.referenceDate && right.referenceDate) {
      return 1;
    }

    return left.sourceName.localeCompare(right.sourceName, "sv");
  });

  return entries;
}

function getCategorySpecificity(category = "") {
  const map = {
    Specialist: 5,
    "ST-läkare": 4,
    "BT-läkare": 3,
    Underläkare: 2,
    "Legitimerad läkare": 1,
  };

  return map[category] ?? 0;
}

function pickPreferredCategory(groupJobs) {
  return [...groupJobs]
    .sort((left, right) => getCategorySpecificity(right.category) - getCategorySpecificity(left.category))[0]
    ?.category;
}

function pickRoleSummary(groupJobs, sourceEntries) {
  return (
    sourceEntries.find((entry) => entry.roleSummary)?.roleSummary ??
    groupJobs.find((job) => job.roleSummary)?.roleSummary ??
    "Ingen kort sammanfattning kunde utläsas ännu."
  );
}

function pickRoleLabel(groupJobs, sourceEntries, category) {
  return (
    sourceEntries.find((entry) => entry.roleLabel)?.roleLabel ??
    groupJobs.find((job) => job.roleLabel)?.roleLabel ??
    category ??
    "Läkare"
  );
}

function buildContactKey(contact) {
  return [
    normalizeLookup(contact.name || ""),
    normalizeLookup(contact.email || ""),
    normalizeLookup(contact.phone || ""),
  ].join("|");
}

function combineContacts(groupJobs) {
  const combined = [];
  const seen = new Set();

  groupJobs.forEach((job) => {
    (job.contacts ?? []).forEach((contact) => {
      const key = buildContactKey(contact);
      if (!key || seen.has(key)) {
        return;
      }

      seen.add(key);
      combined.push(contact);
    });
  });

  return combined;
}

function pickBestLocation(groupJobs, sourceEntries) {
  const candidateFromEntries = sourceEntries.find((entry) => !isUnknownLocation(entry.location));
  if (candidateFromEntries) {
    return candidateFromEntries.location;
  }

  const candidateFromJobs = groupJobs.find((job) => !isUnknownLocation(job.location));
  if (candidateFromJobs) {
    return candidateFromJobs.location;
  }

  return sourceEntries[0]?.location ?? groupJobs[0]?.location ?? "Okänd ort";
}

function buildMergedJob(groupKey, groupJobs, duplicateKeys = new Map()) {
  const sourceEntries = buildSourceEntries(groupJobs);
  const primaryEntry = sourceEntries.find((entry) => entry.publicationDate) ?? sourceEntries[0] ?? null;
  const sourceIds = Array.from(new Set(sourceEntries.map((entry) => entry.sourceId)));
  const sourceNames = Array.from(new Set(sourceEntries.map((entry) => entry.sourceName)));
  const category = pickPreferredCategory(groupJobs) ?? "Legitimerad läkare";
  const datedPublicationEntries = sourceEntries.filter((entry) => entry.publicationDate);
  const datedReferenceEntries = sourceEntries.filter((entry) => entry.referenceDate);
  const oldestPublicationDate =
    datedPublicationEntries[0]?.publicationDate ?? datedReferenceEntries[0]?.referenceDate ?? null;
  const latestPublicationDate =
    [...datedPublicationEntries].reverse()[0]?.publicationDate ??
    [...datedReferenceEntries].reverse()[0]?.referenceDate ??
    null;
  const firstSeenAt =
    groupJobs
      .map((job) => toDate(job.firstSeenAt))
      .filter(Boolean)
      .sort((left, right) => left.getTime() - right.getTime())[0] ?? null;
  const timesSeenAcrossRefreshes = Math.max(...groupJobs.map((job) => job.timesSeenAcrossRefreshes ?? 1), 1);
  const location = pickBestLocation(groupJobs, sourceEntries);
  const contacts = combineContacts(groupJobs);
  const roleSummary = pickRoleSummary(groupJobs, sourceEntries);
  const roleLabel = pickRoleLabel(groupJobs, sourceEntries, category);
  const employerCandidate =
    sourceEntries.find((entry) => entry.employer)?.employer ??
    groupJobs.find((job) => job.employer)?.employer ??
    "";
  const employer =
    employerCandidate && normalizeLookup(employerCandidate) !== normalizeLookup(location)
      ? employerCandidate
      : "";
  const startInfo =
    sourceEntries.find((entry) => entry.startInfo)?.startInfo ??
    groupJobs.find((job) => job.startInfo)?.startInfo ??
    "";
  const specialties = classifySpecialties({
    primaryText: [primaryEntry?.title ?? groupJobs[0]?.title ?? "", roleLabel, roleSummary].join(" "),
    fallbackText: groupJobs.map((job) => job.rawContext ?? "").join(" ").slice(0, 3000),
  });
  const applicationDeadline =
    sourceEntries.find((entry) => entry.applicationDeadline)?.applicationDeadline ??
    groupJobs.find((job) => job.applicationDeadline)?.applicationDeadline ??
    "";

  const region = groupJobs.find((job) => job.region)?.region ?? null;
  const title = primaryEntry?.title ?? groupJobs[0]?.title ?? "Okänd annons";

  return {
    id: `group:${groupKey}`,
    aliasIds: buildJobAliasIds(groupKey, groupJobs, duplicateKeys),
    // Serverns egna id:n för annonserna i gruppen, huvudannonsen först (används av /api/interest).
    sourceJobIds: Array.from(
      new Set(
        [groupJobs.find((job) => job.link === primaryEntry?.link)?.id, ...groupJobs.map((job) => job.id)].filter(Boolean)
      )
    ),
    groupKey,
    title,
    category,
    roleLabel,
    roleSummary,
    specialties,
    location,
    employer,
    startInfo,
    applicationDeadline,
    stockholmMatch: groupJobs.some((job) => job.stockholmMatch),
    uppsalaMatch: groupJobs.some((job) => job.uppsalaMatch),
    region,
    sourceEntries,
    sourceIds,
    sourceNames,
    sourceName: sourceEntries.length === 1 ? primaryEntry?.sourceName ?? "Okänd källa" : `${sourceEntries.length} källor`,
    link: safeUrl(primaryEntry?.link ?? "#"),
    oldestPublicationDate,
    latestPublicationDate,
    oldestPublicationLabel: primaryEntry?.publicationLabel ?? "Ej angivet",
    isDuplicate: sourceEntries.length > 1,
    duplicateCount: sourceEntries.length,
    seenBefore: groupJobs.some((job) => job.seenBefore),
    firstSeenAt,
    contacts,
    firstSeenSource:
      groupJobs.find((job) => job.firstSeenSource)?.firstSeenSource ?? sourceNames[0] ?? "Okänd källa",
    timesSeenAcrossRefreshes,
    // Normaliserad (utan å/ä/ö-skillnader) så att "lakare" hittar "läkare".
    searchText: normalizeLookup(
      [
        title,
        location,
        region ?? "",
        category,
        roleLabel,
        roleSummary,
        employer,
        startInfo,
        ...specialties,
        ...sourceNames,
        ...contacts.flatMap((contact) => [contact.name ?? "", contact.role ?? "", contact.email ?? ""]),
      ].join(" ")
    ),
  };
}

// Den sammanslagna listan beror bara på jobbdatan (och tidpunkten för senaste uppdatering).
// Den byggdes tidigare om ~8 gånger per rendering, alltså vid varje tangenttryck i sökfältet.
let groupedJobsCache = { jobs: null, lastUpdated: undefined, value: [] };

function getGroupedJobs() {
  if (groupedJobsCache.jobs === state.jobs && groupedJobsCache.lastUpdated === state.lastUpdated) {
    return groupedJobsCache.value;
  }

  const duplicateKeys = buildDuplicateKeyMap(state.jobs);
  const duplicateCounts = new Map();

  state.jobs.forEach((job) => {
    const key = duplicateKeys.get(job);
    if (!key) {
      return;
    }

    duplicateCounts.set(key, (duplicateCounts.get(key) ?? 0) + 1);
  });

  const groupedJobs = new Map();

  state.jobs.forEach((job) => {
    const groupKey = getMergedGroupKey(job, duplicateKeys, duplicateCounts);
    if (!groupedJobs.has(groupKey)) {
      groupedJobs.set(groupKey, []);
    }

    groupedJobs.get(groupKey).push(job);
  });

  const value = Array.from(groupedJobs.entries())
    .map(([groupKey, groupJobs]) => buildMergedJob(groupKey, groupJobs, duplicateKeys))
    .filter((job) => {
      const combinedSignals = [
        job.title,
        job.category,
        job.roleLabel,
        job.roleSummary,
        ...job.sourceEntries.flatMap((entry) => [
          entry.title,
          entry.roleLabel,
          entry.roleSummary,
          entry.detailSnippet,
        ]),
      ].join(" ");

      return !containsExcludedNonDoctorSignals(combinedSignals);
    });

  groupedJobsCache = { jobs: state.jobs, lastUpdated: state.lastUpdated, value };
  return value;
}

function getJobAliasIds(job) {
  return job?.aliasIds?.length ? job.aliasIds : [job?.id].filter(Boolean);
}

function getPipelineStatus(job) {
  if (typeof job === "string") {
    return state.statuses[job] ?? "active";
  }

  for (const aliasId of [job.id, ...getJobAliasIds(job)]) {
    if (state.statuses[aliasId]) {
      return state.statuses[aliasId];
    }
  }

  return "active";
}

function setPipelineStatus(job, statusId) {
  getJobAliasIds(job).forEach((aliasId) => {
    if (statusId === "active") {
      delete state.statuses[aliasId];
    } else {
      state.statuses[aliasId] = statusId;
    }
  });
}

function isJobBookmarked(job) {
  return getJobAliasIds(job).some((aliasId) => state.bookmarks.has(aliasId));
}

function setJobBookmarked(job, bookmarked) {
  getJobAliasIds(job).forEach((aliasId) => {
    if (bookmarked) {
      state.bookmarks.add(aliasId);
    } else {
      state.bookmarks.delete(aliasId);
    }
  });
}

function matchesTemplate(job) {
  if (state.activeTemplates.size === 0 || state.activeTemplates.has("hela-sverige")) {
    return true;
  }

  return (
    (state.activeTemplates.has("stockholm") && job.stockholmMatch) ||
    (state.activeTemplates.has("uppsala") && job.uppsalaMatch) ||
    templates.some(
      (template) => template.region && state.activeTemplates.has(template.id) && job.region === template.region
    )
  );
}

function matchesPipeline(job) {
  const status = getPipelineStatus(job);

  if (state.activePipeline === "all") {
    return status === "active";
  }

  if (state.activePipeline === "bookmarks") {
    return isJobBookmarked(job);
  }

  return status === state.activePipeline;
}

// Varje ord i sökningen måste finnas någonstans i annonsen, så "BT Stockholm" fungerar.
function getSearchTokens() {
  return normalizeLookup(state.searchQuery).split(" ").filter(Boolean);
}

function matchesSearch(job) {
  const tokens = getSearchTokens();
  if (!tokens.length) {
    return true;
  }

  return tokens.every((token) => job.searchText.includes(token));
}

function matchesCategoryFilter(job) {
  return state.activeCategories.size === 0 || state.activeCategories.has(job.category);
}

// Konsultuppdrag: annonstitlar från bemanningsföretag som erbjuder kortare uppdrag.
function isConsultJob(title = "") {
  return /konsultuppdrag|konsult\s*uppdrag|\buppdrag\s+hos\b/i.test(title);
}

function matchesConsultFilter(job) {
  if (!state.showConsultOnly) return true;
  return isConsultJob(job.title || "");
}

function matchesSpecialtyFilter(job) {
  return (
    state.activeSpecialties.size === 0 ||
    job.specialties.some((specialty) => state.activeSpecialties.has(specialty))
  );
}

// Arbetsgivarnamnet används som filternyckel. Tomt namn samlas under "Ej angivet".
function getEmployerKey(job) {
  return formatEmployerName(job.employer) || "Ej angivet";
}

function matchesEmployerFilter(job) {
  return state.activeEmployers.size === 0 || state.activeEmployers.has(getEmployerKey(job));
}

function matchesDeadlineFilter(job) {
  return !state.hideExpired || !isDeadlineOlderThanGrace(job.applicationDeadline);
}

function matchesSourceFilter(job) {
  return state.activeSources.size === 0
    ? true
    : job.sourceIds.some((sourceId) => state.activeSources.has(sourceId));
}

function getJobReferenceDate(job) {
  return job.latestPublicationDate ?? job.oldestPublicationDate ?? null;
}

function matchesAgeFilter(job) {
  if (state.activeAgeFilter === "all") {
    return true;
  }

  const referenceDate = getJobReferenceDate(job);
  if (!referenceDate) {
    return false;
  }

  const now = new Date();

  if (state.activeAgeFilter === "24h") {
    return now.getTime() - referenceDate.getTime() <= 24 * 60 * 60 * 1000;
  }

  if (state.activeAgeFilter === "month") {
    return (
      referenceDate.getFullYear() === now.getFullYear() &&
      referenceDate.getMonth() === now.getMonth()
    );
  }

  if (state.activeAgeFilter === "2months") {
    const threshold = new Date(now);
    threshold.setMonth(threshold.getMonth() - 2);
    return referenceDate.getTime() >= threshold.getTime();
  }

  return true;
}

function compareJobsForSort(left, right) {
  if (state.activeSort === "title") {
    return left.title.localeCompare(right.title, "sv");
  }

  if (state.activeSort === "deadline") {
    // Närmast sista ansökningsdag först; annonser utan datum hamnar sist.
    const leftDeadline = parseDeadline(left.applicationDeadline) || "9999-12-31";
    const rightDeadline = parseDeadline(right.applicationDeadline) || "9999-12-31";
    if (leftDeadline !== rightDeadline) {
      return leftDeadline < rightDeadline ? -1 : 1;
    }
  } else if (state.activeSort === "latest") {
    const leftDate = left.latestPublicationDate?.getTime() ?? Number.NEGATIVE_INFINITY;
    const rightDate = right.latestPublicationDate?.getTime() ?? Number.NEGATIVE_INFINITY;
    if (leftDate !== rightDate) {
      return rightDate - leftDate;
    }
  } else {
    const leftDate = left.oldestPublicationDate?.getTime() ?? Number.POSITIVE_INFINITY;
    const rightDate = right.oldestPublicationDate?.getTime() ?? Number.POSITIVE_INFINITY;
    if (leftDate !== rightDate) {
      return leftDate - rightDate;
    }
  }

  if (left.duplicateCount !== right.duplicateCount) {
    return right.duplicateCount - left.duplicateCount;
  }

  return left.title.localeCompare(right.title, "sv");
}

function getFilteredJobs() {
  return getGroupedJobs()
    .filter(
      (job) =>
        matchesCategoryFilter(job) &&
        matchesConsultFilter(job) &&
        matchesSpecialtyFilter(job) &&
        matchesEmployerFilter(job) &&
        matchesTemplate(job) &&
        matchesPipeline(job) &&
        matchesSearch(job) &&
        matchesAgeFilter(job) &&
        matchesDeadlineFilter(job) &&
        matchesSourceFilter(job)
    )
    .sort(compareJobsForSort);
}

function getStatusCounts() {
  const counts = {
    active: 0,
    bookmarks: 0,
    interested: 0,
    applied: 0,
    interview: 0,
    rejected: 0,
    not_interested: 0,
  };

  getGroupedJobs().forEach((job) => {
    const status = getPipelineStatus(job);

    if (status === "active") {
      counts.active += 1;
    }

    if (status === "interested") {
      counts.interested += 1;
    }

    if (status === "applied") {
      counts.applied += 1;
    }

    if (status === "interview") {
      counts.interview += 1;
    }

    if (status === "rejected") {
      counts.rejected += 1;
    }

    if (status === "not_interested") {
      counts.not_interested += 1;
    }

    if (isJobBookmarked(job)) {
      counts.bookmarks += 1;
    }
  });

  return counts;
}

// Siffrorna på filterknapparna räknas med alla andra filter aktiva, men inte filtret själv,
// så att "Kardiologi 12" betyder att ett klick ger 12 träffar.
function matchesBaseFilters(job) {
  return (
    matchesTemplate(job) &&
    matchesSearch(job) &&
    matchesAgeFilter(job) &&
    matchesDeadlineFilter(job)
  );
}

function getJobsForCounts() {
  return getGroupedJobs().filter(
    (job) =>
      matchesBaseFilters(job) &&
      matchesSourceFilter(job) &&
      matchesSpecialtyFilter(job) &&
      matchesEmployerFilter(job)
  );
}

function getJobsForSpecialtyCounts() {
  return getGroupedJobs().filter(
    (job) =>
      matchesBaseFilters(job) &&
      matchesSourceFilter(job) &&
      matchesCategoryFilter(job) &&
      matchesEmployerFilter(job)
  );
}

function getJobsForSourceCounts() {
  return getGroupedJobs().filter(
    (job) =>
      matchesBaseFilters(job) &&
      matchesCategoryFilter(job) &&
      matchesSpecialtyFilter(job) &&
      matchesEmployerFilter(job)
  );
}

// Arbetsgivarräknaren använder övriga filter men inte sitt eget, så man ser vad som finns kvar att välja.
function getJobsForEmployerCounts() {
  return getGroupedJobs().filter(
    (job) =>
      matchesBaseFilters(job) &&
      matchesSourceFilter(job) &&
      matchesCategoryFilter(job) &&
      matchesSpecialtyFilter(job)
  );
}

function countByCategory() {
  const counts = Object.fromEntries(categories.map((category) => [category, 0]));
  getJobsForCounts().forEach((job) => {
    counts[job.category] = (counts[job.category] ?? 0) + 1;
  });
  return counts;
}

function countExpiredJobs() {
  return getGroupedJobs().filter((job) => isDeadlineOlderThanGrace(job.applicationDeadline)).length;
}

function countBySource() {
  const counts = {};

  getJobsForSourceCounts().forEach((job) => {
    job.sourceIds.forEach((sourceId) => {
      counts[sourceId] = (counts[sourceId] ?? 0) + 1;
    });
  });

  return counts;
}

function renderTemplates() {
  elements.templateButtons.innerHTML = "";

  templates.forEach((template) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `template-button ${state.activeTemplates.has(template.id) ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", state.activeTemplates.has(template.id) ? "true" : "false");
    button.textContent = template.label;
    button.title = template.description;
    button.addEventListener("click", () => {
      if (state.activeTemplates.has(template.id)) {
        state.activeTemplates.delete(template.id);
      } else {
        state.activeTemplates.add(template.id);
      }
      persistState();
      render();
    });
    elements.templateButtons.append(button);
  });
}

function renderPipelineTabs() {
  const statusCounts = getStatusCounts();
  const countMap = {
    all: statusCounts.active,
    bookmarks: statusCounts.bookmarks,
    interested: statusCounts.interested,
    applied: statusCounts.applied,
    interview: statusCounts.interview,
    rejected: statusCounts.rejected,
    not_interested: statusCounts.not_interested,
  };

  elements.pipelineTabs.innerHTML = "";

  pipelineViews.forEach((view) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `pipeline-tab ${state.activePipeline === view.id ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", state.activePipeline === view.id ? "true" : "false");
    button.innerHTML = `<span>${escapeHtml(view.label)}</span><strong>${countMap[view.id] ?? 0}</strong>`;
    button.addEventListener("click", () => {
      state.activePipeline = view.id;
      persistState();
      render();
    });
    elements.pipelineTabs.append(button);
  });
}

function renderSpecialtyFilters() {
  if (!elements.specialtyFilters) {
    return;
  }

  const counts = {};
  getJobsForSpecialtyCounts().forEach((job) => {
    job.specialties.forEach((label) => {
      counts[label] = (counts[label] ?? 0) + 1;
    });
  });

  elements.specialtyFilters.innerHTML = "";

  const normalizedQuery = normalizeLookup(state.specialtySearchQuery);
  const matchingLabels = SPECIALTY_LABELS.filter(
    (label) =>
      !normalizedQuery ||
      state.activeSpecialties.has(label) ||
      normalizeLookup(label).includes(normalizedQuery)
  );

  matchingLabels.forEach((label) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `category-pill specialty-pill ${state.activeSpecialties.has(label) ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", state.activeSpecialties.has(label) ? "true" : "false");
    button.innerHTML = `<span>${escapeHtml(label)}</span><strong>${counts[label] ?? 0}</strong>`;
    button.addEventListener("click", () => {
      if (state.activeSpecialties.has(label)) {
        state.activeSpecialties.delete(label);
      } else {
        state.activeSpecialties.add(label);
      }

      persistState();
      render();
    });
    elements.specialtyFilters.append(button);
  });
}

function renderEmployerFilters() {
  if (!elements.employerFilters) {
    return;
  }

  const counts = new Map();
  getJobsForEmployerCounts().forEach((job) => {
    const key = getEmployerKey(job);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });

  // Valda arbetsgivare visas alltid, även om de inte längre har träffar.
  state.activeEmployers.forEach((key) => {
    if (!counts.has(key)) {
      counts.set(key, 0);
    }
  });

  const normalizedQuery = normalizeLookup(state.employerSearchQuery);
  const entries = Array.from(counts.entries())
    .filter(
      ([key]) =>
        !normalizedQuery || state.activeEmployers.has(key) || normalizeLookup(key).includes(normalizedQuery)
    )
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], "sv"));

  elements.employerFilters.innerHTML = "";

  entries.forEach(([key, count]) => {
    const isActive = state.activeEmployers.has(key);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `category-pill employer-pill ${isActive ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", isActive ? "true" : "false");
    button.innerHTML = `<span>${escapeHtml(key)}</span><strong>${count}</strong>`;
    button.addEventListener("click", () => {
      if (state.activeEmployers.has(key)) {
        state.activeEmployers.delete(key);
      } else {
        state.activeEmployers.add(key);
      }

      persistState();
      render();
    });
    elements.employerFilters.append(button);
  });
}

function renderCategoryFilters() {
  const counts = countByCategory();
  elements.categoryFilters.innerHTML = "";

  categories.forEach((category) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `category-pill ${state.activeCategories.has(category) ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", state.activeCategories.has(category) ? "true" : "false");
    button.innerHTML = `<span>${escapeHtml(category)}</span><strong>${counts[category] ?? 0}</strong>`;
    button.addEventListener("click", () => {
      if (state.activeCategories.has(category)) {
        state.activeCategories.delete(category);
      } else {
        state.activeCategories.add(category);
      }

      persistState();
      render();
    });
    elements.categoryFilters.append(button);
  });

  // Konsultuppdrag-toggle: visar bara annonser med konsultuppdrag i titeln.
  const consultCount = getGroupedJobs().filter((job) => isConsultJob(job.title || "")).length;
  const consultButton = document.createElement("button");
  consultButton.type = "button";
  consultButton.className = `category-pill consult-pill ${state.showConsultOnly ? "is-active" : ""}`;
  consultButton.setAttribute("aria-pressed", state.showConsultOnly ? "true" : "false");
  consultButton.innerHTML = `<span>Konsultuppdrag</span><strong>${consultCount}</strong>`;
  consultButton.addEventListener("click", () => {
    state.showConsultOnly = !state.showConsultOnly;
    persistState();
    render();
  });
  elements.categoryFilters.append(consultButton);
}

function renderAgeFilters() {
  elements.ageFilters.innerHTML = "";

  ageFilters.forEach((filter) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `category-pill ${state.activeAgeFilter === filter.id ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", state.activeAgeFilter === filter.id ? "true" : "false");
    button.textContent = filter.label;
    button.addEventListener("click", () => {
      state.activeAgeFilter = filter.id;
      persistState();
      render();
    });
    elements.ageFilters.append(button);
  });

  // Annonser vars sista ansökningsdag har passerat döljs som standard.
  const expiredCount = countExpiredJobs();
  const expiredButton = document.createElement("button");
  expiredButton.type = "button";
  expiredButton.className = `category-pill expired-toggle ${state.hideExpired ? "is-active" : ""}`;
  expiredButton.setAttribute("aria-pressed", state.hideExpired ? "true" : "false");
  expiredButton.title = "Döljer annonser där sista ansökningsdag passerades för mer än 2 månader sedan.";
  expiredButton.innerHTML = `<span>Dölj utgångna (över 2 mån)</span><strong>${expiredCount}</strong>`;
  expiredButton.addEventListener("click", () => {
    state.hideExpired = !state.hideExpired;
    persistState();
    render();
  });
  elements.ageFilters.append(expiredButton);
}

function renderSourceList() {
  const sourceCounts = countBySource();
  elements.sourceList.innerHTML = "";

  state.sourceSummaries.forEach((source) => {
    const isVisible = state.activeSources.has(source.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = `source-item ${isVisible ? "is-active" : ""}`;
    button.setAttribute("aria-pressed", isVisible ? "true" : "false");
    button.dataset.status = source.status;
    // Siffran är träffar med nuvarande filter; texten är vad källan gav vid senaste hämtningen.
    button.innerHTML = `
      <div class="source-item-top">
        <strong>${escapeHtml(source.name)}</strong>
        <span title="Träffar med nuvarande filter">${sourceCounts[source.id] ?? 0}</span>
      </div>
      <p>${escapeHtml(source.message)}</p>
    `;

    button.addEventListener("click", () => {
      if (state.activeSources.has(source.id)) {
        state.activeSources.delete(source.id);
      } else {
        state.activeSources.add(source.id);
      }

      persistState();
      render();
    });

    elements.sourceList.append(button);
  });
}

function renderNotificationButtons(container, items, activeValues, className, onToggle) {
  if (!container) {
    return;
  }

  container.innerHTML = "";

  items.forEach((item) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `${className} ${activeValues.has(item.id) ? "is-active" : ""}`;
    button.textContent = item.label;
    button.ariaPressed = activeValues.has(item.id) ? "true" : "false";
    button.disabled = !isSignedIn();
    button.addEventListener("click", () => onToggle(item.id));
    container.append(button);
  });
}

async function hydrateNotificationSettingsFromServer() {
  const account = getActiveAccountProfile();
  if (!account) {
    return;
  }

  try {
    if (!hasBackendApi()) {
      return;
    }

    const query = new URLSearchParams({ profileId: state.activeAccountId });
    const notificationEmail = getNotificationEmail(account.notificationSettings);
    if (notificationEmail) {
      query.set("email", notificationEmail);
    }

    const response = await fetch(`./api/subscriptions?${query.toString()}`, {
      headers: {
        accept: "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`API-fel ${response.status}`);
    }

    const payload = await response.json();
    if (!payload.subscription) {
      return;
    }

    account.notificationSettings = normalizeNotificationSettings({
      ...account.notificationSettings,
      ...payload.subscription.notifications,
      email: payload.subscription.email ?? notificationEmail,
      confirmedAt: payload.subscription.confirmedAt ?? null,
      lastTestedAt: payload.subscription.lastTestedAt ?? account.notificationSettings.lastTestedAt ?? null,
      syncMode: "server",
      syncedAt: payload.subscription.updatedAt ?? new Date().toISOString(),
      statusMessage: `Prenumerationen är kopplad till ${payload.subscription.email}.`,
    });
    persistState();
    renderAccountPanel();
  } catch {
    // Lokal fallback: behåll webbläsarens värden.
  }
}

async function syncNotificationSettings({ sendWelcome = true } = {}) {
  const account = getActiveAccountProfile();
  if (!account) {
    return false;
  }

  const notificationSettings = normalizeNotificationSettings(account.notificationSettings, account);
  const notificationEmail = getNotificationEmail(notificationSettings);
  if (!looksLikeEmail(notificationEmail)) {
    account.notificationSettings = normalizeNotificationSettings({
      ...notificationSettings,
      syncMode: "local",
      syncedAt: null,
      statusMessage: "Fyll i en giltig e-postadress innan du sparar prenumerationen.",
    });
    persistState();
    renderAccountPanel();
    return false;
  }

  account.notificationSettings = normalizeNotificationSettings({
    ...notificationSettings,
    email: notificationEmail,
  });

  try {
    if (!hasBackendApi()) {
      throw new Error("Statisk version utan backend");
    }

    const response = await fetch("./api/subscriptions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        email: notificationEmail,
        profileId: state.activeAccountId,
        profileName: state.activeAccountName,
        sendWelcome,
        notifications: account.notificationSettings,
      }),
    });

    if (!response.ok) {
      throw new Error(`API-fel ${response.status}`);
    }

    const payload = await response.json();
    account.notificationSettings = normalizeNotificationSettings({
      ...account.notificationSettings,
      email: payload.subscription?.email ?? notificationEmail,
      confirmedAt: payload.subscription?.confirmedAt ?? null,
      syncMode: "server",
      syncedAt: payload.subscription?.updatedAt ?? new Date().toISOString(),
      statusMessage:
        payload.message ??
        `E-postnotiser är synkade för ${notificationEmail}. Avslutslänk skickas med i varje mail.`,
    });
  } catch {
    account.notificationSettings = normalizeNotificationSettings({
      ...account.notificationSettings,
      email: notificationEmail,
      syncMode: "local",
      syncedAt: null,
      statusMessage: account.notificationSettings.enabled
        ? "Inställningen är sparad på kontot här i webbläsaren. Riktiga mailutskick kräver servern, och den här versionen av sidan saknar server."
        : "Prenumerationen är sparad lokalt, men inga mail skickas just nu.",
    });
  }

  persistState();
  renderAccountPanel();
  return true;
}

function updateNotificationSetting(mutator) {
  const account = getActiveAccountProfile();
  if (!account) {
    return;
  }

  mutator(account.notificationSettings);
  account.notificationSettings = normalizeNotificationSettings(account.notificationSettings, account);
  persistState();
  renderAccountPanel();
}

async function sendNotificationTestEmail() {
  const account = getActiveAccountProfile();
  if (!account) {
    return;
  }

  const notificationSettings = normalizeNotificationSettings(account.notificationSettings, account);
  const notificationEmail = getNotificationEmail(notificationSettings);
  if (!looksLikeEmail(notificationEmail)) {
    account.notificationSettings = normalizeNotificationSettings({
      ...notificationSettings,
      statusMessage: "Fyll i en giltig e-postadress innan du skickar testmail.",
    });
    persistState();
    renderAccountPanel();
    return;
  }

  try {
    if (!hasBackendApi()) {
      throw new Error("Statisk version utan backend");
    }

    const response = await fetch("./api/subscriptions/test", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        email: notificationEmail,
        profileId: state.activeAccountId,
        profileName: state.activeAccountName,
        notifications: {
          ...notificationSettings,
          email: notificationEmail,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`API-fel ${response.status}`);
    }

    const payload = await response.json();
    account.notificationSettings = normalizeNotificationSettings({
      ...notificationSettings,
      email: notificationEmail,
      lastTestedAt: payload.sentAt ?? new Date().toISOString(),
      statusMessage: payload.message ?? `Testmail skickat till ${notificationEmail}.`,
    });
  } catch {
    account.notificationSettings = normalizeNotificationSettings({
      ...notificationSettings,
      email: notificationEmail,
      statusMessage:
        "Testmejl kräver lokal server eller annan backend med e-postkonfiguration. I statisk version sparas valet bara lokalt.",
    });
  }

  persistState();
  renderAccountPanel();
}

async function disconnectNotificationEmail() {
  const account = getActiveAccountProfile();
  if (!account) {
    return;
  }

  const notificationSettings = normalizeNotificationSettings(account.notificationSettings, account);
  const notificationEmail = getNotificationEmail(notificationSettings);

  try {
    if (!hasBackendApi()) {
      throw new Error("Statisk version utan backend");
    }

    if (notificationEmail || state.activeAccountId) {
      await fetch("./api/subscriptions", {
        method: "DELETE",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
        },
        body: JSON.stringify({
          email: notificationEmail,
          profileId: state.activeAccountId,
        }),
      });
    }
  } catch {
    // Lokalt rensar vi ändå panelen även om statisk version inte kan prata med backend.
  }

  account.notificationSettings = normalizeNotificationSettings({
    ...notificationSettings,
    email: "",
    enabled: false,
    confirmedAt: null,
    syncedAt: null,
    statusMessage: "E-postadressen är bortkopplad från prenumerationen för den här profilen.",
  });
  persistState();
  renderAccountPanel();
}

function ensureNotificationControls() {
  const notificationShell = elements.notificationHint?.closest(".notification-shell");
  const notificationGrid = notificationShell?.querySelector(".notification-grid");
  if (!notificationShell || !notificationGrid) {
    return;
  }

  const notificationLead = notificationShell.querySelector(".notification-head p");
  if (notificationLead) {
    notificationLead.textContent =
      "Koppla en e-postadress till den inloggade profilen, även om det är ett VIP-profilnamn.";
  }

  const legacyFrequencyField = notificationGrid
    .querySelector('label[for="notificationFrequencySelect"]')
    ?.closest(".notification-field");
  if (legacyFrequencyField) {
    legacyFrequencyField.innerHTML = `
      <label for="notificationIntervalValue">Påminn mig var</label>
      <div class="notification-interval-row">
        <input id="notificationIntervalValue" type="number" min="1" max="720" step="1" value="6" />
        <select id="notificationIntervalUnit">
          <option value="hours">Timmar</option>
          <option value="days">Dagar</option>
        </select>
      </div>
    `;
  }

  if (!notificationGrid.querySelector("#notificationEmailInput")) {
    const emailField = document.createElement("div");
    emailField.className = "notification-field notification-field-wide";
    emailField.innerHTML = `
      <label for="notificationEmailInput">E-post för prenumeration</label>
      <input
        id="notificationEmailInput"
        type="email"
        placeholder="namn@mail.se"
        autocomplete="email"
      />
    `;
    notificationGrid.prepend(emailField);
  }

  if (!notificationGrid.querySelector("#notificationSaveButton")) {
    const actionField = document.createElement("div");
    actionField.className = "notification-field notification-field-actions";
    actionField.innerHTML = `
      <span class="account-label">Prenumeration</span>
      <div class="notification-action-row">
        <button class="primary-button" id="notificationSaveButton" type="button">Spara prenumeration</button>
        <button class="ghost-button" id="notificationTestButton" type="button">Skicka testmejl</button>
        <button class="ghost-button" id="notificationDisconnectButton" type="button">Koppla bort mail</button>
      </div>
    `;
    notificationGrid.insertBefore(actionField, notificationGrid.children[2] ?? null);
  }

  elements.notificationEmailInput ||= document.querySelector("#notificationEmailInput");
  elements.notificationIntervalValue ||= document.querySelector("#notificationIntervalValue");
  elements.notificationIntervalUnit ||= document.querySelector("#notificationIntervalUnit");
  elements.notificationSaveButton ||= document.querySelector("#notificationSaveButton");
  elements.notificationTestButton ||= document.querySelector("#notificationTestButton");
  elements.notificationDisconnectButton ||= document.querySelector("#notificationDisconnectButton");

  if (elements.notificationEmailInput && !elements.notificationEmailInput.dataset.bound) {
    elements.notificationEmailInput.addEventListener("change", (event) => {
      updateNotificationSetting((settings) => {
        settings.email = event.target.value.trim().toLowerCase();
      });
    });
    elements.notificationEmailInput.dataset.bound = "true";
  }

  if (elements.notificationIntervalValue && !elements.notificationIntervalValue.dataset.bound) {
    elements.notificationIntervalValue.addEventListener("change", (event) => {
      updateNotificationSetting((settings) => {
        settings.intervalValue = normalizeNotificationIntervalValue(
          event.target.value,
          settings.intervalUnit === "days" ? "days" : "hours"
        );
      });
    });
    elements.notificationIntervalValue.dataset.bound = "true";
  }

  if (elements.notificationIntervalUnit && !elements.notificationIntervalUnit.dataset.bound) {
    elements.notificationIntervalUnit.addEventListener("change", (event) => {
      updateNotificationSetting((settings) => {
        settings.intervalUnit = event.target.value === "days" ? "days" : "hours";
      });
    });
    elements.notificationIntervalUnit.dataset.bound = "true";
  }

  if (elements.notificationSaveButton && !elements.notificationSaveButton.dataset.bound) {
    elements.notificationSaveButton.addEventListener("click", () => {
      syncNotificationSettings({ sendWelcome: true });
    });
    elements.notificationSaveButton.dataset.bound = "true";
  }

  if (elements.notificationTestButton && !elements.notificationTestButton.dataset.bound) {
    elements.notificationTestButton.addEventListener("click", () => {
      sendNotificationTestEmail();
    });
    elements.notificationTestButton.dataset.bound = "true";
  }

  if (elements.notificationDisconnectButton && !elements.notificationDisconnectButton.dataset.bound) {
    elements.notificationDisconnectButton.addEventListener("click", () => {
      disconnectNotificationEmail();
    });
    elements.notificationDisconnectButton.dataset.bound = "true";
  }
}

function applyPanelCopyTweaks() {
  ensureNotificationControls();

  const accountPanelDescription = elements.accountInput?.closest(".panel")?.querySelector(".panel-head p");
  const accountLabel = document.querySelector('label[for="accountInput"]');
  const templatePanelDescription = elements.templateButtons?.closest(".panel")?.querySelector(".panel-head p");
  const categoryPanelDescription = elements.categoryFilters?.closest(".panel")?.querySelector(".panel-head p");

  if (accountPanelDescription) {
    accountPanelDescription.textContent =
      "Logga in med din e-postadress. Sparade statusar och bokmärken hålls isär per konto, i den här webbläsaren.";
  }

  if (accountLabel) {
    accountLabel.textContent = "E-postadress";
  }

  if (elements.accountInput) {
    elements.accountInput.placeholder = "t.ex. profilnamn eller namn@mail.se";
  }

  if (templatePanelDescription) {
    templatePanelDescription.textContent =
      "Välj ett eller flera områden. Om inget är valt visas hela flödet.";
  }

  if (categoryPanelDescription) {
    categoryPanelDescription.textContent =
      "Välj en eller flera läkarroller. Om inget är valt visas alla.";
  }
}

function renderAccountPanel() {
  applyPanelCopyTweaks();

  // Skriv inte över fält som användaren håller på att fylla i (t.ex. vid den automatiska uppdateringen).
  if (elements.accountInput && document.activeElement !== elements.accountInput) {
    elements.accountInput.value = state.activeAccountName;
  }

  if (elements.accountBadge) {
    elements.accountBadge.textContent = isSignedIn()
      ? `Inloggad som ${state.activeAccountName}`
      : "Ej inloggad";
  }

  if (elements.accountHint) {
    elements.accountHint.textContent = isSignedIn()
      ? looksLikeEmail(state.activeAccountName)
        ? "Dina bokmärken, knappstatusar och notifieringsval sparas nu under det här kontot."
        : "Profilen är aktiv utan lösenord. Bokmärken och knappstatusar autosparas separat för den här profilen."
      : "Skapa konto eller logga in med din e-postadress för att spara Bokmärken, Sökt, Intervju, Avböjt och Ej intressant.";
  }

  if (elements.signoutButton) {
    elements.signoutButton.disabled = !isSignedIn();
  }

  const notificationSettings = normalizeNotificationSettings(getActiveNotificationSettings());
  const notificationEmail = getNotificationEmail(notificationSettings);
  const notificationsAvailable = isSignedIn();

  if (elements.notificationEmailInput) {
    if (document.activeElement !== elements.notificationEmailInput) {
      elements.notificationEmailInput.value = notificationEmail;
    }
    elements.notificationEmailInput.disabled = !notificationsAvailable;
  }

  if (elements.notificationToggle) {
    elements.notificationToggle.checked = notificationSettings.enabled;
    elements.notificationToggle.disabled = !notificationsAvailable;
  }

  if (elements.notificationIntervalValue) {
    elements.notificationIntervalValue.value = String(notificationSettings.intervalValue);
    elements.notificationIntervalValue.max = notificationSettings.intervalUnit === "days" ? "90" : "720";
    elements.notificationIntervalValue.disabled = !notificationsAvailable || !notificationSettings.enabled;
  }

  if (elements.notificationIntervalUnit) {
    elements.notificationIntervalUnit.value = notificationSettings.intervalUnit;
    elements.notificationIntervalUnit.disabled = !notificationsAvailable || !notificationSettings.enabled;
  }

  if (elements.notificationSaveButton) {
    elements.notificationSaveButton.disabled = !notificationsAvailable;
  }

  if (elements.notificationTestButton) {
    elements.notificationTestButton.disabled = !notificationsAvailable || !looksLikeEmail(notificationEmail);
  }

  if (elements.notificationDisconnectButton) {
    elements.notificationDisconnectButton.disabled = !notificationsAvailable || !looksLikeEmail(notificationEmail);
  }

  renderNotificationButtons(
    elements.notificationTemplateFilters,
    templates,
    new Set(notificationSettings.templates),
    "template-button",
    (templateId) => {
      updateNotificationSetting((settings) => {
        const selected = new Set(settings.templates);
        if (selected.has(templateId)) {
          selected.delete(templateId);
        } else {
          selected.add(templateId);
        }
        settings.templates = Array.from(selected);
      });
    }
  );

  renderNotificationButtons(
    elements.notificationCategoryFilters,
    categories.map((category) => ({ id: category, label: category })),
    new Set(notificationSettings.categories),
    "category-pill",
    (category) => {
      updateNotificationSetting((settings) => {
        const selected = new Set(settings.categories);
        if (selected.has(category)) {
          selected.delete(category);
        } else {
          selected.add(category);
        }
        settings.categories = Array.from(selected);
      });
    }
  );

  if (elements.notificationHint) {
    if (!isSignedIn()) {
      elements.notificationHint.textContent = "Logga in med din e-postadress för att spara prenumerationsval. Mailutskick kräver en kopplad e-postadress.";
    } else if (!looksLikeEmail(notificationEmail)) {
      elements.notificationHint.textContent = "Koppla en e-postadress till den här profilen och klicka sedan på Spara prenumeration för att aktivera riktiga mailnotiser.";
    } else if (notificationSettings.statusMessage) {
      elements.notificationHint.textContent = notificationSettings.statusMessage;
    } else if (notificationSettings.enabled) {
      elements.notificationHint.textContent = `Mail är aktiverade var ${describeNotificationInterval(notificationSettings)} för ${notificationEmail}.`;
    } else {
      elements.notificationHint.textContent = "Välj filter, koppla mail och klicka på Spara prenumeration för att få notiser om nya matchande jobb.";
    }
  }

  if (!elements.accountPresets) {
    return;
  }

  elements.accountPresets.innerHTML = "";

  Object.entries(state.accounts)
    .sort((left, right) => {
      const leftTime = toDate(left[1]?.lastUsedAt)?.getTime() ?? 0;
      const rightTime = toDate(right[1]?.lastUsedAt)?.getTime() ?? 0;
      return rightTime - leftTime;
    })
    .filter(([accountId]) => !isVipAccount(accountId))
    .slice(0, 6)
    .forEach(([accountId, account]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `account-preset ${state.activeAccountId === accountId ? "is-active" : ""}`;
      button.textContent = account.name || accountId;
      button.addEventListener("click", () => {
        setActiveAccount(account.name || accountId);
        persistState();
        render();
      });
      elements.accountPresets.append(button);
    });
}

function renderSummary() {
  // Siffrorna räknar inte annonser vars sista ansökningsdag passerat (när de är dolda).
  const groupedJobs = getGroupedJobs().filter(matchesDeadlineFilter);
  const summaryItems = [
    ["Stockholm", groupedJobs.filter((job) => job.stockholmMatch).length],
    ["Uppsala", groupedJobs.filter((job) => job.uppsalaMatch).length],
    ["Övriga Sverige", groupedJobs.filter((job) => !job.stockholmMatch && !job.uppsalaMatch).length],
    ["Regioner med jobb", new Set(groupedJobs.map((job) => job.region).filter(Boolean)).size],
    ["Sammanslagna dubbletter", groupedJobs.filter((job) => job.isDuplicate).length],
  ];

  elements.summaryGrid.innerHTML = "";

  summaryItems.forEach(([label, value]) => {
    const card = document.createElement("article");
    card.className = "summary-card";
    card.innerHTML = `<span>${label}</span><strong>${Number(value).toLocaleString("sv-SE")}</strong>`;
    elements.summaryGrid.append(card);
  });

  elements.heroLiveCount.textContent = groupedJobs.length.toLocaleString("sv-SE");
  elements.heroSourceCount.textContent = Number(state.stats.sourceCount ?? 0).toLocaleString("sv-SE");
  if (elements.heroDuplicateCount) {
    // Annonser som fanns hos flera källor och slogs ihop till en, samt hur många extra länkar det var.
    const duplicateGroups = groupedJobs.filter((job) => job.isDuplicate);
    const mergedLinks = duplicateGroups.reduce((sum, job) => sum + Math.max(job.duplicateCount - 1, 0), 0);
    elements.heroDuplicateCount.textContent = duplicateGroups.length.toLocaleString("sv-SE");
    elements.heroDuplicateCount.title =
      `${duplicateGroups.length} annonser fanns hos flera källor. ` +
      `${mergedLinks} extra länkar slogs ihop med dem.`;
  }
  const nextRefresh = getNextRefreshDate();
  elements.heroNextRefresh.textContent = nextRefresh ? formatTimestamp(nextRefresh) : "Ej schemalagd";
}

function createContactCard(contact) {
  const wrapper = document.createElement("article");
  wrapper.className = "job-contact-card";

  const name = document.createElement("strong");
  name.textContent = contact.name || "Kontakt hittad";

  const role = document.createElement("span");
  role.className = "job-contact-role";
  role.textContent = contact.role || "Kontakt";

  const meta = document.createElement("div");
  meta.className = "job-contact-meta";

  if (contact.title && contact.title !== contact.role) {
    const title = document.createElement("span");
    title.textContent = contact.title;
    meta.append(title);
  }

  if (contact.email) {
    const email = document.createElement("a");
    email.href = `mailto:${contact.email}`;
    email.textContent = contact.email;
    meta.append(email);
  }

  if (contact.phone) {
    const phone = document.createElement("a");
    phone.href = `tel:${contact.phone.replace(/\s+/g, "")}`;
    phone.textContent = contact.phone;
    meta.append(phone);
  }

  if (contact.sourceName) {
    const source = document.createElement("span");
    source.textContent = `Källa: ${contact.sourceName}`;
    meta.append(source);
  }

  wrapper.append(role, name, meta);
  return wrapper;
}

function findGroupedJobById(jobId = "") {
  return getGroupedJobs().find((job) => job.id === jobId) ?? null;
}

function buildCommuteDestinationLabel(job) {
  if (!job) {
    return "";
  }

  return [job.employer && job.employer !== "Ej angivet" ? job.employer : "", job.location || "", "Sverige"]
    .filter(Boolean)
    .join(", ");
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

function buildFallbackCommuteResults(origin, destination) {
  const definitions = [
    {
      id: "driving",
      label: "Bil",
      pill: "Bil",
      note: "Google Maps öppnas med biltrafik och aktuell vardagstrafik för den valda tiden.",
    },
    {
      id: "bus",
      label: "Buss",
      pill: "Kollektivt",
      note: "Google Maps öppnas i kollektivtrafikläge. Buss och övriga byten räknas där.",
    },
    {
      id: "rail",
      label: "Tåg",
      pill: "Kollektivt",
      note: "Google Maps öppnas i kollektivtrafikläge. Tåg och övriga byten räknas där.",
    },
    {
      id: "bicycling",
      label: "Cykel",
      pill: "Cykel",
      note: "Google Maps öppnas i cykelläge så att du snabbt kan jämföra med andra alternativ.",
    },
  ];

  return definitions.map((definition) => ({
    id: definition.id,
    label: definition.label,
    pill: definition.pill,
    durationText: "Beräknas i Google Maps",
    distanceText: "Öppna länk för exakt restid",
    note: definition.note,
    link: buildGoogleMapsLink({
      origin,
      destination,
      modeId: definition.id,
    }),
    visualWidth: 34,
  }));
}

function createCommuteResultCard(result) {
  const card = document.createElement("article");
  card.className = "commute-result-card";
  const visualWidth = Math.min(100, Math.max(0, Number(result.visualWidth) || 34));
  card.innerHTML = `
    <div class="commute-result-head">
      <strong>${escapeHtml(result.label)}</strong>
      <span class="commute-mode-pill">${escapeHtml(result.pill)}</span>
    </div>
    <div class="commute-result-stats">
      <div class="commute-stat">
        <span>Restid</span>
        <strong>${escapeHtml(result.durationText)}</strong>
      </div>
      <div class="commute-stat">
        <span>Distans</span>
        <strong>${escapeHtml(result.distanceText)}</strong>
      </div>
    </div>
    <div class="commute-visual"><span style="width: ${visualWidth}%"></span></div>
    <p>${escapeHtml(result.note)}</p>
  `;

  const link = document.createElement("a");
  link.className = "job-link";
  link.href = safeUrl(result.link);
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = "Öppna i Google Maps";
  card.append(link);

  return card;
}

function renderCommutePanel() {
  const selectedJob = findGroupedJobById(state.selectedCommuteJobId);

  if (elements.commuteSelectedJob) {
    elements.commuteSelectedJob.textContent = selectedJob
      ? `${selectedJob.title} · ${selectedJob.employer} · ${selectedJob.location}`
      : 'Ingen annons vald ännu. Tryck "Pendla hit" på ett jobbkort för att fylla i destinationen automatiskt.';
  }

  if (elements.commuteOriginInput) {
    elements.commuteOriginInput.value = state.commuteOrigin;
  }

  if (elements.commuteDestinationInput) {
    elements.commuteDestinationInput.value = state.commuteDestination;
  }

  if (elements.commuteDepartureInput && document.activeElement !== elements.commuteDepartureInput) {
    elements.commuteDepartureInput.value = state.commuteDepartureAt || buildNextMondayEight();
  }

  if (elements.commuteStatus) {
    elements.commuteStatus.textContent =
      state.commuteStatusMessage ||
      "Måndag klockan 08:00 är förifyllt som standard för att spegla vardagstrafik.";
  }

  if (elements.commuteResultGrid) {
    elements.commuteResultGrid.innerHTML = "";

    if (!state.commuteResults.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "Välj en annons och räkna pendlingen för att få en jämförelse mellan olika transportsätt.";
      elements.commuteResultGrid.append(empty);
      return;
    }

    state.commuteResults.forEach((result) => {
      elements.commuteResultGrid.append(createCommuteResultCard(result));
    });
  }
}

function setSelectedCommuteJob(job, { scrollIntoView = false } = {}) {
  state.selectedCommuteJobId = job.id;
  state.commuteDestination = buildCommuteDestinationLabel(job);
  state.commuteStatusMessage = `${job.title} vald för pendlingsjämförelse. Justera startadress och tid om du vill.`;
  persistState();
  renderCommutePanel();

  if (scrollIntoView && elements.commuteSelectedJob) {
    elements.commuteSelectedJob.scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function createStatusButton(job, statusId, label) {
  const button = document.createElement("button");
  const isCurrent = getPipelineStatus(job) === statusId;
  button.type = "button";
  button.className = `status-chip ${isCurrent ? "is-status-active" : ""}`;
  button.setAttribute("aria-pressed", isCurrent ? "true" : "false");
  button.dataset.status = statusId;
  button.textContent = label;
  button.disabled = !isSignedIn();
  button.title = isSignedIn()
    ? `${label} sparas i kontot ${state.activeAccountName}`
    : "Logga in med din e-postadress för att spara status.";
  button.addEventListener("click", () => {
    if (!isSignedIn()) {
      return;
    }

    setPipelineStatus(job, statusId);
    persistState();
    render();
  });

  return button;
}

// Liten bekräftelse längst ner på skärmen. Överlever render(), som bygger om alla jobbkort.
let toastTimeout = null;
function showToast(message, { actionLabel = "", actionHref = "", isError = false, durationMs = 7000 } = {}) {
  let toast = document.querySelector("#appToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "appToast";
    toast.className = "app-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.append(toast);
  }

  const text = document.createElement("span");
  text.className = "app-toast-text";
  text.textContent = message;
  const parts = [text];

  if (actionLabel && actionHref) {
    const action = document.createElement("a");
    action.className = "app-toast-action";
    action.href = actionHref;
    action.textContent = actionLabel;
    parts.push(action);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = "app-toast-close";
  close.textContent = "Stäng";
  close.addEventListener("click", () => {
    toast.hidden = true;
  });
  parts.push(close);

  toast.replaceChildren(...parts);
  toast.classList.toggle("is-error", isError);
  toast.hidden = false;
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    toast.hidden = true;
  }, durationMs);
}

// mailto-länk till en själv med annonsens länk, för när servern inte kan skicka mejl.
function buildInterestMailto(job, email = "") {
  const deadline = parseDeadline(job.applicationDeadline);
  const lines = [
    "Jag markerade det här jobbet som intressant i Läkarjobb Radar.",
    "",
    job.title,
    job.employer ? `Arbetsgivare: ${formatEmployerName(job.employer)}` : null,
    job.location ? `Ort: ${job.location}` : null,
    `Sista ansökningsdag: ${deadline || "ej angiven"}`,
    "",
    `Annonsen: ${safeUrl(job.link)}`,
  ].filter((line) => line !== null);
  const subject = `Intresserad: ${job.title}`.slice(0, 150);
  return `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

async function sendInterestEmail(job, email) {
  const mailtoHref = buildInterestMailto(job, email);
  try {
    const response = await fetch("./api/interest", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ email, jobIds: job.sourceJobIds ?? [] }),
    });
    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload.error || `HTTP ${response.status}`);
    }

    showToast(`Sparad under Intresserad. Länken är mejlad till ${email}.`);
  } catch (error) {
    showToast(`Sparad under Intresserad, men mejlet kunde inte skickas automatiskt (${error.message}).`, {
      actionLabel: "Skicka via mejlappen",
      actionHref: mailtoHref,
      isError: true,
      durationMs: 15000,
    });
  }
}

// "Intresserad": sparar jobbet i kontot (egen flik + Bokmärken) och mejlar länken till en själv.
// Andra klicket tar bort markeringen (bokmärket ligger kvar, det tas bort med Spara-knappen).
function createInterestButton(job) {
  const button = document.createElement("button");
  const isCurrent = getPipelineStatus(job) === "interested";
  button.type = "button";
  button.className = `status-chip interest-button ${isCurrent ? "is-status-active" : ""}`;
  button.setAttribute("aria-pressed", isCurrent ? "true" : "false");
  button.dataset.status = "interested";
  const label = document.createElement("span");
  label.textContent = "Intresserad";
  button.append(createIcon("star"), label);
  button.disabled = !isSignedIn();
  button.title = !isSignedIn()
    ? "Logga in med din e-postadress för att spara intressanta jobb."
    : isCurrent
      ? "Ta bort markeringen Intresserad"
      : "Spara i ditt konto och mejla länken till dig själv";

  button.addEventListener("click", () => {
    if (!isSignedIn()) {
      return;
    }

    if (getPipelineStatus(job) === "interested") {
      setPipelineStatus(job, "active");
      persistState();
      render();
      showToast("Markeringen Intresserad är borttagen.", { durationMs: 4000 });
      return;
    }

    setPipelineStatus(job, "interested");
    setJobBookmarked(job, true);
    persistState();
    render();

    const email = getNotificationEmail();
    if (state.emailConfigured && email) {
      sendInterestEmail(job, email);
      return;
    }

    // Servern kan inte mejla (eller e-post saknas): öppna mejlappen direkt, medan klicket fortfarande räknas.
    const mailtoHref = buildInterestMailto(job, email);
    showToast(
      email
        ? "Sparad under Intresserad. Mejlappen öppnas med länken ifylld – tryck Skicka."
        : "Sparad under Intresserad. Lägg in din e-post under Konto så fylls mottagaren i nästa gång.",
      { actionLabel: "Öppna mejlet igen", actionHref: mailtoHref, durationMs: 15000 }
    );
    window.location.href = mailtoHref;
  });

  return button;
}

// Arbetsförmedlingen skickar ofta arbetsgivaren i VERSALER ("VÄSTRA GÖTALANDSREGIONEN"), som
// är svårläst och bryts mitt i ordet i smala rutor. Visas med stor begynnelsebokstav; korta
// ord som AB och SÖS lämnas som de är.
function formatEmployerName(value = "") {
  const text = String(value ?? "").trim();
  if (!text || text !== text.toLocaleUpperCase("sv-SE") || !/\p{L}{4,}/u.test(text)) {
    return text;
  }

  return text
    .split(/(\s+|-)/)
    .map((part) =>
      part.length > 3 && /\p{L}/u.test(part)
        ? part.charAt(0) + part.slice(1).toLocaleLowerCase("sv-SE")
        : part
    )
    .join("");
}

function createJobCard(job) {
  const fragment = elements.jobCardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".job-card");
  const bookmarkButton = fragment.querySelector(".bookmark-button");
  const category = fragment.querySelector(".job-category");
  const specialty = fragment.querySelector(".job-specialty");
  const title = fragment.querySelector(".job-title");
  const location = fragment.querySelector(".job-location");
  const employer = fragment.querySelector(".job-employer");
  const source = fragment.querySelector(".job-source");
  const published = fragment.querySelector(".job-published");
  const seekingRole = fragment.querySelector(".job-seeking-role");
  const startInfo = fragment.querySelector(".job-start-info");
  const deadline = fragment.querySelector(".job-deadline");
  const link = fragment.querySelector(".job-link");
  const linkCount = fragment.querySelector(".job-link-count");
  const linksList = fragment.querySelector(".job-links-list");
  const roleSummary = fragment.querySelector(".job-role-summary");
  const contactCount = fragment.querySelector(".job-contact-count");
  const contactsList = fragment.querySelector(".job-contacts-list");
  const notes = fragment.querySelector(".job-notes");
  const actions = fragment.querySelector(".job-actions");

  if (card) {
    card.dataset.jobId = job.id;
  }

  category.textContent = job.category;
  if (specialty) {
    const knownSpecialties = (job.specialties ?? []).filter((label) => label !== UNKNOWN_SPECIALTY);
    specialty.textContent = knownSpecialties.join(" · ");
    specialty.hidden = knownSpecialties.length === 0;
  }

  // Titel och länkar byggs som element (inte innerHTML) eftersom texten kommer från skrapade sidor.
  const titleLink = document.createElement("a");
  titleLink.className = "job-title-link";
  titleLink.href = safeUrl(job.link);
  titleLink.target = "_blank";
  titleLink.rel = "noreferrer";
  titleLink.textContent = job.title;
  title.replaceChildren(titleLink);

  roleSummary.textContent = job.roleSummary;
  // Sammanfattningen är ofta bara titeln en gång till; då visas den inte.
  roleSummary.hidden = normalizeLookup(job.roleSummary) === normalizeLookup(job.title);
  location.textContent = job.location;
  employer.textContent = formatEmployerName(job.employer) || "Ej angivet";
  source.textContent =
    job.sourceEntries.length === 1 ? job.sourceEntries[0].sourceName : `${job.sourceEntries.length} källor`;
  published.textContent = job.oldestPublicationLabel.replace(/^Publicerad\s+/, "");
  seekingRole.textContent = job.roleLabel;
  const seekingRow = seekingRole.closest(".job-seeking-row");
  if (seekingRow) {
    seekingRow.hidden = !job.roleLabel || normalizeLookup(job.roleLabel) === normalizeLookup(job.category);
  }
  startInfo.textContent = job.startInfo || "Ej angivet";

  const deadlineDate = parseDeadline(job.applicationDeadline);
  const daysLeft = daysUntilDeadline(deadlineDate);
  if (!deadlineDate) {
    deadline.textContent = "Ej angiven";
  } else if (daysLeft < 0) {
    deadline.textContent = `${deadlineDate} (passerad)`;
    deadline.classList.add("is-expired");
  } else if (daysLeft === 0) {
    deadline.textContent = `${deadlineDate} (i dag)`;
    deadline.classList.add("is-soon");
  } else if (daysLeft <= 7) {
    deadline.textContent = `${deadlineDate} (om ${daysLeft} ${daysLeft === 1 ? "dag" : "dagar"})`;
    deadline.classList.add("is-soon");
  } else {
    deadline.textContent = deadlineDate;
  }

  link.href = safeUrl(job.link);
  link.replaceChildren(
    document.createTextNode(job.sourceEntries.length > 1 ? "Öppna första träffen" : "Öppna annonsen"),
    createIcon("external")
  );
  linkCount.textContent = `${job.sourceEntries.length} länk${job.sourceEntries.length === 1 ? "" : "ar"}`;
  contactCount.textContent = `${job.contacts.length} kontakt${job.contacts.length === 1 ? "" : "er"}`;

  job.sourceEntries.forEach((entry, index) => {
    const sourceLink = document.createElement("a");
    sourceLink.className = "job-source-link-row";
    sourceLink.href = safeUrl(entry.link);
    sourceLink.target = "_blank";
    sourceLink.rel = "noreferrer";
    sourceLink.innerHTML = `
      <span class="job-source-link-index">${index + 1}</span>
      <div class="job-source-link-copy">
        <strong>${escapeHtml(entry.sourceName)}</strong>
        <span>${escapeHtml(entry.publicationLabel)}</span>
      </div>
      <span class="job-source-link-open">Öppna <svg class="icon" aria-hidden="true" focusable="false"><use href="#i-external"></use></svg></span>
    `;
    linksList.append(sourceLink);
  });

  // Med en enda källa säger länkpanelen inget nytt (länken finns redan i rutnätet ovan).
  const linksPanel = fragment.querySelector(".job-links-panel");
  if (linksPanel) {
    linksPanel.hidden = job.sourceEntries.length < 2;
  }

  const isBookmarked = isJobBookmarked(job);
  const bookmarkLabel = document.createElement("span");
  bookmarkLabel.textContent = isBookmarked ? "Sparad" : "Spara";
  bookmarkButton.replaceChildren(createIcon("bookmark"), bookmarkLabel);
  bookmarkButton.classList.toggle("is-bookmarked", isBookmarked);
  bookmarkButton.setAttribute("aria-pressed", isBookmarked ? "true" : "false");
  bookmarkButton.title = isSignedIn()
    ? isBookmarked
      ? "Ta bort från sparade annonser"
      : "Spara annonsen i ditt konto"
    : "Logga in för att spara annonser";
  bookmarkButton.addEventListener("click", () => {
    if (!isSignedIn()) {
      openAccountPanel("Logga in med din e-postadress för att spara annonser.");
      return;
    }

    setJobBookmarked(job, !isJobBookmarked(job));
    persistState();
    render();
  });

  // Kontaktpanelen visas bara när det finns kontakter, så korten blir kortare (särskilt på mobil).
  const contactsPanel = fragment.querySelector(".job-contacts-panel");
  if (job.contacts.length) {
    job.contacts.forEach((contact) => contactsList.append(createContactCard(contact)));
  } else if (contactsPanel) {
    contactsPanel.hidden = true;
  }

  if (job.isDuplicate) {
    const note = document.createElement("span");
    note.className = "note-pill note-duplicate";
    note.textContent = `${job.duplicateCount} länkar sammanslagna till samma annons`;
    notes.append(note);
  }

  if (job.seenBefore) {
    const note = document.createElement("span");
    note.className = "note-pill note-seen";
    note.textContent = `Tidigare upptäckt ${formatTimestamp(job.firstSeenAt)} via ${job.firstSeenSource}`;
    notes.append(note);
  }

  if (job.timesSeenAcrossRefreshes > 1) {
    const note = document.createElement("span");
    note.className = "note-pill note-cycle";
    note.textContent = `Sedd i ${job.timesSeenAcrossRefreshes} uppdateringar`;
    notes.append(note);
  }

  const commuteButton = document.createElement("button");
  commuteButton.type = "button";
  commuteButton.className = "ghost-button commute-button";
  const commuteLabel = document.createElement("span");
  commuteLabel.textContent = "Pendla hit";
  commuteButton.append(createIcon("route"), commuteLabel);
  commuteButton.addEventListener("click", () => {
    setSelectedCommuteJob(job, { scrollIntoView: true });
  });

  actions.append(
    commuteButton,
    createStatusButton(job, "active", "Aktiv"),
    createStatusButton(job, "applied", "Sökt"),
    createStatusButton(job, "interview", "Intervju"),
    createStatusButton(job, "rejected", "Avböjt"),
    createStatusButton(job, "not_interested", "Ej intressant"),
    createInterestButton(job)
  );

  return fragment;
}

function updateBoardHeading(filteredJobs) {
  const currentPipeline = pipelineViews.find((view) => view.id === state.activePipeline) ?? pipelineViews[0];
  const currentSort = sortOptions.find((option) => option.id === state.activeSort) ?? sortOptions[0];
  const selectedTemplates = templates.filter((template) => state.activeTemplates.has(template.id));
  const templateLabel = selectedTemplates.length
    ? selectedTemplates.map((template) => template.label).join(" + ")
    : "Alla områden";

  elements.boardTitle.textContent = `${currentPipeline.label} · ${templateLabel}`;
  const hiddenExpired = state.hideExpired ? countExpiredJobs() : 0;
  const expiredNote = hiddenExpired
    ? ` ${hiddenExpired} annonser med passerad sista ansökningsdag är dolda (se Tidsfilter).`
    : "";
  elements.boardSubTitle.textContent = `${filteredJobs.length} ${filteredJobs.length === 1 ? "annons" : "annonser"} efter filter, sorterade på ${currentSort.label.toLowerCase()}.${expiredNote}`;
}

// På mobil visas färre kort per kategori från början (varje kort är en hel skärmhöjd).
const JOB_PAGE_SIZE = window.matchMedia("(max-width: 760px)").matches ? 6 : 12;
const visibleJobsPerCategory = new Map();

function renderBoards() {
  const filteredJobs = getFilteredJobs();
  updateBoardHeading(filteredJobs);
  elements.categoryBoards.innerHTML = "";

  if (!filteredJobs.length) {
    const searchHint = state.searchQuery ? ` Ingen annons innehåller alla orden i "${state.searchQuery}".` : "";
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = `Inga jobb matchar dina val just nu.${searchHint} Testa att byta mall, källa eller pipeline, eller tryck på Rensa filter.`;
    elements.categoryBoards.replaceChildren(empty);
    return;
  }

  categories.forEach((categoryName) => {
    const jobs = filteredJobs.filter((job) => job.category === categoryName);
    if (!jobs.length) {
      return;
    }

    const section = document.createElement("section");
    section.className = "category-section";

    const header = document.createElement("header");
    header.className = "category-section-head";
    header.innerHTML = `
      <h3>${escapeHtml(categoryName)}</h3>
      <span>${jobs.length} ${jobs.length === 1 ? "annons" : "annonser"}</span>
    `;

    const grid = document.createElement("div");
    grid.className = "job-grid";
    const shown = Math.min(jobs.length, visibleJobsPerCategory.get(categoryName) ?? JOB_PAGE_SIZE);
    jobs.slice(0, shown).forEach((job) => grid.append(createJobCard(job)));

    section.append(header, grid);

    if (shown < jobs.length) {
      const moreButton = document.createElement("button");
      moreButton.type = "button";
      moreButton.className = "ghost-button show-more-button";
      moreButton.textContent = `Visa fler (${jobs.length - shown} kvar i ${categoryName})`;
      moreButton.addEventListener("click", () => {
        visibleJobsPerCategory.set(categoryName, shown + JOB_PAGE_SIZE);
        renderBoards();
      });
      section.append(moreButton);
    }

    elements.categoryBoards.append(section);
  });
}

function updateRefreshStatus(messageOverride = null) {
  if (messageOverride) {
    elements.refreshStatus.textContent = messageOverride;
    return;
  }

  const lines = [`Senast uppdaterad: ${formatTimestamp(state.lastUpdated)}`];
  const ageDays = getDataAgeDays();
  if (ageDays !== null && ageDays >= 2) {
    lines.push(`Obs! Listan är ${ageDays} dagar gammal`);
  }

  const nextRefresh = getNextRefreshDate();
  if (nextRefresh) {
    // GitHub kör schemat med fördröjning, ofta upp till någon timme, därav "cirka".
    lines.push(`Nästa schemalagda uppdatering: cirka ${formatTimestamp(nextRefresh)}`);
  }

  lines.push("Knappen hämtar färska jobb från servern; går det inte visas den senast sparade listan.");
  elements.refreshStatus.textContent = lines.join(" · ");
}

function getDataAgeDays() {
  const updated = toDate(state.lastUpdated);
  if (!updated) {
    return null;
  }

  return Math.floor((Date.now() - updated.getTime()) / (24 * 60 * 60 * 1000));
}

// Cachen uppdateras två gånger om dagen, alla dagar: 05 och 17 UTC = 06:00 och 18:00 svensk
// vintertid (se refresh-cache.yml och refreshHoursUtc i src/lib/job-sources.js).
// En sparad tidpunkt används bara om den ligger framåt i tiden och på en av schemats tider;
// cacher byggda med det gamla schemat (var 6:e timme) gav annars fel tid, t.ex. 19:00.
const REFRESH_HOURS_UTC = [5, 17];
function getNextRefreshDate() {
  const stored = toDate(state.nextScheduledRefreshAt);
  const now = new Date();
  if (
    stored &&
    stored.getTime() > now.getTime() &&
    REFRESH_HOURS_UTC.includes(stored.getUTCHours()) &&
    stored.getUTCMinutes() === 0
  ) {
    return stored;
  }

  const candidate = new Date(now);
  candidate.setUTCMinutes(0, 0, 0);
  for (let step = 0; step < 24 * 8; step += 1) {
    candidate.setUTCHours(candidate.getUTCHours() + 1);
    if (REFRESH_HOURS_UTC.includes(candidate.getUTCHours())) {
      return candidate;
    }
  }

  return null;
}

async function calculateCommute() {
  state.commuteOrigin = elements.commuteOriginInput?.value.trim() ?? "";
  state.commuteDestination = elements.commuteDestinationInput?.value.trim() ?? "";
  state.commuteDepartureAt = elements.commuteDepartureInput?.value || buildNextMondayEight();

  if (!state.commuteOrigin || !state.commuteDestination) {
    state.commuteResults = [];
    state.commuteStatusMessage = "Fyll i både startadress och destination innan du räknar pendlingen.";
    persistState();
    renderCommutePanel();
    return;
  }

  state.commuteStatusMessage = "Räknar pendling och bygger Google Maps-länkar...";
  renderCommutePanel();

  try {
    if (!hasBackendApi()) {
      throw new Error("Statisk fallback");
    }

    const response = await fetch("./api/commute", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        origin: state.commuteOrigin,
        destination: state.commuteDestination,
        departureAt: state.commuteDepartureAt,
      }),
    });

    if (!response.ok) {
      throw new Error(`API-fel ${response.status}`);
    }

    const payload = await response.json();
    state.commuteResults = payload.results ?? [];
    state.commuteStatusMessage =
      payload.message ??
      "Restider hämtade. Jämför alternativen och öppna sedan den rutt som passar dig bäst.";
  } catch {
    state.commuteResults = buildFallbackCommuteResults(state.commuteOrigin, state.commuteDestination);
    state.commuteStatusMessage =
      "Google Maps-länkarna är klara. Exakta restider kräver server med Google Maps-nyckel; annars beräknas de när du öppnar länken.";
  }

  persistState();
  renderCommutePanel();
}

async function readStaticSnapshot() {
  const response = await fetch(`${dataUrl}?ts=${Date.now()}`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Kunde inte läsa ${dataUrl}`);
  }

  return response.json();
}

async function readLivePayload({ manual = false } = {}) {
  if (!hasBackendApi()) {
    throw new Error("Ingen lokal server");
  }

  const response = await fetch(manual ? "./api/refresh" : "./api/jobs", {
    method: manual ? "POST" : "GET",
    headers: {
      accept: "application/json",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`API-fel ${response.status}`);
  }

  const payload = await response.json();

  // Tom svarslista betyder att servern inte hunnit fylla sin cache - då är den
  // statiska ögonblicksbilden bättre än en tom sida.
  if (!Array.isArray(payload.jobs) || payload.jobs.length === 0) {
    throw new Error("Tomt svar från API:t");
  }

  return payload;
}

// Panelerna i sidokolumnen kan fällas ihop. På mobil är de ihopfällda från början, annars
// måste man scrolla förbi ~6000 px filter innan första jobbet syns. Valet sparas per panel.
const panelStorageKey = "doctor-jobs-radar-panels-v1";
const collapsiblePanels = [];

function readPanelPreferences() {
  try {
    const parsed = JSON.parse(localStorage.getItem(panelStorageKey) ?? "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writePanelPreferences(preferences) {
  try {
    localStorage.setItem(panelStorageKey, JSON.stringify(preferences));
  } catch (error) {
    console.warn("Kunde inte spara panelvalen", error);
  }
}

function setPanelCollapsed(entry, collapsed) {
  entry.panel.classList.toggle("is-collapsed", collapsed);
  entry.button.setAttribute("aria-expanded", collapsed ? "false" : "true");
}

function setupCollapsiblePanels() {
  const preferences = readPanelPreferences();
  const startCollapsed = window.matchMedia("(max-width: 1100px)").matches;

  document.querySelectorAll(".sidebar > .panel").forEach((panel) => {
    const heading = panel.querySelector(".panel-head h2");
    const key = panel.querySelector("[id]")?.id;
    if (!heading || !key) {
      return;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "panel-toggle";
    const label = document.createElement("span");
    label.className = "panel-toggle-label";
    label.textContent = heading.textContent.trim();
    const badge = document.createElement("span");
    badge.className = "panel-badge";
    const chevron = document.createElement("span");
    chevron.className = "panel-chevron";
    chevron.setAttribute("aria-hidden", "true");
    button.append(label, badge, chevron);
    heading.replaceChildren(button);

    const entry = { key, panel, button, badge };
    collapsiblePanels.push(entry);
    setPanelCollapsed(entry, typeof preferences[key] === "boolean" ? preferences[key] : startCollapsed);

    button.addEventListener("click", () => {
      const collapsed = !panel.classList.contains("is-collapsed");
      setPanelCollapsed(entry, collapsed);
      const current = readPanelPreferences();
      current[key] = collapsed;
      writePanelPreferences(current);
    });
  });
}

function openAccountPanel(message = "") {
  const entry = collapsiblePanels.find((item) => item.key === "accountInput");
  if (entry) {
    setPanelCollapsed(entry, false);
  }
  if (message && elements.accountHint) {
    elements.accountHint.textContent = message;
  }
  const panel = elements.accountInput?.closest(".panel");
  panel?.scrollIntoView({ behavior: "smooth", block: "start" });
  elements.accountInput?.focus({ preventScroll: true });
}

document.querySelectorAll('a[href="#konto"]').forEach((anchor) => {
  anchor.addEventListener("click", (event) => {
    event.preventDefault();
    openAccountPanel();
  });
});

// Visar hur många val som är aktiva i en ihopfälld panel, t.ex. "Specialitet · 2 valda".
function updatePanelBadges() {
  const ageLabel = ageFilters.find((filter) => filter.id === state.activeAgeFilter)?.label ?? "";
  const pipelineLabel = pipelineViews.find((view) => view.id === state.activePipeline)?.label ?? "";
  const badges = {
    accountInput: isSignedIn() ? "inloggad" : "",
    templateButtons: state.activeTemplates.size ? `${state.activeTemplates.size} valda` : "",
    pipelineTabs: state.activePipeline !== "all" ? pipelineLabel : "",
    categoryFilters: state.activeCategories.size || state.showConsultOnly
      ? `${state.activeCategories.size + (state.showConsultOnly ? 1 : 0)} valda`
      : "",
    specialtyFilters: state.activeSpecialties.size ? `${state.activeSpecialties.size} valda` : "",
    employerFilters: state.activeEmployers.size ? `${state.activeEmployers.size} valda` : "",
    ageFilters: state.activeAgeFilter !== "all" ? ageLabel : "",
    sourceList: state.activeSources.size ? `${state.activeSources.size} valda` : "",
  };

  collapsiblePanels.forEach((entry) => {
    entry.badge.textContent = badges[entry.key] ?? "";
  });
}

function render() {
  renderAccountPanel();
  renderTemplates();
  renderPipelineTabs();
  renderCategoryFilters();
  renderSpecialtyFilters();
  renderEmployerFilters();
  renderAgeFilters();
  renderSourceList();
  renderSummary();
  renderBoards();
  ensureJobJumpControls();
  updateJobJumpControls();
  renderCommutePanel();
  updateRefreshStatus();
  updatePanelBadges();

  if (elements.sortSelect) {
    elements.sortSelect.value = state.activeSort;
  }
}

async function loadJobs({ manual = false } = {}) {
  elements.refreshButton.disabled = true;
  elements.refreshButton.textContent = manual ? "Hämtar..." : "Uppdaterar...";

  try {
    let payload;

    try {
      payload = await readLivePayload({ manual });
    } catch {
      payload = await readStaticSnapshot();
    }

    state.jobs = payload.jobs ?? [];
    state.sourceSummaries = payload.sourceSummaries ?? [];
    state.stats = payload.stats ?? {};
    state.lastUpdated = payload.lastUpdated ?? null;
    state.nextScheduledRefreshAt = payload.nextScheduledRefreshAt ?? null;
    state.emailConfigured = payload.emailConfigured === true;

    render();
  } catch (error) {
    updateRefreshStatus(`Kunde inte läsa jobbdatan: ${error.message}`);
  } finally {
    elements.refreshButton.disabled = false;
    elements.refreshButton.textContent = "Hämta senaste jobb";
  }
}

elements.refreshButton.addEventListener("click", () => {
  loadJobs({ manual: true });
});

elements.clearFiltersButton.addEventListener("click", () => {
  state.activeTemplates = new Set();
  state.activePipeline = "all";
  state.activeAgeFilter = "all";
  state.activeSort = "earliest";
  state.activeCategories = new Set();
  state.activeSpecialties = new Set();
  state.specialtySearchQuery = "";
  if (elements.specialtySearchInput) {
    elements.specialtySearchInput.value = "";
  }
  state.activeEmployers = new Set();
  state.employerSearchQuery = "";
  if (elements.employerSearchInput) {
    elements.employerSearchInput.value = "";
  }
  state.activeSources = new Set();
  state.hideExpired = true;
  state.showConsultOnly = false;
  window.clearTimeout(searchRenderTimeout);
  state.searchQuery = "";
  elements.searchInput.value = "";
  visibleJobsPerCategory.clear();
  persistState();
  render();
});

// Sökningen väntar tills man slutat skriva en kort stund, i stället för att rendera om vid varje tangent.
let searchRenderTimeout = null;
elements.searchInput.addEventListener("input", (event) => {
  window.clearTimeout(searchRenderTimeout);
  const query = event.target.value.trim();
  searchRenderTimeout = window.setTimeout(() => {
    if (query === state.searchQuery) {
      return;
    }
    state.searchQuery = query;
    visibleJobsPerCategory.clear();
    render();
  }, 180);
});

elements.sortSelect?.addEventListener("change", (event) => {
  state.activeSort = event.target.value;
  persistState();
  render();
});

elements.employerSearchInput?.addEventListener("input", (event) => {
  state.employerSearchQuery = event.target.value.trim();
  renderEmployerFilters();
});

elements.specialtySearchInput?.addEventListener("input", (event) => {
  state.specialtySearchQuery = event.target.value.trim();
  renderSpecialtyFilters();
});

function submitAccountFromInput({ create = false } = {}) {
  const candidate = elements.accountInput?.value ?? "";
  const accountMode = resolveAccountMode(candidate);
  if (!accountMode) {
    if (elements.accountHint) {
      elements.accountHint.textContent = "Skriv en giltig e-postadress (till exempel namn@mail.se). Andra namn fungerar inte, förutom de förvalda profilerna.";
    }
    return false;
  }

  setActiveAccount(candidate);
  const account = getActiveAccountProfile();
  if (create && account) {
    account.name = looksLikeEmail(candidate)
      ? candidate.trim().toLowerCase()
      : getVipProfile(candidate)?.label ?? normalizeAccountId(candidate);
    if (looksLikeEmail(candidate) && !account.notificationSettings.email) {
      account.notificationSettings.email = candidate.trim().toLowerCase();
    }
    account.notificationSettings.statusMessage =
      accountMode === "email"
        ? "Kontot är skapat. Du kan nu spara jobbstatus och aktivera e-postnotiser för just den här adressen."
        : "Profilen är aktiv utan lösenord. Bokmärken och statusknappar autosparas för den här profilen.";
  }
  persistState();
  render();
  hydrateNotificationSettingsFromServer();
  return true;
}

elements.createAccountButton?.addEventListener("click", () => {
  submitAccountFromInput({ create: true });
});

elements.loginButton?.addEventListener("click", () => {
  submitAccountFromInput();
});

elements.accountInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    elements.loginButton?.click();
  }
});

elements.signoutButton?.addEventListener("click", () => {
  setActiveAccount("");
  persistState();
  render();
});

elements.notificationToggle?.addEventListener("change", (event) => {
  updateNotificationSetting((settings) => {
    settings.enabled = event.target.checked;
    if (event.target.checked && !getNotificationEmail(settings)) {
      settings.statusMessage = "Lägg in en e-postadress och spara prenumerationen för att aktivera notiser.";
    }
  });
});

elements.useLocationButton?.addEventListener("click", () => {
  if (!navigator.geolocation) {
    state.commuteStatusMessage = "Din webbläsare stöder inte automatisk platsdelning.";
    renderCommutePanel();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (position) => {
      state.commuteOrigin = `${position.coords.latitude.toFixed(5)}, ${position.coords.longitude.toFixed(5)}`;
      if (elements.commuteOriginInput) {
        elements.commuteOriginInput.value = state.commuteOrigin;
      }
      state.commuteStatusMessage = "Din nuvarande plats är ifylld som koordinater. Du kan justera adressen manuellt om du vill.";
      persistState();
      renderCommutePanel();
    },
    () => {
      state.commuteStatusMessage = "Kunde inte hämta din plats. Skriv in adressen manuellt i stället.";
      renderCommutePanel();
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5 * 60 * 1000,
      timeout: 15000,
    }
  );
});

elements.calculateCommuteButton?.addEventListener("click", () => {
  calculateCommute();
});

elements.commuteOriginInput?.addEventListener("input", (event) => {
  state.commuteOrigin = event.target.value;
  persistState();
});

elements.commuteDestinationInput?.addEventListener("input", (event) => {
  state.commuteDestination = event.target.value;
  persistState();
});

elements.commuteDepartureInput?.addEventListener("change", (event) => {
  state.commuteDepartureAt = event.target.value;
  persistState();
});

loadStoredState();
setupCollapsiblePanels();

// Svep-läge: använder samma filtrerade lista som korten visar.
createSwipeMode({
  getJobs: () => getFilteredJobs(),
  isBookmarked: (job) => isJobBookmarked(job),
  setBookmarked: (job, bookmarked) => {
    setJobBookmarked(job, bookmarked);
    persistState();
  },
  openJob: (job) => window.open(safeUrl(job.link), "_blank", "noopener,noreferrer"),
  shareJob: async (job) => {
    const url = safeUrl(job.link);
    const title = `${job.title ?? "Läkarjobb"}${job.employer ? ` · ${job.employer}` : ""}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: title, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        window.alert("Länken är kopierad.");
      } else {
        window.prompt("Kopiera länken:", url);
      }
    } catch (error) {
      // Användaren avbröt delningen; inget att rapportera.
      if (error?.name !== "AbortError") window.alert("Delningen kunde inte genomföras.");
    }
  },
  onChange: () => render(),
  isSafeUrl: (value) => safeUrl(value) !== "#",
  clearFilters: () => elements.clearFiltersButton?.click(),
  hasActiveFilters: () =>
    state.activeTemplates.size > 0 ||
    state.activePipeline !== "all" ||
    state.activeAgeFilter !== "all" ||
    state.activeCategories.size > 0 ||
    state.activeSpecialties.size > 0 ||
    state.activeEmployers.size > 0 ||
    state.activeSources.size > 0 ||
    state.searchQuery.trim() !== "",
});

render();
await loadJobs();

// Pilknapparna uppdateras högst en gång per bildruta, inte för varje scroll-händelse.
let jobJumpFrame = 0;
function scheduleJobJumpUpdate() {
  if (jobJumpFrame) {
    return;
  }

  jobJumpFrame = window.requestAnimationFrame(() => {
    jobJumpFrame = 0;
    updateJobJumpControls();
  });
}

window.addEventListener("scroll", scheduleJobJumpUpdate, { passive: true });
window.addEventListener("resize", scheduleJobJumpUpdate);

window.setInterval(() => {
  loadJobs();
}, 30 * 60 * 1000);
