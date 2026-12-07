import type { FontDatabase, FontRow } from "./font-database.ts";
import { download } from "./google.ts";
import { measure, openFont, type Features, type Kind } from "./measure.ts";

type Target = { name: string; kind: Kind; features: Features };

function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const substitution = (previous[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1);
      row.push(Math.min((previous[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, substitution));
    }
    previous = row;
  }
  return previous[b.length] ?? 0;
}

function fromRow(row: FontRow): Target {
  return { name: row.name, kind: row.kind, features: row };
}

/** A font file, a name in the database, a Google Fonts family (measured and stored), or the nearest name to a typo. */
export async function resolve(input: string, db: FontDatabase): Promise<Target> {
  const file = Bun.file(input);
  if (await file.exists()) {
    const font = openFont(await file.bytes());
    return { name: font.familyName, ...measure(font) };
  }
  const exact = db.find(input);
  if (exact) {
    return fromRow(exact);
  }

  try {
    const measurement = measure(openFont(await download(input)));
    db.save({ name: input, category: "", source: "google", measurement });
    return { name: input, ...measurement };
  } catch {
    const needle = input.toLowerCase();
    const nearest = db
      .all()
      .map((row) => ({ row, distance: editDistance(needle, row.name.toLowerCase()) }))
      .sort((a, b) => a.distance - b.distance);
    const [best] = nearest;
    if (best && best.distance <= Math.max(2, Math.floor(input.length / 5))) {
      console.error(`"${input}" → ${best.row.name}`);
      return fromRow(best.row);
    }
    const closest = nearest.slice(0, 3).map(({ row }) => row.name);
    throw new Error(`No font "${input}". Closest: ${closest.join(", ")}`);
  }
}
