// Läkarspecialiteter för filtret på Jobbradar.
// Källa: Socialstyrelsen, HSLF-FS 2021:8 6 kap. 1 § (lydelse från 2022-12-01, ändrad genom HSLF-FS 2022:54),
// plus tilläggsspecialiteter ur samma ändringsförfattning. Bas/gren-indelningen är inte säkert verifierad,
// så alla visas i en enda lista. Öppen fråga: "Rättspsykiatri" som egen post (källan är otydlig).
//
// Matchning sker mot normaliserad text (gemener, utan diakritiska tecken, endast a-z0-9 och mellanslag).
// Varje term matchas från ordstart, så "kirurg" träffar "kirurgiska" men inte "plastikkirurg".
// Korta termer (3 tecken eller färre) måste vara hela ord, så "iva" inte träffar "aktiva".

export const UNKNOWN_SPECIALTY = "Övrigt/okänd";

export const SPECIALTIES = [
  { label: "Akutsjukvård", terms: ["akutsjukvard", "akutmedicin", "akutlakare", "akutmottagning", "akuten", "emergency medicine"] },
  { label: "Allmänmedicin", terms: ["allmanmedicin", "vardcentral", "halsocentral", "primarvard", "huslakare", "distriktslakare", "familjelakare", "allmanlakare"] },
  { label: "Anestesi och intensivvård", terms: ["anestesi", "anestesiolog", "anestesilakare", "anesthesia", "intensivvard", "intensivvardslakare", "intensive care", "iva"] },
  { label: "Arbets- och miljömedicin", terms: ["miljomedicin", "arbets och miljomedicin"] },
  { label: "Barn- och ungdomsmedicin", terms: ["barnmedicin", "barn och ungdomsmedicin", "barn och ungdomsmottagning", "barnmottagning", "pediatr", "barnlakare"] },
  { label: "Barn- och ungdomsallergologi", terms: ["barn och ungdomsallergolog", "barnallergolog"] },
  { label: "Barn- och ungdomshematologi och onkologi", terms: ["barn och ungdomshematolog", "barn och ungdomsonkolog", "barnhematolog", "barnonkolog"] },
  { label: "Barn- och ungdomskardiologi", terms: ["barn och ungdomskardiolog", "barnkardiolog"] },
  { label: "Barn- och ungdomsneurologi med habilitering", terms: ["barn och ungdomsneurolog", "barnneurolog", "habilitering"] },
  { label: "Barn- och ungdomskirurgi", terms: ["barnkirurgi", "barn och ungdomskirurg", "barnkirurg"] },
  { label: "Barn- och ungdomspsykiatri", terms: ["barn och ungdomspsykiatri", "barnpsykiatri", "ungdomspsykiatri", "bup"] },
  { label: "Neonatologi", terms: ["neonatolog", "neonatologi", "neonatal"] },
  { label: "Klinisk fysiologi", terms: ["klinisk fysiolog"] },
  { label: "Radiologi", terms: ["radiologi", "radiolog"] },
  { label: "Neuroradiologi", terms: ["neuroradiolog", "neuroradiologi"] },
  { label: "Allergologi", terms: ["allergolog", "allergologi"] },
  { label: "Arbetsmedicin", terms: ["arbetsmedicin"] },
  { label: "Beroendemedicin", terms: ["beroendemedicin", "beroendelakare", "beroendeklinik", "beroendemottagning", "beroendevard"] },
  { label: "Endokrinologi och diabetologi", terms: ["endokrinolog", "endokrinologi", "endokrin", "diabetolog", "diabetologi"] },
  { label: "Geriatrik", terms: ["geriatr"] },
  { label: "Hematologi", terms: ["hematolog", "hematologi"] },
  { label: "Internmedicin", terms: ["internmedicin", "internmedicinsk", "medicinklinik"] },
  { label: "Kardiologi", terms: ["kardiolog", "kardiologi"] },
  { label: "Lungsjukdomar", terms: ["lungsjukdom", "lungmedicin", "lungklinik", "lungmottagning", "pulmonolog", "pulmonologi"] },
  { label: "Medicinsk gastroenterologi och hepatologi", terms: ["gastroenterolog", "gastroenterologi", "hepatolog", "hepatologi"] },
  { label: "Njurmedicin", terms: ["njurmedicin", "njurklinik", "njurmottagning", "nefrolog", "nefrologi", "njurlakare"] },
  { label: "Infektionssjukdomar", terms: ["infektionssjukd", "infektionsmedicin", "infektionslakare", "infektionsklinik", "infektionsmottagning"] },
  { label: "Klinisk farmakologi", terms: ["klinisk farmakolog", "klinisk farmakologi"] },
  { label: "Klinisk genetik", terms: ["klinisk genetik", "klinisk genetiker"] },
  { label: "Klinisk immunologi och transfusionsmedicin", terms: ["klinisk immunolog", "transfusionsmedicin", "transfusionsmedicinsk"] },
  { label: "Klinisk kemi", terms: ["klinisk kemi"] },
  { label: "Klinisk mikrobiologi", terms: ["klinisk mikrobiolog", "klinisk mikrobiologi"] },
  { label: "Klinisk patologi", terms: ["patolog", "patologi", "klinisk patologi"] },
  { label: "Klinisk neurofysiologi", terms: ["neurofysiolog", "klinisk neurofysiologi"] },
  { label: "Onkologi", terms: ["onkolog", "onkologi"] },
  { label: "Gynekologisk onkologi", terms: ["gynekologisk onkolog", "gynonkolog"] },
  { label: "Reumatologi", terms: ["reumatolog", "reumatologi"] },
  { label: "Rättsmedicin", terms: ["rattsmedicin", "rattsmedicinsk", "rattsmedicinare"] },
  { label: "Socialmedicin och folkhälsa", terms: ["socialmedicin", "folkhalsa", "folkhalsomedicin"] },
  { label: "Hud- och könssjukdomar", terms: ["hudsjukdom", "hudlakare", "hudklinik", "hudmottagning", "dermatolog", "dermatologi", "konssjukdom", "venerolog"] },
  { label: "Nuklearmedicin", terms: ["nuklearmedicin", "nuklearmedicinsk"] },
  { label: "Palliativ medicin", terms: ["palliativ"] },
  { label: "Smärtlindring", terms: ["smartlindring", "smartlakare"] },
  { label: "Skolhälsovård", terms: ["skolhalsovard", "skolhalsa", "elevhalsa"] },
  { label: "Vårdhygien", terms: ["vardhygien", "vardhygienisk"] },
  { label: "Kirurgi", terms: ["kirurgi", "kirurg"] },
  { label: "Handkirurgi", terms: ["handkirurgi", "handkirurg"] },
  { label: "Kärlkirurgi", terms: ["karlkirurgi", "karlkirurg"] },
  { label: "Plastikkirurgi", terms: ["plastikkirurgi", "plastikkirurg"] },
  { label: "Thoraxkirurgi", terms: ["thoraxkirurgi", "thoraxkirurg"] },
  { label: "Neurokirurgi", terms: ["neurokirurgi", "neurokirurg"] },
  { label: "Ortopedi", terms: ["ortopedi", "ortoped"] },
  { label: "Urologi", terms: ["urologi", "urolog"] },
  { label: "Obstetrik och gynekologi", terms: ["obstetrik", "gynekologi", "gynekolog", "gynekologisk", "kvinnoklinik", "forlossning", "gyn"] },
  { label: "Ögonsjukdomar", terms: ["ogonsjukd", "ogonlakare", "ogonklinik", "ogonmottagning", "ogonsjukvard", "oftalmolog", "oftalmologi"] },
  { label: "Öron-, näs- och halssjukdomar", terms: ["orlsjukd", "oronlakare", "orl", "onh", "oron nas och hals", "onh klinik", "onh mottagning"] },
  { label: "Hörsel- och balansrubbningar", terms: ["horselrubb", "balansrubb"] },
  { label: "Röst- och talrubbningar", terms: ["talrubb", "rostrubb"] },
  { label: "Neurologi", terms: ["neurolog", "neurologi"] },
  { label: "Rehabiliteringsmedicin", terms: ["rehabiliteringsmedicin", "rehabiliteringslakare", "rehabmedicin", "rehabklinik", "rehab station"] },
  { label: "Psykiatri", terms: ["psykiatri", "psykiater", "vuxenpsykiatri", "neuropsykiatri", "psykos", "affektiv"] },
  { label: "Rättspsykiatri", terms: ["rattspsykiatri", "rattspsykiater"] },
  { label: "Äldrepsykiatri", terms: ["aldrepsykiatri", "aldrepsykiater"] },
];

// Ordningen i listan är den som visas i filtret. Övrigt/okänd läggs alltid sist.
export const SPECIALTY_LABELS = [...SPECIALTIES.map((entry) => entry.label), UNKNOWN_SPECIALTY];

export function normalizeSpecialtyText(value = "") {
  return String(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function buildMatcher(term) {
  const normalized = normalizeSpecialtyText(term);
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const tail = normalized.length <= 3 ? "(?:\\s|$)" : "";
  return new RegExp(`(?:^|\\s)${escaped}${tail}`);
}

const compiledSpecialties = SPECIALTIES.map((entry) => ({
  label: entry.label,
  matchers: entry.terms.map(buildMatcher),
}));

// Returnerar alla specialiteter som hittas i texten, eller [] om inga.
export function findSpecialties(text = "") {
  const normalized = normalizeSpecialtyText(text);
  if (!normalized) {
    return [];
  }

  return compiledSpecialties
    .filter(({ matchers }) => matchers.some((matcher) => matcher.test(normalized)))
    .map(({ label }) => label);
}

// Först titel/roll/sammanfattning. Hittas inget där används annonstexten som reserv.
// Saknas entydig träff returneras ["Övrigt/okänd"].
export function classifySpecialties({ primaryText = "", fallbackText = "" } = {}) {
  const primary = findSpecialties(primaryText);
  if (primary.length > 0) {
    return primary;
  }

  // Reservtexten är brusig (en annons nämner ofta flera avdelningar), så den används bara vid entydig träff.
  const fallback = findSpecialties(fallbackText);
  return fallback.length === 1 ? fallback : [UNKNOWN_SPECIALTY];
}
