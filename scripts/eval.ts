import { FontDatabase } from "../src/font-database.ts";
import { rank } from "../src/match.ts";

/*
 * Scores the engine against families that ship their own mono. A mono named "<base> Mono", "<base> Code" or
 * "<base> Coding" belongs to the faces named "<base>" or "<base> Sans", "<base> Serif 4" and so on; each face is
 * matched to the monos of its longest base. Condensed cuts and other-script versions are left out.
 */
const FACE = /^(Sans|Serif|Text|Display|Grotesk|Next|Flex)( \d+)?$/;

const rows = new FontDatabase().all();
const monos = rows.filter((row) => row.kind === "mono");
const bases = Map.groupBy(monos, (mono) => mono.name.replace(/\s*\b(Mono|Code|Coding)\b.*$/, ""));

const places: number[] = [];
for (const face of rows.filter((row) => row.kind !== "mono")) {
  const owners = [...bases.keys()].filter((base) => face.name === base || (face.name.startsWith(`${base} `) && FACE.test(face.name.slice(base.length + 1))));
  const base = owners.toSorted((a, b) => b.length - a.length)[0];
  if (base === undefined) {
    continue;
  }
  const own = (bases.get(base) ?? []).map((mono) => mono.name);
  const order = rank(face, monos).map((match) => match.name);
  const place = Math.min(...own.map((name) => order.indexOf(name) + 1));
  places.push(place);
  console.log(`${String(place).padStart(3)}  ${face.name.padEnd(28)} ${face.category.padEnd(11)} → ${own.join(" / ").padEnd(28)} top: ${order[0]}`);
}

const within = (n: number) => `${places.filter((place) => place <= n).length}/${places.length}`;
const reciprocal = places.reduce((sum, place) => sum + 1 / place, 0) / places.length;
console.log(`\nown mono first: ${within(1)}, top 3: ${within(3)}, top 5: ${within(5)}, MRR ${reciprocal.toFixed(2)}, of ${monos.length} monos`);
