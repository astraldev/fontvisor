import { GLYPHS } from "./measure.ts";

type Family = { family: string; category: string };

export async function families(): Promise<Family[]> {
  const response = await fetch("https://fonts.google.com/metadata/fonts");
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("familyMetadataList" in body) || !Array.isArray(body.familyMetadataList)) {
    throw new Error("Google Fonts metadata changed shape");
  }
  const list: unknown[] = body.familyMetadataList;
  const result: Family[] = [];
  for (const entry of list) {
    if (typeof entry !== "object" || entry === null || !("family" in entry) || !("category" in entry)) {
      continue;
    }
    if (typeof entry.family === "string" && typeof entry.category === "string") {
      result.push({ family: entry.family, category: entry.category });
    }
  }
  return result;
}

/** The family's regular weight, cut down to the glyphs `measure` reads. */
export async function download(family: string): Promise<Uint8Array> {
  const query = new URLSearchParams({ family: `${family}:wght@400`, text: GLYPHS });
  // A non-browser User-Agent makes the CSS API answer with TrueType files.
  const css = await fetch(`https://fonts.googleapis.com/css2?${query}`, { headers: { "User-Agent": "font-match" } });
  if (!css.ok) {
    throw new Error(`Google Fonts has no family "${family}"`);
  }
  const url = /url\((https:[^)]+)\)/.exec(await css.text())?.[1];
  if (!url) {
    throw new Error(`Google Fonts returned no file for "${family}"`);
  }
  const file = await fetch(url);
  return new Uint8Array(await file.arrayBuffer());
}
