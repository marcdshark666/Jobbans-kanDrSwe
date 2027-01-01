// Bygger dist/ som Vercel serverar statiskt: gränssnittet från public/ plus
// den senast byggda jobbcachen, så sidan visar jobb även om API:t är nere.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const publicDirectory = path.join(root, "public");
const distDirectory = path.join(root, "dist");
const cacheSource = path.join(root, "data", "jobs-cache.json");
const cacheTarget = path.join(distDirectory, "data", "jobs-cache.json");

function readAdsenseConfig() {
  const rawClient = String(process.env.ADSENSE_CLIENT_ID ?? "").trim();
  const rawSlotMain = String(process.env.ADSENSE_SLOT_MAIN ?? "").trim();

  if (!rawClient) {
    return null;
  }

  if (!/^ca-pub-\d{10,20}$/.test(rawClient)) {
    console.warn(
      `ADSENSE_CLIENT_ID ("${rawClient}") har ogiltigt format (förväntar ca-pub-XXXXXXXXXXXXXXXX). Hoppar över AdSense.`
    );
    return null;
  }

  const slotMain = /^\d{6,20}$/.test(rawSlotMain) ? rawSlotMain : "";
  return {
    clientId: rawClient,
    publisherId: rawClient.replace(/^ca-/, ""),
    slotMain,
  };
}

async function applyAdsenseToDist() {
  const config = readAdsenseConfig();

  const headSnippet = config
    ? [
        `<meta name="google-adsense-account" content="${config.clientId}" />`,
        `    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.clientId}" crossorigin="anonymous"></script>`,
      ].join("\n    ")
    : "";

  const mainSlotSnippet =
    config && config.slotMain
      ? [
          `<aside class="ad-banner" aria-label="Annons">`,
          `          <p class="ad-banner-label">Annons</p>`,
          `          <ins class="adsbygoogle" style="display:block" data-ad-client="${config.clientId}" data-ad-slot="${config.slotMain}" data-ad-format="auto" data-full-width-responsive="true"></ins>`,
          `          <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`,
          `        </aside>`,
        ].join("\n")
      : "";

  for (const htmlName of ["index.html", "integritet.html"]) {
    const filePath = path.join(distDirectory, htmlName);
    let html;
    try {
      html = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") continue;
      throw error;
    }

    const updated = html
      .replace("<!-- ADSENSE_HEAD -->", headSnippet)
      .replace("<!-- ADSENSE_SLOT_MAIN -->", mainSlotSnippet);
    await fs.writeFile(filePath, updated, "utf8");
  }

  if (config) {
    const adsTxt = `google.com, ${config.publisherId}, DIRECT, f08c47fec0942fa0\n`;
    await fs.writeFile(path.join(distDirectory, "ads.txt"), adsTxt, "utf8");
    console.log(
      `Google AdSense aktiverat i dist/ (${config.clientId}${config.slotMain ? `, slot ${config.slotMain}` : ", Auto Ads"}) + ads.txt`
    );
  } else {
    console.log("Google AdSense vilande (sätt ADSENSE_CLIENT_ID i Vercel för att aktivera + generera ads.txt).");
  }
}

async function main() {
  await fs.rm(distDirectory, { recursive: true, force: true });
  await fs.mkdir(path.join(distDirectory, "data"), { recursive: true });

  await fs.cp(publicDirectory, distDirectory, { recursive: true });
  await applyAdsenseToDist();

  try {
    await fs.copyFile(cacheSource, cacheTarget);
    const { size } = await fs.stat(cacheTarget);
    console.log(`jobs-cache.json kopierad (${Math.round(size / 1024)} kB)`);
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
    // Utan cache faller sidan tillbaka på API:t. Skriv en tom men giltig fil så
    // att fetch inte kraschar på en 404-HTML-sida.
    await fs.writeFile(
      cacheTarget,
      JSON.stringify({ jobs: [], sourceSummaries: [], stats: {}, lastUpdated: null }),
      "utf8"
    );
    console.warn("data/jobs-cache.json saknas - skrev en tom cache i dist/.");
  }

  const built = await fs.readdir(distDirectory);
  console.log(`dist/ innehåller: ${built.join(", ")}`);
}

await main();
