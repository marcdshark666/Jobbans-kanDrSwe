import crypto from "node:crypto";

const stockholmTerms = [
  "stockholm",
  "stockholms lan",
  "stockholm county",
  "ekero",
  "stenhamra",
  "faringso",
  "bromma",
  "solna",
  "sundbyberg",
  "nacka",
  "huddinge",
  "sodertalje",
  "sollentuna",
  "taby",
  "vaxholm",
  "lidingo",
  "varmdo",
  "upplands vasby",
  "jarfalla",
  "haninge",
  "botkyrka",
  "danderyd",
  "karolinska",
  "sodersjukhuset",
  "st eriks ogonsjukhus",
];

const uppsalaTerms = [
  "uppsala",
  "uppsala lan",
  "enkoping",
  "knivsta",
  "tierp",
  "osthammar",
  "alvkarleby",
  "heby",
  "akademiska sjukhuset",
  "lasarettet i enkoping",
  "region uppsala",
];

const unknownLocations = new Set(["", "okand ort", "unknown", "remote", "distans", "jobb i fokus"]);

const swedishMonthMap = {
  januari: "01",
  februari: "02",
  mars: "03",
  april: "04",
  maj: "05",
  juni: "06",
  juli: "07",
  augusti: "08",
  september: "09",
  oktober: "10",
  november: "11",
  december: "12",
};

export const categoryOrder = [
  "Underläkare",
  "BT-läkare",
  "ST-läkare",
  "Legitimerad läkare",
  "Specialist",
];

export function normalizeWhitespace(value = "") {
  return value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function normalizeForCompare(value = "") {
  return normalizeWhitespace(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function hashText(value) {
  return crypto.createHash("sha1").update(value).digest("hex").slice(0, 12);
}

export function cleanUrl(rawUrl = "") {
  try {
    const url = new URL(rawUrl);
    const disposableParams = [
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_content",
      "utm_term",
      "trackingId",
      "refId",
      "position",
      "pageNum",
    ];

    disposableParams.forEach((key) => url.searchParams.delete(key));
    return url.toString();
  } catch {
    return rawUrl;
  }
}

// Titlar som tydligt är läkartjänster. Används för att inte råka sortera bort en läkarannons
// som också nämner t.ex. "chef" eller "koordinator" i titeln.
const doctorTitlePattern = new RegExp(
  [
    "lakare",
    "lakarkandidat",
    "\\bdoktor",
    "\\bst\\b",
    "\\bbt\\b",
    "allmanspecialist",
    "\\bspecialist (?:i|inom)\\b",
    "psykiater",
    "\\bkirurg(?:er)?\\b",
    "\\b(?:neuro|gyneko|kardio|radio|onko|uro|dermato|endokrino|gastroentero|hemato|nefro|reumato|anestesio|pato|fysio)log(?:er)?\\b",
    "\\bortoped(?:er)?\\b",
    "obstetriker",
    "pediatriker",
    "geriatriker",
    "allmanmedicin",
    "physician",
    "doctor",
  ].join("|")
);

// Yrken som inte är läkare. "specialist" i HR-/IT-/Tessa-specialist och kurator "till
// specialistpsykiatrin" fick tidigare sådana annonser att klassas som Specialist.
const nonDoctorTitlePattern = new RegExp(
  [
    // Sammansatta "-specialist" (integrations-, tessa-, objekt-) men inte allmänspecialist.
    "\\b(?!allman)[a-z]+specialist(?:er|en)?\\b",
    // Med bindestreck blir det två ord efter normaliseringen: "hr specialist", "it specialist".
    "\\b(?:hr|it|lon|ekonomi|kommunikations|system|objekt|integrations)\\sspecialist",
    "kurator",
    "sekreterare",
    "koordinator",
    "samordnare",
    "tekniker",
    "ingenjor",
    "utvecklare",
    "projektledare",
    "inforandeledare",
    "administrator",
    "handlaggare",
    "\\bekonom\\b",
    "controller",
    "analytiker",
    "psykolog",
    "psykoterapeut",
    "fysioterapeut",
    "sjukgymnast",
    "arbetsterapeut",
    "dietist",
    "logoped",
    "audionom",
    "naprapat",
    "kiropraktor",
    "osteopat",
    "massor",
    "massageterapeut",
    "kroppsterapeut",
    "case manager",
    "receptionist",
    "lokalvard",
    "vaktmastare",
    "apotekare",
    "\\bfarmaceut\\b",
    // Sektions- och avdelningschef kan vara läkartjänster (t.ex. i radiologi) och får stå kvar.
    "enhetschef",
    "rekryterare",
    "\\blarare\\b",
    "biomedicinsk",
  ].join("|")
);

// Sant när titeln gäller ett annat yrke än läkare och inte samtidigt nämner en läkartjänst.
export function isNonDoctorTitle(title = "") {
  const text = normalizeForCompare(title);
  if (!text) {
    return false;
  }
  return nonDoctorTitlePattern.test(text) && !doctorTitlePattern.test(text);
}

export function classifyJob(title = "", context = "") {
  const combinedText = normalizeForCompare(`${title} ${context}`);
  const titleText = normalizeForCompare(title);
  // Kontroll mot uteslutna roller körs bara på titeln, inte på hela brodtexten.
  // Bemanningsföretag söker ofta "läkare och sjuksköterskor" i samma annons – om vi
  // kontrollerar hela texten försvinner de läkarannonser vi faktiskt vill ha.
  if (
    isNonDoctorTitle(title) ||
    containsExcludedNonDoctorRole(title) ||
    titleText.includes("tandlakare") ||
    titleText.includes("odontolog")
  ) {
    return null;
  }

  const signalText = buildRoleSignalText(title, context);

  if (matchesBtRole(titleText)) {
    return "BT-läkare";
  }

  if (matchesStRole(titleText)) {
    return "ST-läkare";
  }

  if (matchesSpecialistRole(titleText)) {
    return "Specialist";
  }

  if (matchesUnderlakareRole(titleText)) {
    return "Underläkare";
  }

  if (matchesLegitimeradRole(titleText)) {
    return "Legitimerad läkare";
  }

  if (matchesBtRole(signalText)) {
    return "BT-läkare";
  }

  if (matchesStRole(signalText)) {
    return "ST-läkare";
  }

  if (matchesSpecialistRole(signalText)) {
    return "Specialist";
  }

  if (matchesUnderlakareRole(signalText)) {
    return "Underläkare";
  }

  if (matchesLegitimeradRole(signalText)) {
    return "Legitimerad läkare";
  }

  return null;
}

export function containsExcludedNonDoctorRole(value = "") {
  return /sjukskotersk|underskotersk|skotersk|barnmorsk|omvardnad|nurse|nursing/i.test(
    normalizeForCompare(value)
  );
}

function buildRoleSignalText(title = "", context = "") {
  const compact = normalizeWhitespace(context);
  const spotlight = splitSpotlightSentences(compact)
    .filter((sentence) =>
      /(vi söker|söker dig|kvalifikation|krav|du har|vi letar|legitimerad|specialist|underläkare|bt|läkarexamen)/i.test(
        sentence
      )
    )
    .slice(0, 4)
    .join(" ");

  return normalizeForCompare(`${title} ${spotlight}`);
}

// Ordgränser i början så att "fast tjanst" inte blir "st tjanst" och
// "specialist lakare"/"privat lakare" inte blir "st lakare"/"at lakare".
function matchesBtRole(text = "") {
  return (
    /\bbt\b/.test(text) ||
    /\bbt (?:lakare|tjanst|block)/.test(text) ||
    text.includes("bastjanstgoring") ||
    text.includes("bastjanstgoringslakare")
  );
}

function matchesStRole(text = "") {
  return (
    /\bst (?:lakare|tjanst)/.test(text) ||
    text.includes("specialiseringstjanstgoring") ||
    text.includes("sikte pa st") ||
    text.includes("med mojlighet till st") ||
    text.includes("blivande st")
  );
}

function matchesUnderlakareRole(text = "") {
  return (
    text.includes("underlakare") ||
    /\bat lakare/.test(text) ||
    text.includes("lakarkandidat") ||
    text.includes("examinerad underlakare") ||
    text.includes("lakarexamen")
  );
}

function matchesSpecialistRole(text = "") {
  if (containsExcludedNonDoctorRole(text)) {
    return false;
  }

  return (
    text.includes("spec lakare") ||
    text.includes("specialistlakare") ||
    text.includes("specialist i") ||
    text.includes("specialist inom") ||
    text.includes("overlakare") ||
    text.includes("allmanspecialist") ||
    text.includes("radiolog") ||
    text.includes("ortoped") ||
    text.includes("psykiater") ||
    text.includes("anestesi") ||
    text.includes("kirurg") ||
    text.includes("allmanmedicin") ||
    text.includes("specialist")
  );
}

function matchesLegitimeradRole(text = "") {
  return (
    text.includes("leg lakare") ||
    text.includes("legitimerad lakare") ||
    text.includes("distriktslakare") ||
    /\blakare\b/.test(text)
  );
}

export function matchesStockholm(text = "") {
  const normalized = normalizeForCompare(text);
  return stockholmTerms.some((term) => normalized.includes(term));
}

// Nar annonsen har en kand ort far bara ort, titel och arbetsgivare avgora regionen.
// Hela brodtexten gav falska traffar ("Karolinska" i en annons i Angelholm).
export function resolveRegionMatches(job) {
  const location = normalizeForCompare(job.location || "");
  if (unknownLocations.has(location) || unknownLocations.has((job.location || "").trim().toLowerCase())) {
    return { stockholmMatch: job.stockholmMatch, uppsalaMatch: job.uppsalaMatch };
  }

  const strict = [job.location, job.title, job.employer].filter(Boolean).join(" ");
  return { stockholmMatch: matchesStockholm(strict), uppsalaMatch: matchesUppsala(strict) };
}

// Sveriges 21 regioner (lan). Termerna ar normaliserade (utan diakriter) och
// matchas mot ort, titel och arbetsgivare - aldrig mot hela brodtexten.
export const swedishRegions = [
  { id: "stockholm", label: "Stockholm", terms: stockholmTerms },
  { id: "uppsala", label: "Uppsala", terms: uppsalaTerms },
  { id: "sormland", label: "Södermanland", terms: ["sodermanland", "region sormland", "eskilstuna", "nykoping", "katrineholm", "mälarsjukhuset", "malarsjukhuset", "strangnas", "oxelosund", "gnesta", "trosa", "vingaker"] },
  { id: "ostergotland", label: "Östergötland", terms: ["ostergotland", "linkoping", "norrkoping", "motala", "vadstena", "finspang", "mjolby", "valdemarsvik", "kinda", "soderkoping", "ydre", "boxholm", "atvidaberg", "universitetssjukhuset i linkoping"] },
  { id: "jonkoping", label: "Jönköping", terms: ["jonkoping", "region jonkopings lan", "eksjo", "varnamo", "nassjo", "tranas", "vetlanda", "gislaved", "habo", "mullsjo", "savsjo", "varnamo", "ryhov"] },
  { id: "kronoberg", label: "Kronoberg", terms: ["kronoberg", "vaxjo", "ljungby", "alvesta", "markaryd", "almhult", "tingsryd", "lessebo", "uppvidinge"] },
  { id: "kalmar", label: "Kalmar", terms: ["kalmar", "oskarshamn", "vastervik", "nybro", "emmaboda", "monsteras", "hultsfred", "vimmerby", "torsas", "borgholm", "morbylanga"] },
  { id: "gotland", label: "Gotland", terms: ["gotland", "visby", "region gotland"] },
  { id: "blekinge", label: "Blekinge", terms: ["blekinge", "karlskrona", "karlshamn", "ronneby", "olofstrom", "solvesborg"] },
  { id: "skane", label: "Skåne", terms: ["skane", "malmo", "lund", "helsingborg", "kristianstad", "landskrona", "angelholm", "hassleholm", "trelleborg", "ystad", "eslov", "simrishamn", "skanes universitetssjukhus", "klippan", "osby", "perstorp", "bastad", "hoor", "horby", "kavlinge", "svedala", "staffanstorp", "vellinge", "burlov", "sjobo", "tomelilla", "bromolla", "orkelljunga", "svalov", "hoganas", "bjuv"] },
  { id: "halland", label: "Halland", terms: ["halland", "halmstad", "varberg", "kungsbacka", "falkenberg", "hylte", "laholm"] },
  { id: "vastragotaland", label: "Västra Götaland", terms: ["vastra gotaland", "vgregion", "goteborg", "sahlgrenska", "molndal", "ostra sjukhuset", "boras", "skovde", "trollhattan", "uddevalla", "alingsas", "lidkoping", "falkoping", "kungalv", "mariestad", "skaraborg", "nal", "sodra alvsborg", "angered", "partille", "lerum", "harryda", "stenungsund", "lysekil", "stromstad", "vanersborg", "kungälv", "mölnlycke", "molnlycke", "tidaholm", "karlsborg", "tibro", "gotene", "lilla edet", "borås", "bollebygd", "herrljunga", "essunga", "grastorp", "gullspang", "gotene", "svenljunga", "tranemo", "ulricehamn", "orust", "tjorn", "sotenas", "munkedal", "tanum", "dals ed", "bengtsfors", "mellerud", "amal", "ockero"] },
  { id: "varmland", label: "Värmland", terms: ["varmland", "karlstad", "arvika", "kristinehamn", "sunne", "filipstad", "hagfors", "saffle", "torsby", "forshaga", "grums", "arjang", "storfors"] },
  { id: "orebro", label: "Örebro", terms: ["orebro", "karlskoga", "lindesberg", "kumla", "hallsberg", "askersund", "nora", "laxa", "degerfors", "lekeberg", "hallefors", "ljusnarsberg"] },
  { id: "vastmanland", label: "Västmanland", terms: ["vastmanland", "vasteras", "koping", "arboga", "sala", "fagersta", "hallstahammar", "surahammar", "norberg", "skinnskatteberg", "kungsor"] },
  { id: "dalarna", label: "Dalarna", terms: ["dalarna", "falun", "borlange", "mora", "ludvika", "avesta", "hedemora", "leksand", "rattvik", "sater", "malung", "smedjebacken", "orsa", "alvdalen", "gagnef", "vansbro", "sater"] },
  { id: "gavleborg", label: "Gävleborg", terms: ["gavleborg", "gavle", "sandviken", "hudiksvall", "bollnas", "ljusdal", "soderhamn", "ockelbo", "edsbyn", "ovanaker", "nordanstig", "hofors"] },
  { id: "vasternorrland", label: "Västernorrland", terms: ["vasternorrland", "sundsvall", "harnosand", "ornskoldsvik", "kramfors", "solleftea", "timra", "sollefteå", "ragunda"] },
  { id: "jamtland", label: "Jämtland Härjedalen", terms: ["jamtland", "harjedalen", "ostersund", "stromsund", "krokom", "bracke", "are kommun", "sveg"] },
  { id: "vasterbotten", label: "Västerbotten", terms: ["vasterbotten", "umea", "skelleftea", "lycksele", "vindeln", "norsjo", "vannas", "dorotea", "storuman", "sorsele", "vilhelmina", "nordmaling", "robertsfors", "bjurholm", "malå", "asele"] },
  { id: "norrbotten", label: "Norrbotten", terms: ["norrbotten", "lulea", "pitea", "kiruna", "gallivare", "boden", "kalix", "haparanda", "arvidsjaur", "arjeplog", "overkalix", "overtornea", "pajala", "jokkmokk", "alvsbyn", "sunderbyn"] },
];

const regionTermIndex = swedishRegions.map((region) => ({
  id: region.id,
  label: region.label,
  terms: region.terms.map((term) => normalizeForCompare(term)).filter(Boolean),
}));

function termMatches(text, term) {
  // Heltalsmatchning pa ordgrans sa att korta ortnamn (ale, are, mark) inte traffar inuti andra ord.
  // Langre termer far vara borjan pa ett sammansatt ord, men maste borja pa en ordgrans
  // ("koping" ska inte traffa inuti "enkoping").
  return ` ${text} `.includes(` ${term} `) || (term.length >= 6 && ` ${text}`.includes(` ${term}`));
}

export function detectRegion(job) {
  // Explicit region (t.ex. fran Arbetsformedlingens workplace_address.region eller regionens egen Varbi) vinner.
  const explicit = normalizeForCompare(job.regionHint || "");
  if (explicit) {
    for (const region of regionTermIndex) {
      if (region.terms.some((term) => termMatches(explicit, term))) {
        return region.label;
      }
    }
  }

  const strict = normalizeForCompare([job.location, job.employer, job.title].filter(Boolean).join(" "));
  if (!strict) {
    return fallbackRegionLabel(job);
  }

  // Specifika (langre) termer fore generiska: Stockholm/Uppsala sist eftersom deras listor ar breda.
  const order = [...regionTermIndex.slice(2), regionTermIndex[0], regionTermIndex[1]];
  for (const region of order) {
    if (region.terms.some((term) => termMatches(strict, term))) {
      return region.label;
    }
  }
  return fallbackRegionLabel(job);
}

// Kallans egen region (t.ex. vgregion.varbi.com) anvands bara nar annonsen saknar tydlig ort.
function fallbackRegionLabel(job) {
  return job.sourceRegion || null;
}

export function isForeignJob(job) {
  const text = normalizeForCompare(`${job.title || ""} ${job.location || ""}`);
  return /\b(norge|norway|overlege|danmark|denmark|oslo|finland)\b/.test(text);
}

export function matchesUppsala(text = "") {
  const normalized = normalizeForCompare(text);
  return uppsalaTerms.some((term) => normalized.includes(term));
}

export function extractDate(text = "") {
  const compact = normalizeWhitespace(text);

  const isoDateTimeMatch = compact.match(/\b20\d{2}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?\b/);
  if (isoDateTimeMatch) {
    return isoDateTimeMatch[0].replace(" ", "T");
  }

  const isoMatch = compact.match(/\b20\d{2}-\d{2}-\d{2}\b/);
  if (isoMatch) {
    return isoMatch[0];
  }

  const swedishDate = compact.match(
    /\b(\d{1,2})\s+(januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\s+(20\d{2})(?:\s+kl\.?\s*(\d{1,2})[:.](\d{2}))?\b/i
  );
  if (swedishDate) {
    const [, day, monthName, year, hour, minute] = swedishDate;
    const month = swedishMonthMap[monthName.toLowerCase()];
    const date = `${year}-${month}-${String(day).padStart(2, "0")}`;
    return hour && minute
      ? `${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00`
      : date;
  }

  const relative = compact.match(
    /(publicerad for\s+[^|]+|\d+\s+(?:minut|minuter|timme|timmar|dag|dagar|vecka|veckor|manad|manader|ar|month|months|hour|hours|day|days)\s+sedan|be an early applicant|actively hiring)/i
  );
  if (relative) {
    return normalizeWhitespace(relative[0]);
  }

  return null;
}

export function extractLocation(text = "") {
  const compact = normalizeWhitespace(text);

  const labeledMatch = compact.match(
    /(?:Ort|Plats|Placering|Var ligger arbetsplatsen\?|Location)\s*[:|]?\s*([A-ZÅÄÖa-zåäö0-9,/\- ]{2,80})/i
  );
  if (labeledMatch) {
    const candidate = normalizeWhitespace(labeledMatch[1]);
    if (isPlausibleEmployer(candidate)) {
      return candidate;
    }
  }

  const swedenMatch = compact.match(
    /\b([A-ZÅÄÖ][A-Za-zÅÄÖåäö\- ]{1,40},\s*(?:Stockholm County,\s*)?(?:Sweden|Sverige))\b/
  );
  if (swedenMatch) {
    return normalizeWhitespace(swedenMatch[1]);
  }

  const boardMatch = compact.match(
    /\|\s*([A-ZÅÄÖ][A-Za-zÅÄÖåäö\- ]{1,40}?)\s+(?:Lediga tjänster|Publicerad|Ansök|Sista ansökningsdag|Heltid|Deltid)\b/
  );
  if (boardMatch) {
    return normalizeWhitespace(boardMatch[1]);
  }

  const cityOnly = compact.match(
    /\b(Stockholm|Solna|Sundbyberg|Nacka|Huddinge|Ekerö|Stenhamra|Södertälje|Sollentuna|Täby|Uppsala|Knivsta|Tierp|Östhammar|Enköping|Malmö|Göteborg|Varberg|Halmstad|Lysekil|Vällingby|Haninge|Farsta|Sigtuna|Vaxholm|Danderyd|Skövde|Skåne|Östergötland|Västra Götaland|Sverige)\b/
  );
  if (cityOnly) {
    return cityOnly[1];
  }

  if (/sodersjukhuset|sos|stockholms centrum|karolinska|danderyd|ekero|stenhamra/i.test(normalizeForCompare(compact))) {
    return "Stockholm";
  }

  if (/akademiska|region uppsala|lasarettet i enkoping|uppsala/i.test(normalizeForCompare(compact))) {
    return "Uppsala";
  }

  return "Okänd ort";
}

export function normalizeLocationForCompare(location = "") {
  const normalized = normalizeForCompare(location);
  return unknownLocations.has(normalized) ? "" : normalized;
}

export function extractEmployer(text = "", fallback = "") {
  const compact = normalizeWhitespace(text);

  const labeledMatch = compact.match(
    /(?:Organisation|Organization|Arbetsgivare|Employer|Klinik|Verksamhet)\s*[:|]?\s*([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9&,\-./ ]{2,90})/
  );
  if (labeledMatch) {
    const candidate = sanitizeEmployerValue(labeledMatch[1]);
    if (isPlausibleEmployer(candidate)) {
      return candidate;
    }
  }

  const byTextMatch = compact.match(
    /(?:hos|på|till)\s+([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9&,\-./ ]{2,80}?)(?:\s+(?:i|med|som|Stockholm|Uppsala|Sverige)\b|$)/
  );
  if (byTextMatch) {
    const candidate = sanitizeEmployerValue(byTextMatch[1]);
    if (isPlausibleEmployer(candidate)) {
      return candidate;
    }
  }

  const fallbackCandidate = sanitizeEmployerValue(fallback);
  return isPlausibleEmployer(fallbackCandidate) ? fallbackCandidate : "";
}

export function extractEmployerSafe(text = "", fallback = "") {
  const direct = sanitizeEmployerValue(extractEmployer(text, fallback));
  if (isPlausibleEmployer(direct)) {
    return direct;
  }

  const compact = normalizeWhitespace(text);
  const candidateMatch = compact.match(
    /(?:hos|på|till)\s+([A-ZÅÄÖ][A-Za-zÅÄÖåäö0-9&,\-./ ]{2,80}?)(?:\s+(?:i|med|som|för)\b|$)/i
  );

  if (candidateMatch) {
    const candidate = sanitizeEmployerValue(candidateMatch[1]);
    if (isPlausibleEmployer(candidate)) {
      return candidate;
    }
  }

  return "";
}

export function extractStartInfo(text = "") {
  const compact = normalizeWhitespace(text);
  const match = compact.match(
    /(?:Tillträde|Startdatum|Start)\s*[:|]?\s*([^|.]{3,120})/i
  );

  if (match) {
    const candidate = sanitizeStartInfo(match[1]);
    if (
      !/annonsera jobb|rekryteringssystem|vanliga fragor|jobbsokare|karriartips|integritet|familj/i.test(
        normalizeForCompare(candidate)
      )
    ) {
      return candidate;
    }
  }

  return "";
}

export function extractStartInfoSafe(text = "") {
  const compact = normalizeWhitespace(text);
  const safeMatch = compact.match(
    /(?:Tillträde)\s*[:|]?\s*([^|.]{3,120})|(?:Startdatum|Start)\s*[:]\s*([^|.]{3,120})/i
  );

  if (safeMatch) {
    const candidate = sanitizeStartInfo(safeMatch[1] || safeMatch[2] || "");
    if (isPlausibleStartInfo(candidate)) {
      return candidate;
    }
  }

  const fallback = sanitizeStartInfo(extractStartInfo(text));
  return isPlausibleStartInfo(fallback) ? fallback : "";
}

export function hasExpiredDeadlineNotice(text = "") {
  return /observera att sista ansokningsdag har passerat/i.test(normalizeForCompare(text));
}

const swedishMonthNumbers = {
  januari: 1, februari: 2, mars: 3, april: 4, maj: 5, juni: 6,
  juli: 7, augusti: 8, september: 9, oktober: 10, november: 11, december: 12,
};

// Hela eller förkortade månadsnamn ("jan", "sept") till månadsnummer, annars 0.
function swedishMonthNumber(name = "") {
  const lowered = name.toLowerCase();
  if (swedishMonthNumbers[lowered]) {
    return swedishMonthNumbers[lowered];
  }
  if (lowered.length < 3) {
    return 0;
  }
  const hit = Object.keys(swedishMonthNumbers).find((month) => month.startsWith(lowered));
  return hit ? swedishMonthNumbers[hit] : 0;
}

// Giltigt kalenderdatum? (Date.parse rullar annars 30 februari till 2 mars.)
function toValidIsoDate(year, month, day) {
  const iso = `${year}-${String(month).padStart(2, "0")}-${String(Number(day)).padStart(2, "0")}`;
  const parsed = Date.parse(`${iso}T00:00:00Z`);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== iso) {
    return "";
  }
  return iso;
}

// Hämtar "Sista ansökningsdag" ur annonstext som ISO-datum (ÅÅÅÅ-MM-DD), annars "".
export function extractApplicationDeadline(text = "") {
  const compact = normalizeWhitespace(text);
  const match = compact.match(
    /Sista\s+ans[öo]kningsdag(?:en)?(?:\s+(?:är|ar))?\s*[:|]?\s*(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\s+([a-zåäö]+)\.?\s+(\d{4}))/i
  );

  if (!match) {
    return "";
  }

  if (match[1]) {
    return toValidIsoDate(match[1], Number(match[2]), match[3]);
  }

  const month = swedishMonthNumber(match[5]);
  if (!month) {
    return "";
  }

  return toValidIsoDate(match[6], month, match[4]);
}

// Publiceringsdatum: helst datumet efter "Publicerad/Publicerat/Publiceringsdatum".
// Annars första datumet i texten, men aldrig sista ansökningsdagen och aldrig mer än
// ett dygn fram i tiden (det är då nästan alltid ett sista ansökningsdatum).
export function extractPublishedDate(text = "", applicationDeadline = "") {
  const compact = normalizeWhitespace(text);
  const isAcceptable = (value) => {
    if (!value) {
      return false;
    }
    if (!/^\d{4}-\d{2}-\d{2}/.test(value)) {
      return true;
    }
    if (applicationDeadline && value.slice(0, 10) === applicationDeadline.slice(0, 10)) {
      return false;
    }
    const parsed = Date.parse(value);
    return !Number.isFinite(parsed) || parsed <= Date.now() + 24 * 60 * 60 * 1000;
  };

  const labeled = compact.match(/Publicer(?:ad|at|ingsdatum)\s*[:|]?\s*(.{0,40})/i);
  if (labeled) {
    const candidate = extractDate(labeled[1]);
    if (isAcceptable(candidate)) {
      return candidate;
    }
  }

  const fallback = extractDate(compact);
  return isAcceptable(fallback) ? fallback : null;
}

export function buildJobId({ sourceId, title, location, link }) {
  return `${sourceId}-${hashText(
    [normalizeForCompare(title), normalizeLocationForCompare(location), cleanUrl(link)].join("|")
  )}`;
}

export function buildHistoryKey({ title, category, location }) {
  return [
    normalizeForCompare(title),
    normalizeForCompare(category),
    normalizeLocationForCompare(location),
  ]
    .filter(Boolean)
    .join("|");
}

export function buildDuplicateHintKey({ title, category }) {
  return [normalizeForCompare(title), normalizeForCompare(category)].join("|");
}

export function categoryRank(category) {
  const index = categoryOrder.indexOf(category);
  return index === -1 ? 99 : index;
}

export function summarizeTitle(title = "") {
  return normalizeWhitespace(title)
    .replace(/\(extern länk\)/gi, "")
    .replace(/\s+[|·].*$/u, "")
    .replace(/\b(Healthcare Professionals|Vårdpersonal|Lediga jobb|Ansök)\b/gi, "")
    .replace(/\s+-\s+Läkare$/i, "")
    .replace(/\s+Läkare$/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function isIgnoredHref(href = "") {
  const blocked = [
    "#",
    "mailto:",
    "tel:",
    "/privacy",
    "/cookies",
    "/cookie",
    "/login",
    "/signin",
    "/connect",
    "/about",
    "/om-oss",
    "/press",
    "/kontakt",
    "/job-alert",
  ];

  return blocked.some((fragment) => href.toLowerCase().includes(fragment));
}

export function isNoiseTitle(title = "") {
  if (!title) {
    return true;
  }

  const normalized = normalizeForCompare(title);
  const noiseTerms = [
    "lediga jobb",
    "alla jobb",
    "om oss",
    "jobba hos oss",
    "sok",
    "sortera",
    "prenumerera",
    "connect",
    "skapa job alert",
    "visa fler",
    "utvalda jobb",
    "legitimerad",
    "bt programmet",
    "kompetensutveckling",
  ];

  return noiseTerms.includes(normalized) || normalized.length < 6;
}

export function createHistoryEntry(job, currentTimestamp, previous, sourceNames = [job.sourceName]) {
  const base =
    previous ??
    {
      firstSeenAt: currentTimestamp,
      firstSource: job.sourceName,
      sources: [],
      timesSeenAcrossRefreshes: 0,
    };

  const uniqueSources = new Set([...(base.sources ?? []), ...sourceNames]);

  return {
    ...base,
    lastSeenAt: currentTimestamp,
    latestTitle: job.title,
    latestLocation: job.location,
    sources: Array.from(uniqueSources),
    timesSeenAcrossRefreshes: (base.timesSeenAcrossRefreshes ?? 0) + 1,
  };
}

const specialtyMatchers = [
  { label: "allmänmedicin", terms: ["allmanmedicin", "vardcentral", "huslakare", "distriktslakare"] },
  { label: "gynekologi", terms: ["gynekologi", "obstetrik", "gyn"] },
  { label: "psykiatri", terms: ["psykiatri", "psykiater"] },
  { label: "ortopedi", terms: ["ortopedi", "ortoped"] },
  { label: "radiologi", terms: ["radiologi", "radiolog"] },
  { label: "onkologi", terms: ["onkologi", "onkolog"] },
  { label: "kirurgi", terms: ["kirurgi", "kirurg", "kolorektal"] },
  { label: "anestesi och intensivvård", terms: ["anestesi", "intensivvard", "iva"] },
  { label: "barn- och ungdomsmedicin", terms: ["barnmedicin", "barn och ungdomsmedicin", "pediatr"] },
  { label: "akutsjukvård", terms: ["akutsjukvard", "akutmottagning"] },
  { label: "geriatrik", terms: ["geriatrik", "geriatr"] },
  { label: "internmedicin", terms: ["internmedicin"] },
];

// Korta termer (iva, gyn) matchas som hela ord - annars traffar "iva" i "bedriva" och "aktiva".
function specialtyTermMatches(normalizedText, term) {
  return term.length <= 4 ? new RegExp(`\\b${term}\\b`).test(normalizedText) : normalizedText.includes(term);
}

export function detectSpecialty(normalizedText = "") {
  const hit = specialtyMatchers.find(({ terms }) =>
    terms.some((term) => specialtyTermMatches(normalizedText, term))
  );

  return hit?.label ?? "";
}

export function inferRoleLabel(title = "", context = "") {
  const category = classifyJob(title, context);
  const specialty = detectSpecialty(buildRoleSignalText(title, context));

  if (category === "Specialist") {
    return specialty ? `Specialistläkare inom ${specialty}` : "Specialistläkare";
  }

  if (category === "BT-läkare") {
    return "BT-läkare";
  }

  if (category === "ST-läkare") {
    return specialty ? `ST-läkare inom ${specialty}` : "ST-läkare";
  }

  if (category === "Underläkare") {
    return "Underläkare";
  }

  if (category === "Legitimerad läkare") {
    return "Legitimerad läkare";
  }

  return "Läkare";
}

export function buildRoleSummary(title = "", context = "") {
  const normalized = normalizeForCompare(`${title} ${context}`);
  const roleLabel = inferRoleLabel(title, context);
  const specialty = detectSpecialty(normalized);
  const compact = normalizeWhitespace(context);

  if (/ansokan misslyckades|ladda om sidan|fornamn|efternamn|personligt brev/i.test(normalizeForCompare(compact))) {
    return specialty && roleLabel.startsWith("Specialistläkare")
      ? `Söker ${roleLabel.toLowerCase()} med tydligt fokus på ${specialty}.`
      : `Söker ${roleLabel.toLowerCase()} med relevant klinisk erfarenhet och gott patientfokus.`;
  }

  const spotlight = splitSpotlightSentences(compact).find((sentence) =>
    /specialist|legitimerad|underlakare|bt|lakarexamen|allmanmedicin|psykiatri|onkologi|gynekologi|kirurg|anestesi|barn|vi soker|soker en|soker dig|kvalifikation|krav/i.test(
      normalizeForCompare(sentence)
    ) &&
    !/kontakt|telefon|mail|e post|facklig/i.test(normalizeForCompare(sentence))
  );

  if (spotlight) {
    return spotlight;
  }

  if (specialty && roleLabel.startsWith("Specialistläkare")) {
    return `Söker ${roleLabel.toLowerCase()} med tydligt fokus på ${specialty}.`;
  }

  if (roleLabel === "Underläkare") {
    return "Söker underläkare eller läkare med tidig klinisk erfarenhet och stark utvecklingsvilja.";
  }

  if (roleLabel === "BT-läkare") {
    return "Söker BT-läkare med god klinisk grund, samarbetsförmåga och vilja att utvecklas i verksamheten.";
  }

  if (roleLabel.startsWith("ST-läkare")) {
    return specialty
      ? `Söker ${roleLabel.toLowerCase()} med handledningsbar kompetens och tydligt intresse för ${specialty}.`
      : "Söker ST-läkare med god klinisk grund, utvecklingsdriv och stark samarbetsförmåga.";
  }

  if (roleLabel === "Legitimerad läkare") {
    return specialty
      ? `Söker legitimerad läkare med erfarenhet eller intresse för ${specialty}.`
      : "Söker legitimerad läkare med gott patientfokus, struktur och samarbetsförmåga.";
  }

  return specialty
    ? `Söker läkare med inriktning mot ${specialty} och ett tydligt patientfokus.`
    : "Söker läkare med relevant kompetens, trygg klinisk bedömning och god samarbetsförmåga.";
}

function splitSpotlightSentences(text = "") {
  return text
    .split(/(?<=[.!?])\s+|\s+\|\s+|\n+/)
    .map((sentence) => normalizeWhitespace(sentence))
    .filter((sentence) => sentence.length >= 30 && sentence.length <= 260);
}

export function extractEmails(text = "") {
  return Array.from(
    new Set(
      (normalizeWhitespace(text).match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []).map((email) =>
        email.toLowerCase()
      )
    )
  );
}

function normalizePhoneCandidate(value = "") {
  const candidate = normalizeWhitespace(value);
  const digits = candidate.replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 12) {
    return null;
  }

  return candidate;
}

export function extractPhones(text = "") {
  const matches =
    normalizeWhitespace(text).match(/(?<!\d)(?:\+46\s?(?:\(0\)\s?)?|0)[\d\s-]{7,18}\d(?!\d)/g) ?? [];

  return Array.from(
    new Set(
      matches
        .map((match) => normalizePhoneCandidate(match))
        .filter(Boolean)
    )
  );
}

function extractNameFromSnippet(snippet = "", markerPattern = /Kontakt/i) {
  const prepared = normalizeWhitespace(snippet).replace(/([a-zåäö])([A-ZÅÄÖ])/g, "$1 $2");
  const tail = prepared
    .replace(markerPattern, " ")
    .split(/\b(?:Kontakt|Telefon|Tel|E-post|Email|Facklig|Ansök|Publicerad)\b/i)[0]
    .replace(/^[:\s,-]+/, "")
    .trim();

  const normalizedTail = tail.replace(/^([a-zåäö])/, (match) => match.toUpperCase());
  const nameMatch = normalizedTail.match(
    /([A-ZÅÄÖ][A-Za-zÅÄÖåäö.\-]+(?:\s+[A-ZÅÄÖ][A-Za-zÅÄÖåäö.\-]+){0,3})/
  );
  return nameMatch ? normalizeWhitespace(nameMatch[1]) : "";
}

export function extractContactEntries(text = "", sourceName = "") {
  const compact = normalizeWhitespace(text);
  const allEmails = extractEmails(compact);
  const allPhones = extractPhones(compact);
  const entries = [];
  const invalidNames = new Set([
    "en",
    "med",
    "telefon",
    "mail",
    "kontakt",
    "fackliga",
    "ansok",
    "genomga",
  ]);

  const patterns = [
    { role: "Verksamhetschef", regex: /Verksamhetschef[^.]{0,180}/gi },
    { role: "Sektionschef", regex: /Sektionschef[^.]{0,180}/gi },
    { role: "Enhetschef", regex: /Enhetschef[^.]{0,180}/gi },
    { role: "Medicinskt ansvarig", regex: /Medicinskt ansvarig(?: läkare)?[^.]{0,180}/gi },
    { role: "Rekryterande chef", regex: /Rekryterande chef[^.]{0,180}/gi },
    { role: "Kontaktperson", regex: /Kontaktperson[^.]{0,180}/gi },
    { role: "Kontakt för frågor om tjänsten", regex: /Kontakt(?:\s+[A-ZÅÄÖ][^.]{0,160}| för frågor om tjänsten[^.]{0,160})/gi },
  ];

  patterns.forEach(({ role, regex }) => {
    let match;
    while ((match = regex.exec(compact))) {
      const snippet = normalizeWhitespace(match[0]);
      const emails = extractEmails(snippet);
      const phones = extractPhones(snippet);
      const entry = {
        role,
        title: role,
        name: extractNameFromSnippet(snippet, new RegExp(role, "i")) || extractNameFromSnippet(snippet),
        email: emails[0] ?? (allEmails.length === 1 ? allEmails[0] : ""),
        phone: phones[0] ?? (allPhones.length === 1 ? allPhones[0] : ""),
        sourceName,
      };

      if (invalidNames.has(normalizeForCompare(entry.name))) {
        entry.name = "";
      }

      if (entry.name && !/\s/.test(entry.name) && !entry.email && !entry.phone) {
        entry.name = "";
      }

      if (!entry.name && !entry.email && !entry.phone) {
        continue;
      }

      entries.push(entry);
    }
  });

  if (!entries.length && (allEmails.length || allPhones.length)) {
    entries.push({
      role: "Kontaktperson",
      title: "Kontaktperson",
      name: "",
      email: allEmails[0] ?? "",
      phone: allPhones[0] ?? "",
      sourceName,
    });
  }

  const deduped = new Map();
  entries.forEach((entry) => {
    const key = [
      normalizeForCompare(entry.name),
      normalizeForCompare(entry.email),
      normalizeForCompare(entry.phone),
    ].join("|");

    if (!deduped.has(key)) {
      deduped.set(key, entry);
    }
  });

  return Array.from(deduped.values()).slice(0, 6);
}

function isPlausibleEmployer(value = "") {
  const trimmed = normalizeWhitespace(value);
  const normalized = normalizeForCompare(value);
  const singleWord = normalized.split(" ").filter(Boolean);
  const strongEmployerWords = /capio|meliva|kry|karolinska|sodersjukhuset|akademiska|praktikertjanst|familjelakarna/i;
  return (
    Boolean(normalized) &&
    /^[A-ZÅÄÖ]/.test(trimmed) &&
    // Menytext från jobbsajter ("Skapa bevakningAnnonseraSparadeTillbaka...") och hela meningar
    // ("MAL-uppdrag. Innehåll och omfattning utformas") är inga arbetsgivarnamn.
    !/skapa bevakning|annonsera|sparade|tillbaka|arbetsplats$|uppdrag$|\bvag$|gatan$/i.test(normalized) &&
    !/(?<=\p{L}{3})[.!?]\s+\p{L}/u.test(trimmed) &&
    !/annonsera jobb|rekryteringssystem|vanliga fragor|jobbsokare|karriartips|integritet|cookie|hitta dromjobbet|logga in|sign in|linkedin|varbi/i.test(
      normalized
    ) &&
    !/st inom|st till|leg lakare|underlakare|specialistlakare|nu soker vi|vi erbjuder|en dynamisk miljo dar du|att vaxa/i.test(
      normalized
    ) &&
    normalized.split(" ").length <= 10 &&
    normalized.length <= 80 &&
    (!looksLikeStandaloneLocation(normalized) || strongEmployerWords.test(normalized)) &&
    !(singleWord.length === 1 && singleWord[0].length < 4)
  );
}

// Skrapad text saknar ibland mellanrum mellan fälten: "Karolinska UniversitetssjukhusetSista
// ansökningsdag", "Enligt överenskommelseOmfattning: Hel-/deltid". Mellanrum läggs in före
// kända etiketter så att de kan klippas bort.
const gluedLabelPattern =
  /([a-zåäöéü0-9)])(?=(?:Sista ansökningsdag|Ansök senast|Ansök|Publicerad|Tillträde|Intervjuer|Omfattning|Anställningsform|Löneform|Sysselsättningsgrad|Kontaktperson|Sök jobbet)(?![a-zåäö]))/g;

export function unglueFieldLabels(value = "") {
  return String(value ?? "").replace(gluedLabelPattern, "$1 ");
}

function sanitizeEmployerValue(value = "") {
  return normalizeWhitespace(unglueFieldLabels(value))
    .split(
      /\b(?:Sök jobbet|Ansök|Publicerad|Sista ansökningsdag|Tillträde|Startdatum|Löneform|Sysselsättningsgrad|Ort|Län|Vill du|Vi söker|Intresseanmälan|bedrivs|Nu söker vi)\b/i
    )[0]
    .replace(/\s{2,}/g, " ")
    .replace(/[.,;:]+$/g, "")
    .trim();
}

function sanitizeStartInfo(value = "") {
  return normalizeWhitespace(unglueFieldLabels(value))
    .replace(/^(?:sdatum|datum)\s*:\s*/i, "")
    .split(/\b(?:Löneform|Antal lediga befattningar|Sysselsättningsgrad|Ort|Län|Land|Kontakt|Ansök|Publicerad|Sista ansökningsdag|Intervjuer|Omfattning|Anställningsform)\b/i)[0]
    .replace(/\s{2,}/g, " ")
    .trim();
}

function isPlausibleStartInfo(value = "") {
  const normalized = normalizeForCompare(value);
  return (
    Boolean(normalized) &&
    normalized.length >= 3 &&
    normalized.length <= 90 &&
    !/sidan|meny|halso och sjukvard|kultur|kollektivtrafik|regional utveckling|demokrati|politik|forskning|integritet|cookie|jobbsokare/i.test(
      normalized
    )
  );
}

function looksLikeStandaloneLocation(value = "") {
  return /^(stockholm|solna|uppsala|enkoping|knivsta|tierp|osthammar|goteborg|malmo|ystad|norrkoping|visby|bollnas|landskrona|strangnas|huddinge|danderyd)$/i.test(
    value
  );
}

// Arbetsgivare ur en listcell (t.ex. Varbis organisationskolumn): tvättad, eller "" om texten
// inte ser ut som ett namn.
// Skonsam tvätt: klipper bara bort ihopklistrade etiketter och meningar efter namnet
// ("Meliva. På Meliva vårdcentral ..." blir "Meliva"), så att "Region Kalmar län" står kvar.
export function cleanEmployerValue(value = "") {
  const candidate = normalizeWhitespace(unglueFieldLabels(value))
    .split(/\s(?:Sista ansökningsdag|Ansök senast|Ansök|Publicerad|Tillträde|Intervjuer|Omfattning|Sök jobbet)(?![a-zåäö])/)[0]
    .split(/(?<=\p{L}{3})[.!?]\s+(?=\p{L})/u)[0]
    .replace(/[.,;:]+$/g, "")
    .trim();
  return isPlausibleEmployer(candidate) ? candidate : "";
}

// Sista tvätten innan ett jobb sparas eller visas. Körs både efter varje hämtning och när
// servern läser in en äldre cache, så att gamla fel inte ligger kvar till nästa hämtning.
// Returnerar null för annonser som inte är läkartjänster.
export function cleanJobRecord(job) {
  if (!job || typeof job !== "object" || !job.title || isNonDoctorTitle(job.title)) {
    return null;
  }

  // listEmployer är en hjälpkolumn från listsidan och sparas inte i cachen.
  const { listEmployer, ...rest } = job;
  const employer = cleanEmployerValue(listEmployer || job.employer || "");
  const startInfo = job.startInfo ? sanitizeStartInfo(job.startInfo) : "";

  return {
    ...rest,
    employer,
    startInfo: isPlausibleStartInfo(startInfo) ? startInfo : "",
  };
}
