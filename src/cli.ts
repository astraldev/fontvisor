#!/usr/bin/env bun
import { styleText } from "node:util";
import { defineCommand, runMain } from "citty";
import { FontDatabase } from "./font-database.ts";
import { download, families } from "./google.ts";
import { LABEL, distance, gaps, rank, type Gap } from "./match.ts";
import { measure, openFont, type Kind } from "./measure.ts";
import { resolve } from "./resolve.ts";

const KINDS: Kind[] = ["sans", "serif", "mono"];
const SYNC_CATEGORIES = ["Sans Serif", "Serif", "Monospace"];
const SYNC_CONCURRENCY = 8;
const MAX_TOP = 50;

const agents = {
  type: "boolean",
  default: Boolean(process.env.CI),
  description: "Print one line of JSON for scripts and agents (on when CI is set)",
} as const;

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}

function mostDifferent(featureGaps: Gap[]): string {
  const sorted = featureGaps.toSorted((a, b) => Math.abs(b.gap) - Math.abs(a.gap));
  return sorted.slice(0, 2).map(({ feature }) => LABEL[feature]).join(", ");
}

const suggest = defineCommand({
  meta: { name: "suggest", description: "Suggest fonts of every other kind (sans, serif, mono) that match a font" },
  args: {
    font: { type: "positional", required: true, description: "A font name (typos allowed) or a font file" },
    top: { type: "string", default: "3", description: `How many fonts of each kind, at most ${MAX_TOP}` },
    agents,
  },
  async run({ args }) {
    const top = Number(args.top);
    if (!Number.isInteger(top) || top < 1 || top > MAX_TOP) {
      throw new Error(`--top must be a whole number from 1 to ${MAX_TOP}`);
    }
    const db = new FontDatabase();
    const target = await resolve(args.font, db);
    const rows = db.all().filter((row) => row.name !== target.name);
    const groups = KINDS.filter((kind) => kind !== target.kind).map((kind) => {
      return { kind, matches: rank(target.features, rows.filter((row) => row.kind === kind)).slice(0, top) };
    });

    if (args.agents) {
      const suggestions = Object.fromEntries(
        groups.map(({ kind, matches }) => [kind, matches.map((match) => ({ name: match.name, distance: round(match.distance, 2) }))]),
      );
      console.log(JSON.stringify({ font: target.name, kind: target.kind, suggestions }));
      return;
    }
    console.log(`\n${styleText("bold", target.name)} ${styleText("dim", `· ${target.kind}`)}`);
    const width = Math.max(...groups.flatMap(({ matches }) => matches.map((match) => match.name.length)));
    for (const { kind, matches } of groups) {
      console.log(`\n  ${styleText(["bold", "cyan"], kind)}`);
      for (const [i, match] of matches.entries()) {
        const score = styleText("dim", match.distance.toFixed(2).padStart(5));
        const note = styleText("dim", `differs in ${mostDifferent(match.gaps)}`);
        console.log(`  ${i + 1}  ${match.name.padEnd(width)}  ${score}  ${note}`);
      }
    }
    console.log(styleText("dim", "\n  Lower is closer. `font-match compare <a> <b>` shows why.\n"));
  },
});

const compare = defineCommand({
  meta: { name: "compare", description: "Show how two fonts differ, feature by feature" },
  args: {
    first: { type: "positional", required: true, description: "A font name or file" },
    second: { type: "positional", required: true, description: "A font name or file" },
    agents,
  },
  async run({ args }) {
    const db = new FontDatabase();
    const a = await resolve(args.first, db);
    const b = await resolve(args.second, db);
    const featureGaps = gaps(a.features, b.features).toSorted((x, y) => Math.abs(y.gap) - Math.abs(x.gap));
    const total = distance(featureGaps);

    if (args.agents) {
      const notable = featureGaps.filter(({ gap }) => Math.abs(gap) >= 0.5);
      const byFeature = Object.fromEntries(notable.map(({ feature, gap }) => [feature, round(gap, 1)]));
      console.log(JSON.stringify({ a: a.name, b: b.name, distance: round(total, 2), gaps: byFeature }));
      return;
    }
    console.log(`\n${styleText("bold", a.name)} vs ${styleText("bold", b.name)}  ${styleText("dim", `distance ${total.toFixed(2)}`)}\n`);
    for (const { feature, gap } of featureGaps) {
      const values = [a.features[feature], b.features[feature]].map((value) => value.toFixed(3).padStart(7));
      const shown = `${gap >= 0 ? "+" : ""}${gap.toFixed(1)}`.padStart(5);
      console.log(`  ${LABEL[feature].padEnd(14)} ${values.join(" ")}  ${Math.abs(gap) >= 1 ? styleText("yellow", shown) : styleText("dim", shown)}`);
    }
    console.log();
  },
});

const add = defineCommand({
  meta: { name: "add", description: "Measure local font files into the database, so suggest can offer them" },
  args: { file: { type: "positional", required: true, description: "One or more .ttf, .otf, .woff or .woff2 files" } },
  async run({ args }) {
    const db = new FontDatabase();
    for (const path of args._) {
      const font = openFont(await Bun.file(path).bytes());
      const measurement = measure(font);
      db.save({ name: font.familyName, category: "", source: path, measurement });
      console.log(`added ${styleText("bold", font.familyName)} ${styleText("dim", `· ${measurement.kind}`)}`);
    }
  },
});

const sync = defineCommand({
  meta: { name: "sync", description: "Measure every Google Fonts sans, serif and monospaced family into the database" },
  async run() {
    const db = new FontDatabase();
    const queue = (await families()).filter(
      ({ family, category }) => SYNC_CATEGORIES.includes(category) || /\b(Mono|Code|Coding)\b/.test(family),
    );
    const total = queue.length;
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        try {
          const measurement = measure(openFont(await download(next.family)));
          db.save({ name: next.family, category: next.category, source: "google", measurement });
        } catch (error) {
          console.error(styleText("dim", `skipped ${next.family}: ${error instanceof Error ? error.message : error}`));
        }
      }
    };
    await Promise.all(Array.from({ length: SYNC_CONCURRENCY }, worker));
    console.log(`measured ${total} families into the database`);
  },
});

await runMain(
  defineCommand({
    meta: { name: "font-match", description: "Pair fonts by measuring their letterforms" },
    subCommands: { suggest, compare, add, sync },
  }),
);
