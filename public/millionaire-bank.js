// Klassisk frågebank inspirerad av "Vem vill bli miljonär?" / "Who Wants to Be a Millionaire?"
// 120 verifierade frågor fördelade över 10 kategorier och 15 svårighetsnivåer (1 000 kr – 1 000 000 kr).

export const MILLIONAIRE_LADDER = [
  { level: 1, prize: "1 000 kr", safe: false },
  { level: 2, prize: "2 000 kr", safe: false },
  { level: 3, prize: "3 000 kr", safe: false },
  { level: 4, prize: "5 000 kr", safe: false },
  { level: 5, prize: "10 000 kr", safe: true },
  { level: 6, prize: "15 000 kr", safe: false },
  { level: 7, prize: "20 000 kr", safe: false },
  { level: 8, prize: "30 000 kr", safe: false },
  { level: 9, prize: "50 000 kr", safe: false },
  { level: 10, prize: "75 000 kr", safe: true },
  { level: 11, prize: "100 000 kr", safe: false },
  { level: 12, prize: "150 000 kr", safe: false },
  { level: 13, prize: "250 000 kr", safe: false },
  { level: 14, prize: "500 000 kr", safe: false },
  { level: 15, prize: "1 000 000 kr", safe: true },
];

export const MILLIONAIRE_CATEGORIES = [
  "Historia",
  "Geografi",
  "Vetenskap & Teknik",
  "Medicin & Kroppen",
  "Sverige & Norden",
  "Kultur & Litteratur",
  "Film & Musik",
  "Sport",
  "Natur & Djur",
  "Allmänbildning & Klassiker",
];

function q(id, category, level, question, options, correctIndex, explanation, hint) {
  return {
    id,
    sourceId: "builtin-millionaire",
    sourceLabel: "Millionaire-banken",
    category,
    level,
    question,
    options,
    correctIndex,
    explanation,
    hint,
  };
}

export const MILLIONAIRE_QUESTIONS = [
  // ===================== HISTORIA (12) =====================
  q(
    "m-his-01",
    "Historia",
    1,
    "Vilket år föll Berlinmuren?",
    ["1987", "1989", "1991", "1993"],
    1,
    "Berlinmuren öppnades natten till den 9 november 1989 efter 28 år som delad stad.",
    "Det skedde i november strax före 1990-talets början."
  ),
  q(
    "m-his-02",
    "Historia",
    2,
    "Vem var USA:s första president?",
    ["Thomas Jefferson", "John Adams", "George Washington", "Benjamin Franklin"],
    2,
    "George Washington svors in som USA:s första president den 30 april 1789.",
    "Huvudstaden bär hans efternamn."
  ),
  q(
    "m-his-03",
    "Historia",
    3,
    "Vilket fartyg sjönk på sin jungfruresa i april 1912?",
    ["RMS Lusitania", "RMS Titanic", "HMHS Britannic", "SS Andrea Doria"],
    1,
    "RMS Titanic kolliderade med ett isberg i Nordatlanten den 14–15 april 1912.",
    "Ett av världens mest kända skeppsbrott, filmatiserat av James Cameron."
  ),
  q(
    "m-his-04",
    "Historia",
    5,
    "Vilken antik civilisation byggde Machu Picchu i dagens Peru?",
    ["Mayafolket", "Aztekerna", "Inkariket", "Olmekerna"],
    2,
    "Machu Picchu uppfördes på 1400-talet av Inkariket högt uppe i Anderna.",
    "Riket sträckte sig längs Sydamerikas västkust och hade Cusco som huvudstad."
  ),
  q(
    "m-his-05",
    "Historia",
    6,
    "Vilket år undertecknades Magna Carta i England?",
    ["1066", "1215", "1348", "1492"],
    1,
    "Kung Johan utan land beseglade Magna Carta vid Runnymede år 1215.",
    "Det skedde i början av 1200-talet."
  ),
  q(
    "m-his-06",
    "Historia",
    7,
    "Vem var den siste tsaren av Ryssland?",
    ["Alexander III", "Nikolaj II", "Peter III", "Ivan VI"],
    1,
    "Nikolaj II abdikerade under februarirevolutionen 1917.",
    "Han tillhörde dynastin Romanov och hade ordningstalet II."
  ),
  q(
    "m-his-07",
    "Historia",
    8,
    "I vilket slag besegrades Napoleon Bonaparte slutgiltigt år 1815?",
    ["Slaget vid Austerlitz", "Slaget vid Leipzig", "Slaget vid Waterloo", "Slaget vid Trafalgar"],
    2,
    "Napoleon besegrades vid Waterloo i nuvarande Belgien den 18 juni 1815.",
    "ABBA vann Eurovision 1974 med en låt uppkallad efter detta slag."
  ),
  q(
    "m-his-08",
    "Historia",
    10,
    "Vilken kejsare lät uppföra Terrakottaarmén i Kina?",
    ["Qin Shi Huangdi", "Kublai Khan", "Kejsar Wu av Han", "Yongle"],
    0,
    "Qin Shi Huangdi, Kinas förste kejsare, lät skapa tusentals terrakottakrigare för sin grav i Xi'an.",
    "Han gav namn åt Qin-dynastin på 200-talet f.Kr."
  ),
  q(
    "m-his-09",
    "Historia",
    11,
    "Vilken fred avslutade det trettioåriga kriget år 1648?",
    ["Freden i Roskilde", "Westfaliska freden", "Freden i Utrecht", "Freden i Brömsebro"],
    1,
    "Westfaliska freden undertecknades 1648 i Münster och Osnabrück i Westfalen.",
    "Freden har namn efter en tysk region i nordväst."
  ),
  q(
    "m-his-10",
    "Historia",
    12,
    "Vilken forntida stad förstördes tillsammans med Pompeji vid Vesuvius utbrott år 79 e.Kr.?",
    ["Ostia", "Herculaneum", "Syrakusa", "Ravenna"],
    1,
    "Herculaneum begravdes under pyroklastiska flöden från Vesuvius år 79 e.Kr.",
    "Stadens namn påminner om den mytologiske hjälten Herkules."
  ),
  q(
    "m-his-11",
    "Historia",
    14,
    "Vilken romersk kejsare legaliserade kristendomen genom ediktet i Milano år 313?",
    ["Diocletianus", "Konstantin den store", "Theodosius I", "Marcus Aurelius"],
    1,
    "Konstantin den store utfärdade tillsammans med Licinius ediktet i Milano år 313.",
    "Han grundade senare staden Konstantinopel."
  ),
  q(
    "m-his-12",
    "Historia",
    15,
    "Vilken upptäcktsresande ledde den första expeditionen som fullbordade en världsomsegling (slutförd 1522 av Elcano)?",
    ["Vasco da Gama", "Ferdinand Magellan", "Francis Drake", "Bartolomeu Dias"],
    1,
    "Ferdinand Magellan startade expeditionen 1519; efter hans död på Filippinerna förde Juan Sebastián Elcano skeppet Victoria hem 1522.",
    "Ett sund vid Sydamerikas sydspets är uppkallat efter honom."
  ),

  // ===================== GEOGRAFI (12) =====================
  q(
    "m-geo-01",
    "Geografi",
    1,
    "Vad heter Australiens huvudstad?",
    ["Sydney", "Melbourne", "Canberra", "Brisbane"],
    2,
    "Canberra valdes 1908 som kompromiss mellan rivalerna Sydney och Melbourne.",
    "Det är varken den största eller näst största staden i landet."
  ),
  q(
    "m-geo-02",
    "Geografi",
    2,
    "Vilken är världens längsta bergskedja ovan havsytan?",
    ["Himalaya", "Klippiga bergen", "Anderna", "Alperna"],
    2,
    "Anderna sträcker sig omkring 7 000 km längs hela Sydamerikas västkust.",
    "Den löper genom bland annat Chile, Peru och Argentina."
  ),
  q(
    "m-geo-03",
    "Geografi",
    3,
    "Vilken flod rinner genom Kairo?",
    ["Eufrat", "Nilen", "Kongofloden", "Niger"],
    1,
    "Nilen rinner norrut genom Egypten och Kairo ut i Medelhavet.",
    "Egyptens klassiska livsnerv."
  ),
  q(
    "m-geo-04",
    "Geografi",
    4,
    "Vilket land har flest naturliga sjöar i världen?",
    ["Finland", "Ryssland", "Kanada", "Sverige"],
    2,
    "Kanada har över hälften av alla naturliga sjöar i världen.",
    "Landet ligger i Nordamerika."
  ),
  q(
    "m-geo-05",
    "Geografi",
    6,
    "Vilken är världens djupaste sjö?",
    ["Tanganyikasjön", "Bajkalsjön", "Kaspiska havet", "Vostoksjön"],
    1,
    "Bajkalsjön i Sibirien når ett maximalt djup på cirka 1 642 meter.",
    "Den ligger i södra Sibirien i Ryssland."
  ),
  q(
    "m-geo-06",
    "Geografi",
    7,
    "Vilket sund skiljer Europa från Afrika mellan Spanien och Marocko?",
    ["Bosporen", "Gibraltarsundet", "Messinasundet", "Hormuzsundet"],
    1,
    "Gibraltarsundet förbinder Medelhavet med Atlanten och är som smalast cirka 14 km brett.",
    "Uppkallat efter klippan på den europeiska sidan."
  ),
  q(
    "m-geo-07",
    "Geografi",
    8,
    "Vad heter huvudstaden i Kazakstan (sedan namnbytet tillbaka 2022)?",
    ["Almaty", "Astana", "Tasjkent", "Bisjkek"],
    1,
    "Huvudstaden heter Astana (kallades Nur-Sultan 2019–2022).",
    "Namnet betyder ordagrant 'huvudstad' på kazakiska."
  ),
  q(
    "m-geo-08",
    "Geografi",
    9,
    "I vilket hav ligger ögruppen Maldiverna?",
    ["Stilla havet", "Indiska oceanen", "Karibiska havet", "Röda havet"],
    1,
    "Maldiverna ligger sydväst om Indien och Sri Lanka i Indiska oceanen.",
    "Havet har namn efter subkontinenten norr om ögruppen."
  ),
  q(
    "m-geo-09",
    "Geografi",
    11,
    "Vilken öken är världens torraste icke-polära öken?",
    ["Sahara", "Gobiöknen", "Atacamaöknen", "Kalahariöknen"],
    2,
    "Atacamaöknen i norra Chile har platser där regn nästan aldrig uppmätts.",
    "Den ligger mellan Anderna och Stilla havet i Sydamerika."
  ),
  q(
    "m-geo-10",
    "Geografi",
    12,
    "Vilket land har världens längsta kustlinje?",
    ["Indonesien", "Ryssland", "Kanada", "Norge"],
    2,
    "Kanadas kustlinje inklusive alla arktiska öar är över 202 000 km lång.",
    "Många tusen arktiska öar gör kusten enorm."
  ),
  q(
    "m-geo-11",
    "Geografi",
    13,
    "Vilket afrikanskt land är helt omslutet av Sydafrika?",
    ["Eswatini", "Lesotho", "Botswana", "Malawi"],
    1,
    "Lesotho är en enklav som helt omges av Sydafrika.",
    "Huvudstaden heter Maseru."
  ),
  q(
    "m-geo-12",
    "Geografi",
    15,
    "Vilken av följande floder mynnar ut i Kaspiska havet?",
    ["Donau", "Volga", "Dnepr", "Ob"],
    1,
    "Volga är Europas längsta flod (cirka 3 530 km) och mynnar i ett stort delta i Kaspiska havet.",
    "Tänk på Europas längsta flod, som rinner genom Ryssland."
  ),

  // ===================== VETENSKAP & TEKNIK (12) =====================
  q(
    "m-vet-01",
    "Vetenskap & Teknik",
    1,
    "Vilket grundämne har den kemiska beteckningen Au?",
    ["Silver", "Guld", "Argon", "Aluminium"],
    1,
    "Au kommer från latinets 'aurum', som betyder guld.",
    "En eftertraktad ädelmetall med gult skimmer."
  ),
  q(
    "m-vet-02",
    "Vetenskap & Teknik",
    2,
    "Vilken planet i vårt solsystem är närmast solen?",
    ["Venus", "Mars", "Merkurius", "Jorden"],
    2,
    "Merkurius kretsar närmast solen på ett medelavstånd av cirka 58 miljoner km.",
    "Den är också den minsta av de åtta planeterna."
  ),
  q(
    "m-vet-03",
    "Vetenskap & Teknik",
    3,
    "Vilken gas utgör cirka 78 procent av jordens atmosfär?",
    ["Syre", "Koldioxid", "Kväve", "Argon"],
    2,
    "Torr luft består av cirka 78 % kväve (N₂) och 21 % syre (O₂).",
    "Kemisk beteckning N."
  ),
  q(
    "m-vet-04",
    "Vetenskap & Teknik",
    4,
    "Vem formulerade den allmänna relativitetsteorin?",
    ["Isaac Newton", "Niels Bohr", "Albert Einstein", "Max Planck"],
    2,
    "Albert Einstein publicerade den allmänna relativitetsteorin 1915.",
    "Känd även för ekvationen E = mc²."
  ),
  q(
    "m-vet-05",
    "Vetenskap & Teknik",
    5,
    "Vid vilken temperatur visar Celsius- och Fahrenheitskalorna exakt samma siffra?",
    ["0 grader", "-20 grader", "-40 grader", "-273 grader"],
    2,
    "-40 °C är exakt lika med -40 °F.",
    "Det är rejält kallt, långt under fryspunkten."
  ),
  q(
    "m-vet-06",
    "Vetenskap & Teknik",
    7,
    "Vilken metall är flytande vid vanlig rumstemperatur?",
    ["Gallium", "Kvicksilver", "Bly", "Natrium"],
    1,
    "Kvicksilver (Hg) har en smältpunkt på -38,8 °C och är flytande vid rumstemperatur.",
    "Användes förr i termometrar."
  ),
  q(
    "m-vet-07",
    "Vetenskap & Teknik",
    8,
    "Vad mäter man med SI-enheten pascal (Pa)?",
    ["Elektrisk resistans", "Tryck", "Frekvens", "Magnetfält"],
    1,
    "1 pascal motsvarar 1 newton per kvadratmeter och är SI-enheten för tryck.",
    "Används ofta som hektopascal (hPa) i väderprognoser."
  ),
  q(
    "m-vet-08",
    "Vetenskap & Teknik",
    9,
    "Vem upptäckte penicillinet år 1928?",
    ["Louis Pasteur", "Robert Koch", "Alexander Fleming", "Joseph Lister"],
    2,
    "Skotten Alexander Fleming observerade att mögelsvampen Penicillium hämmade bakterietillväxt.",
    "Han delade Nobelpriset i fysiologi eller medicin 1945."
  ),
  q(
    "m-vet-09",
    "Vetenskap & Teknik",
    11,
    "Hur lång tid tar det ungefär för ljuset att färdas från solen till jorden?",
    ["8 sekunder", "8 minuter", "80 minuter", "8 timmar"],
    1,
    "Med ljushastigheten cirka 300 000 km/s tar sträckan på 150 miljoner km omkring 8 minuter och 20 sekunder.",
    "Det rör sig om en handfull minuter."
  ),
  q(
    "m-vet-10",
    "Vetenskap & Teknik",
    12,
    "Vilken av Saturnus månar har en tät atmosfär och sjöar av flytande metan?",
    ["Europa", "Titan", "Ganymedes", "Io"],
    1,
    "Titan är Saturnus största måne och den enda månen med en tät atmosfär.",
    "Den delar namn med jättarna i grekisk mytologi."
  ),
  q(
    "m-vet-11",
    "Vetenskap & Teknik",
    13,
    "Vilket grundämne har atomnummer 79?",
    ["Platina", "Guld", "Kvicksilver", "Silver"],
    1,
    "Guld (Au) har atomnummer 79 i periodiska systemet.",
    "Samma ädelmetall som har beteckningen Au."
  ),
  q(
    "m-vet-12",
    "Vetenskap & Teknik",
    15,
    "Vem var den första personen att vinna två Nobelpris i två olika vetenskapliga discipliner?",
    ["Linus Pauling", "Marie Curie", "John Bardeen", "Frederick Sanger"],
    1,
    "Marie Curie fick Nobelpriset i fysik 1903 och i kemi 1911.",
    "Hon upptäckte grundämnena polonium och radium."
  ),

  // ===================== MEDICIN & KROPPEN (12) =====================
  q(
    "m-med-01",
    "Medicin & Kroppen",
    1,
    "Vilket är människokroppens största inre organ?",
    ["Hjärnan", "Levern", "Lungan", "Magsäcken"],
    1,
    "Levern väger cirka 1,5 kg hos en vuxen och är kroppens största inre organ (huden är störst totalt).",
    "Den ligger under höger revbensbåge och producerar galla."
  ),
  q(
    "m-med-02",
    "Medicin & Kroppen",
    2,
    "Vilken blodgrupp brukar kallas universalgivare för röda blodkroppar (erytrocyter)?",
    ["AB+", "A+", "0-", "B-"],
    2,
    "Blodgrupp 0 RhD-negativ saknar A-, B- och D-antigen på erytrocyterna och kan ges i akuta nödlägen.",
    "Den saknar både A-, B- och Rh-faktor."
  ),
  q(
    "m-med-03",
    "Medicin & Kroppen",
    3,
    "Hur många kammare och förmak har människans hjärta totalt?",
    ["2 rum", "3 rum", "4 rum", "6 rum"],
    2,
    "Hjärtat har fyra hålrum: höger och vänster förmak samt höger och vänster kammare.",
    "Två på höger sida och två på vänster."
  ),
  q(
    "m-med-04",
    "Medicin & Kroppen",
    4,
    "Vilket hormon produceras av betacellerna i bukspottkörteln och sänker blodsockret?",
    ["Glukagon", "Adrenalin", "Insulin", "Kortisol"],
    2,
    "Insulin frisätts från de Langerhanska öarnas betaceller vid stigande blodsocker.",
    "Brist eller resistens mot detta hormon ger diabetes."
  ),
  q(
    "m-med-05",
    "Medicin & Kroppen",
    5,
    "Var i kroppen sitter människans minsta ben, stigbygeln (stapes)?",
    ["I lillfingret", "I näsan", "I mellanörat", "I fotleden"],
    2,
    "Stigbygeln är ett av de tre hörselbenen i mellanörat (hammaren, städet och stigbygeln).",
    "Det hjälper till att överföra ljudvågor."
  ),
  q(
    "m-med-06",
    "Medicin & Kroppen",
    6,
    "Hur många kromosomer har normalt en mänsklig kroppscell (somatisk cell)?",
    ["23", "44", "46", "48"],
    2,
    "En vanlig mänsklig kroppscell har 46 kromosomer ordnade i 23 par.",
    "23 par blir dubbelt så många."
  ),
  q(
    "m-med-07",
    "Medicin & Kroppen",
    8,
    "Vilket vitamin bildas i huden med hjälp av solljus (UVB)?",
    ["Vitamin A", "Vitamin B12", "Vitamin C", "Vitamin D"],
    3,
    "UVB-strålning omvandlar 7-dehydrokolesterol i huden till vitamin D3.",
    "Viktigt för kalkupptag och skelett, särskilt i Norden."
  ),
  q(
    "m-med-08",
    "Medicin & Kroppen",
    9,
    "Vilken kranialnerv (hjärnnerv) ansvarar främst för parasympatisk styrning av hjärta och mag-tarmkanal?",
    ["Nervus trigeminus (V)", "Nervus facialis (VII)", "Nervus vagus (X)", "Nervus hypoglossus (XII)"],
    2,
    "Nervus vagus (kranialnerv X) är den längsta kranialnerven och leder merparten av kroppens parasympatiska fibrer.",
    "Namnet kommer från latinets ord för 'vandrande'."
  ),
  q(
    "m-med-09",
    "Medicin & Kroppen",
    10,
    "Vilken hjärtklaff sitter mellan vänster förmak och vänster kammare?",
    ["Trikuspidalklaffen", "Mitralisklaffen", "Aortaklaffen", "Pulmonalisklaffen"],
    1,
    "Mitralisklaffen (bikuspidalklaffen) hindrar blodet från att flöda tillbaka till vänster förmak under systole.",
    "Den har fått sitt namn efter en biskopsmössa (mitra)."
  ),
  q(
    "m-med-10",
    "Medicin & Kroppen",
    12,
    "Vilken bakterie orsakar majoriteten av magsår (ulcus) och gav Marshall och Warren Nobelpriset 2005?",
    ["Escherichia coli", "Helicobacter pylori", "Staphylococcus aureus", "Clostridioides difficile"],
    1,
    "Helicobacter pylori trivs i magsäckens sura miljö tack vare enzymet ureas.",
    "Släktnamnet anspelar på dess spiralformade utseende."
  ),
  q(
    "m-med-11",
    "Medicin & Kroppen",
    13,
    "Vad kallas den mekanism där njurarna och lungorna reglerar blodets pH-värde? Vad är det normala arteriella pH-intervallet?",
    ["6,85–6,95", "7,00–7,10", "7,35–7,45", "7,65–7,75"],
    2,
    "Arteriellt blod har ett snävt reglerat normalintervall på pH 7,35–7,45.",
    "Strax över neutralt (7,0)."
  ),
  q(
    "m-med-12",
    "Medicin & Kroppen",
    15,
    "Vilket protein i erytrocyterna binder syrgas med hjälp av järnjoner i hemgrupper?",
    ["Albumin", "Fibrinogen", "Hemoglobin", "Ferritin"],
    2,
    "Varje hemoglobinmolekyl innehåller fyra hemgrupper som kan binda upp till fyra syrgasmolekyler.",
    "Förkortas ofta Hb i blodprover."
  ),

  // ===================== SVERIGE & NORDEN (12) =====================
  q(
    "m-sve-01",
    "Sverige & Norden",
    1,
    "Vilken är Sveriges största sjö till ytan?",
    ["Vättern", "Mälaren", "Vänern", "Hjälmaren"],
    2,
    "Vänern är Sveriges och hela EU:s största sjö med en yta på cirka 5 650 km².",
    "Den ligger mellan Värmland, Dalsland och Västergötland."
  ),
  q(
    "m-sve-02",
    "Sverige & Norden",
    2,
    "Vad heter Sveriges högsta berg?",
    ["Sarektjåkkå", "Kebnekaise", "Åreskutan", "Helags"],
    1,
    "Kebnekaises nordtopp (och tidigare sydtoppen) är Sveriges högsta punkt, nära 2 097 meter över havet.",
    "Ligger i Kiruna kommun i Lappland."
  ),
  q(
    "m-sve-03",
    "Sverige & Norden",
    3,
    "Vilket år gick Sverige med i Europeiska unionen (EU)?",
    ["1989", "1992", "1995", "2001"],
    2,
    "Sverige blev medlem i EU den 1 januari 1995 efter folkomröstningen i november 1994.",
    "Det skedde samtidigt som Finland och Österrike."
  ),
  q(
    "m-sve-04",
    "Sverige & Norden",
    4,
    "Vilken svensk vetenskapsman skapade den moderna biologiska systematiken (binär nomenklatur)?",
    ["Anders Celsius", "Carl von Linné", "Jöns Jacob Berzelius", "Alfred Nobel"],
    1,
    "Carl von Linné införde det tvåledade latinska namnsystemet för växter och djur på 1700-talet.",
    "Han kallades 'Blomsterkungen' och verkade i Uppsala."
  ),
  q(
    "m-sve-05",
    "Sverige & Norden",
    5,
    "Vilket år infördes högertrafik i Sverige?",
    ["1957", "1963", "1967", "1971"],
    2,
    "Dagen H inträffade söndagen den 3 september 1967 klockan 05.00.",
    "Samma årtionde som månlandningen, sent på 60-talet."
  ),
  q(
    "m-sve-06",
    "Sverige & Norden",
    7,
    "Vilken ö är Sveriges näst största ö?",
    ["Orust", "Öland", "Hisingen", "Värmdö"],
    1,
    "Öland (1 342 km²) är Sveriges näst största ö efter Gotland (2 994 km²).",
    "Den förbinds med fastlandet via en lång bro från Kalmar."
  ),
  q(
    "m-sve-07",
    "Sverige & Norden",
    8,
    "Vilken svensk regent grundade Göteborg år 1621?",
    ["Gustav Vasa", "Karl IX", "Gustav II Adolf", "Drottning Kristina"],
    2,
    "Gustav II Adolf utfärdade Göteborgs stadsprivilegier år 1621.",
    "Han står staty på torget med hans namn i centrala Göteborg och pekar 'Här ska staden ligga'."
  ),
  q(
    "m-sve-08",
    "Sverige & Norden",
    9,
    "Vad heter Islands parlament, ett av världens äldsta?",
    ["Stortinget", "Folketinget", "Alltinget", "Lagtinget"],
    2,
    "Islands Allting (Alþingi) samlades första gången vid Þingvellir redan år 930.",
    "Börjar på 'All-'."
  ),
  q(
    "m-sve-09",
    "Sverige & Norden",
    10,
    "Vilket år upplöstes unionen mellan Sverige och Norge?",
    ["1814", "1865", "1905", "1918"],
    2,
    "Svensk-norska unionen upplöstes fredligt 1905 genom Karlstadsförhandlingarna.",
    "I början av 1900-talet."
  ),
  q(
    "m-sve-10",
    "Sverige & Norden",
    12,
    "Vilket är det enda svenska landskap som inte har någon kust mot havet och heller inte gränsar till något annat land?",
    ["Närke", "Dalarna", "Jämtland", "Värmland"],
    0,
    "Närke ligger helt omgivet av andra svenska landskap (Västmanland, Södermanland, Östergötland, Västergötland och Värmland).",
    "Residensstaden i länet är Örebro."
  ),
  q(
    "m-sve-11",
    "Sverige & Norden",
    13,
    "Vilken svensk stad fick sitt universitet först, redan år 1477?",
    ["Lund", "Uppsala", "Stockholm", "Göteborg"],
    1,
    "Uppsala universitet grundades 1477 av ärkebiskop Jakob Ulvsson och är Nordens äldsta universitet.",
    "Sveriges fjärde största stad, strax norr om Stockholm."
  ),
  q(
    "m-sve-12",
    "Sverige & Norden",
    14,
    "Vilket år kröntes Gustav Vasa till kung i Strängnäs, vilket firas som Sveriges nationaldag den 6 juni?",
    ["1520", "1523", "1527", "1531"],
    1,
    "Gustav Vasa valdes till kung den 6 juni 1523, vilket markerade slutet på Kalmarunionen.",
    "Tre år efter Stockholms blodbad (1520)."
  ),

  // ===================== KULTUR & LITTERATUR (12) =====================
  q(
    "m-kul-01",
    "Kultur & Litteratur",
    1,
    "Vem skrev pjäsen 'Romeo och Julia'?",
    ["Charles Dickens", "William Shakespeare", "Oscar Wilde", "Christopher Marlowe"],
    1,
    "William Shakespeare skrev 'Romeo och Julia' i mitten av 1590-talet.",
    "Englands mest kände dramatiker, född i Stratford-upon-Avon."
  ),
  q(
    "m-kul-02",
    "Kultur & Litteratur",
    2,
    "Vem målade tavlan 'Mona Lisa'?",
    ["Michelangelo", "Rafael", "Leonardo da Vinci", "Sandro Botticelli"],
    2,
    "Leonardo da Vinci målade Mona Lisa i början av 1500-talet; tavlan hänger på Louvren i Paris.",
    "Renässansgeni som också skissade flygmaskiner."
  ),
  q(
    "m-kul-03",
    "Kultur & Litteratur",
    3,
    "Vem var den första kvinnan som fick Nobelpriset i litteratur (1909)?",
    ["Astrid Lindgren", "Selma Lagerlöf", "Karin Boye", "Sigrid Undset"],
    1,
    "Selma Lagerlöf tilldelades Nobelpriset i litteratur 1909 och skrev bland annat 'Nils Holgerssons underbara resa genom Sverige'.",
    "Hon bodde på Mårbacka i Värmland."
  ),
  q(
    "m-kul-04",
    "Kultur & Litteratur",
    5,
    "Vilken författare skapade detektiven Sherlock Holmes?",
    ["Agatha Christie", "Arthur Conan Doyle", "Edgar Allan Poe", "G.K. Chesterton"],
    1,
    "Sir Arthur Conan Doyle introducerade Sherlock Holmes i 'En studie i rött' år 1887.",
    "Han var själv utbildad läkare i Edinburgh."
  ),
  q(
    "m-kul-05",
    "Kultur & Litteratur",
    6,
    "Vilken konstnär målade det berömda verket 'Skriet'?",
    ["Vincent van Gogh", "Edvard Munch", "Gustav Klimt", "Pablo Picasso"],
    1,
    "Den norske målaren Edvard Munch skapade flera versioner av 'Skriet' med start 1893.",
    "En norsk expressionist."
  ),
  q(
    "m-kul-06",
    "Kultur & Litteratur",
    7,
    "Vem skrev den dystopiska romanen '1984'?",
    ["Aldous Huxley", "Ray Bradbury", "George Orwell", "H.G. Wells"],
    2,
    "George Orwell publicerade '1984' år 1949 och myntade begrepp som 'Storebror ser dig'.",
    "Han skrev också 'Djurfarmen'."
  ),
  q(
    "m-kul-07",
    "Kultur & Litteratur",
    9,
    "I vilket museum i Paris finns skulpturen 'Venus från Milo'?",
    ["Musée d'Orsay", "Centre Pompidou", "Louvren", "Musée Rodin"],
    2,
    "Venus från Milo är ett av Louvrens mest kända antika konstverk.",
    "Samma museum som Mona Lisa."
  ),
  q(
    "m-kul-08",
    "Kultur & Litteratur",
    10,
    "Vem skrev det grekiska eposet 'Odysséen'?",
    ["Sofokles", "Homeros", "Euripides", "Vergilius"],
    1,
    "Homeros tillskrivs både 'Iliaden' och 'Odysséen'.",
    "En antik grekisk skald som enligt traditionen var blind."
  ),
  q(
    "m-kul-09",
    "Kultur & Litteratur",
    11,
    "Vilken svensk författare skrev romanen 'Utvandrarna' (1949)?",
    ["August Strindberg", "Vilhelm Moberg", "Eyvind Johnson", "Ivar Lo-Johansson"],
    1,
    "Vilhelm Moberg skrev den berömda utvandrarserien om Karl-Oskar och Kristina från Småland.",
    "Hans böcker blev även musikalen 'Kristina från Duvemåla'."
  ),
  q(
    "m-kul-10",
    "Kultur & Litteratur",
    12,
    "Vem målade taket i Sixtinska kapellet i Vatikanstaten?",
    ["Donatello", "Michelangelo", "Bernini", "Caravaggio"],
    1,
    "Michelangelo målade takfreskerna i Sixtinska kapellet mellan 1508 och 1512.",
    "Han skulpterade också marmorskulpturen 'David'."
  ),
  q(
    "m-kul-11",
    "Kultur & Litteratur",
    14,
    "Vilken författare skrev 'Brott och straff' (1866)?",
    ["Lev Tolstoj", "Fjodor Dostojevskij", "Anton Tjechov", "Nikolaj Gogol"],
    1,
    "Fjodor Dostojevskij skrev 'Brott och straff' om studenten Raskolnikov i Sankt Petersburg.",
    "Rysk författare som också skrev 'Bröderna Karamazov'."
  ),
  q(
    "m-kul-12",
    "Kultur & Litteratur",
    15,
    "Vilket språk skrevs ursprungligen Miguel de Cervantes roman 'Don Quijote' på?",
    ["Italienska", "Portugisiska", "Spanska", "Franska"],
    2,
    "'Don Quijote' publicerades på spanska (kastilianska) i två delar 1605 och 1615.",
    "Riddaren kom från regionen La Mancha."
  ),

  // ===================== FILM & MUSIK (12) =====================
  q(
    "m-fil-01",
    "Film & Musik",
    1,
    "Vilket band slog igenom med albumet 'Abbey Road' och låtar som 'Hey Jude'?",
    ["The Rolling Stones", "The Beatles", "Pink Floyd", "Queen"],
    1,
    "The Beatles från Liverpool gav ut 'Abbey Road' 1969.",
    "John, Paul, George och Ringo."
  ),
  q(
    "m-fil-02",
    "Film & Musik",
    2,
    "Vem regisserade filmerna 'Jurassic Park', 'Hajen' och 'Schindler's List'?",
    ["George Lucas", "Steven Spielberg", "Martin Scorsese", "Ridley Scott"],
    1,
    "Steven Spielberg regisserade alla tre klassikerna.",
    "En av Hollywoods mest framgångsrika regissörer genom tiderna."
  ),
  q(
    "m-fil-03",
    "Film & Musik",
    3,
    "Hur många tangenter har ett standardpiano av full storlek?",
    ["76", "84", "88", "92"],
    2,
    "Ett standardpiano har 88 tangenter: 52 vita och 36 svarta.",
    "Två likadana siffror."
  ),
  q(
    "m-fil-04",
    "Film & Musik",
    4,
    "Vem komponerade 'De fyra årstiderna'?",
    ["Johann Sebastian Bach", "Wolfgang Amadeus Mozart", "Antonio Vivaldi", "Ludwig van Beethoven"],
    2,
    "Den italienske barockkompositören Antonio Vivaldi publicerade violinkonserterna 1725.",
    "En rödlockig italiensk präst och violinist från Venedig."
  ),
  q(
    "m-fil-05",
    "Film & Musik",
    6,
    "Vilken svensk regissör gjorde 'Det sjunde inseglet' och 'Fanny och Alexander'?",
    ["Bo Widerberg", "Ingmar Bergman", "Lasse Hallström", "Ruben Östlund"],
    1,
    "Ingmar Bergman är en av filmhistoriens mest hyllade regissörer.",
    "Känd för schackpartiet med Döden på stranden."
  ),
  q(
    "m-fil-06",
    "Film & Musik",
    7,
    "Vilken sångare kallades 'The King of Pop' och gav ut 'Thriller' 1982?",
    ["Prince", "Michael Jackson", "Elvis Presley", "Stevie Wonder"],
    1,
    "Michael Jacksons 'Thriller' är världens mest sålda studioalbum genom tiderna.",
    "Berömd för danssteget Moonwalk."
  ),
  q(
    "m-fil-07",
    "Film & Musik",
    8,
    "Vilken film vann flest Oscars (11 stycken, delat rekord med Ben-Hur och Titanic) år 2004?",
    ["Gladiator", "Sagan om konungens återkomst", "Avatar", "Oppenheimer"],
    1,
    "'Sagan om konungens återkomst' vann samtliga 11 Oscars den var nominerad till.",
    "Tredje delen i Peter Jacksons Tolkien-trilogi."
  ),
  q(
    "m-fil-08",
    "Film & Musik",
    10,
    "Vilken kompositör skrev sin nionde symfoni ('An die Freude') trots att han då var nästan helt döv?",
    ["Franz Schubert", "Ludwig van Beethoven", "Johannes Brahms", "Joseph Haydn"],
    1,
    "Beethovens nionde symfoni uruppfördes i Wien år 1824.",
    "Tysk tonsättare med känd femte symfoni ('da-da-da-daaa')."
  ),
  q(
    "m-fil-09",
    "Film & Musik",
    11,
    "Vilket år vann ABBA Eurovision Song Contest i Brighton med 'Waterloo'?",
    ["1972", "1974", "1976", "1978"],
    1,
    "ABBA vann den 6 april 1974, vilket blev Sveriges första seger i tävlingen.",
    "Mitt i första halvan av 1970-talet."
  ),
  q(
    "m-fil-10",
    "Film & Musik",
    12,
    "Vem komponerade filmmusiken till både 'Star Wars', 'Indiana Jones' och 'Harry Potter' (första tre filmerna)?",
    ["Hans Zimmer", "Ennio Morricone", "John Williams", "Howard Shore"],
    2,
    "John Williams är en av filmhistoriens mest nominerade Oscarskompositörer.",
    "Har samarbetat med Steven Spielberg i över 50 år."
  ),
  q(
    "m-fil-11",
    "Film & Musik",
    13,
    "Vilken opera av Georges Bizet utspelar sig i Sevilla och innehåller 'Habanera'?",
    ["La traviata", "Carmen", "Tosca", "Figaros bröllop"],
    1,
    "Georges Bizets 'Carmen' hade premiär i Paris 1875.",
    "Titelrollen är en eldig cigarrfabrikörska."
  ),
  q(
    "m-fil-12",
    "Film & Musik",
    14,
    "Vilken var den första icke-engelskspråkiga filmen som vann en Oscar för Bästa film (2020)?",
    ["Roma", "Parasit", "Livet är underbart", "Amour"],
    1,
    "Bong Joon-hos sydkoreanska 'Parasit' skrev Oscars-historia år 2020.",
    "En sydkoreansk mörk thriller-komedi."
  ),

  // ===================== SPORT (12) =====================
  q(
    "m-spo-01",
    "Sport",
    1,
    "Hur många spelare har ett fotbollslag på planen samtidigt vid avspark?",
    ["9", "10", "11", "12"],
    2,
    "Varje fotbollslag ställer upp med 11 spelare på planen (inklusive målvakt).",
    "Tio utespelare plus en målvakt."
  ),
  q(
    "m-spo-02",
    "Sport",
    2,
    "I vilken stad hölls de första moderna olympiska spelen år 1896?",
    ["Paris", "Aten", "London", "Rom"],
    1,
    "De första moderna sommar-OS arrangerades i Aten i april 1896.",
    "Greklands huvudstad."
  ),
  q(
    "m-spo-03",
    "Sport",
    3,
    "Hur långt är ett maratonlopp?",
    ["40,0 km", "42,195 km", "45,0 km", "50,0 km"],
    1,
    "Den officiella maratondistansen 42 195 meter fastställdes utifrån banan vid OS i London 1908.",
    "Strax över fyra mil."
  ),
  q(
    "m-spo-04",
    "Sport",
    4,
    "Vilken svensk tennisspelare vann Wimbledon fem år i rad (1976–1980)?",
    ["Stefan Edberg", "Mats Wilander", "Björn Borg", "Robin Söderling"],
    2,
    "Björn Borg vann fem raka Wimbledontitlar och sex Franska öppna.",
    "Känd för sitt pannband och sitt tvåhandsbackhandsslag."
  ),
  q(
    "m-spo-05",
    "Sport",
    6,
    "Hur långt är Vasaloppet mellan Sälen och Mora?",
    ["60 km", "75 km", "90 km", "100 km"],
    2,
    "Vasaloppet är exakt 90 kilometer långt och har körts sedan 1922.",
    "Nio mil i fäders spår."
  ),
  q(
    "m-spo-06",
    "Sport",
    7,
    "Vilket land har vunnit flest VM-guld i herrfotboll?",
    ["Tyskland", "Italien", "Brasilien", "Argentina"],
    2,
    "Brasilien leder maratontabellen med 5 VM-guld (1958, 1962, 1970, 1994, 2002).",
    "Det första guldet tog de i Sverige 1958 med unge Pelé."
  ),
  q(
    "m-spo-07",
    "Sport",
    8,
    "I vilken sport tävlar man om pokalen Stanley Cup?",
    ["Basket", "Ishockey", "Amerikansk fotboll", "Baseboll"],
    1,
    "Stanley Cup delas varje år ut till vinnaren av NHL-slutspelet i ishockey.",
    "Spelas på is med puck."
  ),
  q(
    "m-spo-08",
    "Sport",
    9,
    "Vilken svensk stavhoppare har satt flera världsrekord över 6,20 meter under 2020-talet?",
    ["Patrik Sjöberg", "Armand Duplantis", "Stefan Holm", "Daniel Ståhl"],
    1,
    "Armand 'Mondo' Duplantis har flyttat världsrekordet i stavhopp gång på gång.",
    "Kallas ofta 'Mondo'."
  ),
  q(
    "m-spo-09",
    "Sport",
    10,
    "Hur många rutor finns det på ett vanligt schackbräde?",
    ["49", "56", "64", "81"],
    2,
    "Ett schackbräde har 8 × 8 = 64 rutor.",
    "Åtta gånger åtta."
  ),
  q(
    "m-spo-10",
    "Sport",
    11,
    "Vilket år tog Sverige VM-brons i herrfotboll i USA efter 4–0 mot Bulgarien?",
    ["1990", "1994", "1998", "2002"],
    1,
    "Sommaren 1994 grävde Sverige guld i USA och slutade på en historisk tredjeplats.",
    "Låten 'När vi gräver guld i USA' är från det året."
  ),
  q(
    "m-spo-11",
    "Sport",
    13,
    "Vad kallas det i golf när man spelar ett hål tre slag under par?",
    ["Eagle", "Birdie", "Albatross", "Bogey"],
    2,
    "Tre slag under par kallas albatross (eller double eagle).",
    "Uppkallat efter en stor havsfågel med enormt vingspann."
  ),
  q(
    "m-spo-12",
    "Sport",
    14,
    "Hur många poäng ger en fulländad serie (perfect game) i bowling?",
    ["200", "250", "300", "350"],
    2,
    "Tolv raka strikes i en serie ger maximala 300 poäng.",
    "En jämn siffra delbar med hundra."
  ),

  // ===================== NATUR & DJUR (12) =====================
  q(
    "m-nat-01",
    "Natur & Djur",
    1,
    "Vilket är världens största djur som någonsin levt?",
    ["Afrikansk elefant", "Blåval", "Kaskelot", "Argentinosaurus"],
    1,
    "Blåvalen kan bli över 30 meter lång och väga upp mot 180–200 ton.",
    "Ett marint däggdjur som lever på krill."
  ),
  q(
    "m-nat-02",
    "Natur & Djur",
    2,
    "Vilket landdjur kan springa snabbast på kort distans?",
    ["Lejon", "Gepard", "Gaffelantilop", "Struts"],
    1,
    "Geparden kan accelerera till över 100 km/h under korta jaktruscher.",
    "Ett fläckigt kattdjur med smidig kropp."
  ),
  q(
    "m-nat-03",
    "Natur & Djur",
    3,
    "Hur många hjärtan har en bläckfisk?",
    ["1", "2", "3", "4"],
    2,
    "Bläckfiskar har tre hjärtan: två som pumpar blod genom gälarna och ett till resten av kroppen.",
    "Två mer än människan."
  ),
  q(
    "m-nat-04",
    "Natur & Djur",
    4,
    "Vilken gas tar gröna växter upp ur luften under fotosyntesen för att bilda socker?",
    ["Syre", "Koldioxid", "Metan", "Kväve"],
    1,
    "Under fotosyntesen omvandlar växter koldioxid och vatten till glukos och syrgas med hjälp av solljus.",
    "Kemisk formel CO₂."
  ),
  q(
    "m-nat-05",
    "Natur & Djur",
    5,
    "Vilken är den enda däggdjursgruppen som kan flyga aktivt?",
    ["Flygekorrar", "Fladdermöss", "Pungdjur", "Primater"],
    1,
    "Fladdermöss (Chiroptera) är de enda däggdjur med verklig aktiv flygförmåga (övriga glidflyger bara).",
    "Nattaktiva djur som ofta använder ekolokalisering."
  ),
  q(
    "m-nat-06",
    "Natur & Djur",
    6,
    "Vilken färg har en isbjörns hud under den vita pälsen?",
    ["Rosa", "Vit", "Svart", "Gråblå"],
    2,
    "Isbjörnens hud är svart för att bättre absorbera solvärme, medan pälsstråna är genomskinliga och ihåliga.",
    "Motsatsen till pälsens synliga färg."
  ),
  q(
    "m-nat-07",
    "Natur & Djur",
    8,
    "Vad kallas läran om insekter?",
    ["Ornitologi", "Entomologi", "Herpetologi", "Iktyologi"],
    1,
    "Entomologi är vetenskapen om insekter (ornitologi är fåglar, iktyologi är fiskar, herpetologi är grod- och kräldjur).",
    "Kommer från grekiskans 'entomon'."
  ),
  q(
    "m-nat-08",
    "Natur & Djur",
    9,
    "Vilket av följande däggdjur lägger ägg?",
    ["Bältdjur", "Näbbdjur", "Myrslok", "Sengångare"],
    1,
    "Näbbdjuret (och myrpiggsvin) är kloakdjur, de enda äggläggande däggdjuren.",
    "Lever i Australien och har en näbb som påminner om en anka."
  ),
  q(
    "m-nat-09",
    "Natur & Djur",
    10,
    "Hur många halskotor har en giraff?",
    ["7", "14", "21", "28"],
    0,
    "Trots sin enorma hals har giraffen exakt 7 halskotor — lika många som människan!",
    "Samma antal som nästan alla andra däggdjur."
  ),
  q(
    "m-nat-10",
    "Natur & Djur",
    11,
    "Vilket trädslag är världens högsta kända levande träd (Hyperion i Kalifornien)?",
    ["Eukalyptus", "Kustsekvoja (Redwood)", "Douglasgran", "Mammutträd"],
    1,
    "Kustsekvojan (Sequoia sempervirens) Hyperion i Kalifornien mäter över 115 meter.",
    "Ett barrträd som växer längs Kaliforniens kust."
  ),
  q(
    "m-nat-11",
    "Natur & Djur",
    13,
    "Vilken fågel kan flyga baklänges?",
    ["Tornseglare", "Kolibri", "Kungsfiskare", "Albatross"],
    1,
    "Kolibrier kan rotera vingarna i en åtta och därmed hovra och flyga baklänges.",
    "Världens minsta fåglar, vanliga i Amerika."
  ),
  q(
    "m-nat-12",
    "Natur & Djur",
    14,
    "Vilket mineral är hårdast på Mohs hårdhetsskala (värde 10)?",
    ["Korund", "Topas", "Kvarts", "Diamant"],
    3,
    "Diamant har värde 10 på Mohs tiogradiga hårdhetsskala.",
    "Består av rent kol i kristallform."
  ),

  // ===================== ALLMÄNBILDNING & KLASSIKER (12) =====================
  q(
    "m-all-01",
    "Allmänbildning & Klassiker",
    1,
    "Vilken valuta används i Japan?",
    ["Won", "Yuan", "Yen", "Baht"],
    2,
    "Japans valuta är japansk yen (JPY, ¥).",
    "Kort ord på tre bokstäver."
  ),
  q(
    "m-all-02",
    "Allmänbildning & Klassiker",
    2,
    "Hur många sidor har en kub?",
    ["4", "6", "8", "12"],
    1,
    "En kub har 6 kvadratiska sidor, 8 hörn och 12 kanter.",
    "Tänk på en vanlig tärning."
  ),
  q(
    "m-all-03",
    "Allmänbildning & Klassiker",
    3,
    "Vilket språk talas av flest människor som modersmål i världen?",
    ["Engelska", "Spanska", "Mandarin (kinesiska)", "Hindi"],
    2,
    "Mandarin har nära en miljard modersmålstalare, flest i världen.",
    "Kinas dominerande språk."
  ),
  q(
    "m-all-04",
    "Allmänbildning & Klassiker",
    4,
    "Vilken grekisk gud var åskans och himlens gud?",
    ["Poseidon", "Hades", "Zeus", "Apollon"],
    2,
    "Zeus var härskare över Olympen och gudarnas konung i grekisk mytologi.",
    "Motsvarar Jupiter i romersk mytologi."
  ),
  q(
    "m-all-05",
    "Allmänbildning & Klassiker",
    5,
    "Vad står förkortningen HTTP för på webben?",
    [
      "HyperText Transfer Protocol",
      "High Tech Transmission Process",
      "Hyperlink Text Transport Program",
      "Host Terminal Transfer Protocol",
    ],
    0,
    "HTTP står för HyperText Transfer Protocol, grundprotokollet för World Wide Web.",
    "Handlar om överföring (Transfer) av hypertext."
  ),
  q(
    "m-all-06",
    "Allmänbildning & Klassiker",
    6,
    "Vilket tal motsvarar de romerska siffrorna XLII?",
    ["32", "42", "62", "52"],
    1,
    "XL betyder 50 minus 10 (= 40) och II betyder 2, alltså 42.",
    "L är 50 och X före L dras ifrån."
  ),
  q(
    "m-all-07",
    "Allmänbildning & Klassiker",
    7,
    "Vilken krydda är världens dyraste räknat per gram?",
    ["Vanilj", "Kardemumma", "Saffran", "Kanel"],
    2,
    "Saffran består av handplockade märken från krokusblomman Crocus sativus.",
    "Ger lussebullar deras gula färg."
  ),
  q(
    "m-all-08",
    "Allmänbildning & Klassiker",
    9,
    "Vilken organisation har sitt högkvarter i Genève och förkortas WHO?",
    [
      "Världshandelsorganisationen",
      "Världshälsoorganisationen",
      "Världshumanitära organisationen",
      "Världsmeteorologiska organisationen",
    ],
    1,
    "WHO (World Health Organization) är FN:s fackorgan för internationella hälsofrågor.",
    "H står för Health."
  ),
  q(
    "m-all-09",
    "Allmänbildning & Klassiker",
    10,
    "Vilken var den första personen som gick på månen år 1969?",
    ["Buzz Aldrin", "Michael Collins", "Neil Armstrong", "Yuri Gagarin"],
    2,
    "Neil Armstrong tog det första steget på månen den 20 juli 1969 (21 juli svensk tid) under Apollo 11.",
    "Känd för orden 'Ett litet steg för en människa...'."
  ),
  q(
    "m-all-10",
    "Allmänbildning & Klassiker",
    11,
    "Hur många kort finns det i en vanlig fransk-engelsk kortlek utan jokrar?",
    ["48", "50", "52", "54"],
    2,
    "Fyra färger med 13 kort i varje ger 4 × 13 = 52 kort.",
    "Lika många som veckorna på ett år."
  ),
  q(
    "m-all-11",
    "Allmänbildning & Klassiker",
    13,
    "Vilken stad kallas ofta 'Den eviga staden'?",
    ["Aten", "Jerusalem", "Rom", "Konstantinopel"],
    2,
    "Rom fick tillnamnet 'Urbs Aeterna' (Den eviga staden) redan under antiken.",
    "Italiens huvudstad."
  ),
  q(
    "m-all-12",
    "Allmänbildning & Klassiker",
    15,
    "Vilken internationell morsekodssignal består av tre korta, tre långa och tre korta signaler (... --- ...)?",
    ["MAYDAY", "SOS", "CQD", "OK"],
    1,
    "SOS antogs som internationell nödsignal i början av 1900-talet tack vare sitt tydliga mönster.",
    "Den mest kända nödsignalen till sjöss."
  ),
];
