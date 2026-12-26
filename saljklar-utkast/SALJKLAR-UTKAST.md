# Jobbradar (kanDrSwe) – säljklar-utkast

> **UTKAST. Inget av detta är publicerat eller aktiverat.** Mappen `saljklar-utkast/` byggs inte in i `dist/` och serveras inte av Vercel eller GitHub Pages. Juridiska texter (integritetspolicy, villkor) måste granskas av jurist innan de publiceras. Prissättning kräver Marcs beslut.

## 1. Värdeproposition

**Rubrik:** Hitta din nästa läkartjänst på ett ställe.

**Underrubrik:** Jobbradar samlar lediga tjänster för underläkare, BT-läkare, legitimerade läkare och specialister från flera arbetsgivare och källor, så att du slipper söka på tio sidor.

**Tre skäl att använda sidan:**
- **Samlat:** många källor i en lista, med dubbletter markerade.
- **Överblick:** filtrera på kategori, ort, källa och sista ansökningsdag.
- **Din ordning:** spara favoriter och följ dina ansökningar från "Sökt" till "Intervju" eller "Avböjt".

## 2. Landningstext (startsida)

**Huvudrubrik:** Lediga läkartjänster i Sverige, samlade.

**Ingress:** Sök bland underläkartjänster, BT-platser, legitimerade tjänster och specialisttjänster. Jobbradar uppdateras automatiskt och visar var en annons kommer ifrån.

**Knapp:** Visa lediga jobb

**Förtroendeblock:**
- Källan och publiceringsdatumet visas för varje annons.
- Vi kopierar inte annonstexten. Du klickar vidare till arbetsgivaren för att ansöka.
- Sidan är gratis att använda i nuläget.

**Fotnot:** Jobbradar är en oberoende sammanställning och har ingen koppling till arbetsgivarna i listan.

## 3. Onboarding (tre steg, kort)

1. **Välj vad du söker:** kryssa i kategorier, t.ex. BT-läkare eller specialist.
2. **Välj område:** ort eller "Hela Sverige".
3. **Klart:** listan visas direkt. Du kan spara favoriter och följa dina ansökningar utan konto.

Ingen registrering krävs för att använda sidan. Om en e-postnotis senare läggs till ska den vara valfri och ha samtycke och avregistrering.

## 4. Felhantering (text till användaren)

| Situation | Text till användaren |
|---|---|
| Ingen data kan hämtas | "Vi kan inte visa nya jobb just nu. Visar senast sparade lista." |
| Inga träffar på filtret | "Inga jobb matchar dina val. Prova att ta bort ett filter." |
| Källa saknas | "En källa svarar inte just nu. Övriga källor visas." |
| Nätverksfel | "Anslutningen bröt. Försök igen." |

## 5. Prissättningsförslag (endast text, inget aktiveras)

Ingen betalning, ingen Stripe-koppling och inget prisvisning på sidan. Förslag för Marcs beslut:

- **Gratis:** lista, filter, favoriter och ansökningsstatus. Detta är kärnan och bör vara gratis för att bygga användning.
- **Plus (förslag, ca 49 kr/mån):** e-postnotis när en ny annons matchar dina filter, och export av din ansökningslista.
- **Arbetsgivarannons (förslag):** betald placering av en annons. Kräver avtal och faktura.

Att sälja Plus kräver Stripe, villkor, återbetalningspolicy och moms på digitala tjänster. Se tidigare avstämning.

## 6. Demo och exempeldata

- Använd fiktiva arbetsgivare och fiktiva titlar, t.ex. "Exempel Vårdcentral AB – BT-tjänst".
- Ingen riktig annons, ingen riktig kontaktperson och inga personuppgifter i demodata.
- Demo visas med etiketten "Exempeldata".

## 7. Analytics-krokar utan extern kostnad

Förslag, inget implementerat:
- Egna händelser i sidan som räknar antal sökningar, filterval och klick till annons, sparade i en lokal räknare (ingen tredje part).
- Ingen cookie utan samtycke. Om en tredjepartstjänst används senare krävs samtyckesbanner.
- Ingen patientdata, inga personnummer och inga kontaktuppgifter loggas.

## 8. Integritetspolicy (UTKAST, kräver jurist)

- **Personuppgiftsansvarig:** [namn och kontakt, fylls i av Marc]
- **Vilka uppgifter behandlas:** i nuläget inga personuppgifter krävs för att använda sidan. Om e-postnotiser införs: e-postadress.
- **Ändamål och rättslig grund:** e-postnotiser på samtycke. Eventuell tekniska loggar på berättigat intresse, enligt jurist.
- **Lagringstid:** [fylls i]
- **Dina rättigheter:** insyn, rättelse, radering, invändning och klagomål till Integritetsskyddsmyndigheten (IMY).
- **Cookies:** [beskrivs när analys eller annan cookie införs]
- **Kontakt:** [fylls i]

## 9. Villkor (UTKAST, kräver jurist)

- Tjänsten är en informationssida. Annonser tillhör respektive arbetsgivare.
- Vi garanterar inte att annonser är aktuella. Kontrollera alltid hos arbetsgivaren.
- Ansökan sker hos arbetsgivaren, inte på Jobbradar.
- Ansvarsbegränsning och tvistelösning: [jurist fyller i].
- Vi kan ändra tjänsten och dessa villkor. Ändringar gäller från publicering.

## 10. Vad som kräver Marcs ja

- Publicering av integritetspolicy och villkor (efter jurist).
- Prissättning och om Plus eller arbetsgivarannonser ska finnas.
- Aktivering av betalning, Stripe, moms eller faktura (kostar pengar eller binder dig).
- E-postnotiser och val av analysverktyg med extern tjänst.
- Installation av Playwright eller andra verktyg som ändrar projektets beroenden.
- Det som rör LinkedIn-källan och andra källors villkor (se tidigare svar).
