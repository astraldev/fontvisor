import { Database, type Statement } from "bun:sqlite";
import { FEATURES, type Features, type Kind, type Measurement } from "./measure.ts";

export type FontRow = { name: string; category: string; source: string; kind: Kind } & Features;

type FontEntry = {
  name: string;
  /** Google Fonts category, or "" for a local file. */
  category: string;
  /** "google", or the path of a local file. */
  source: string;
  measurement: Measurement;
};

const DEFAULT_PATH = new URL("../data/fonts.db", import.meta.url).pathname;

export class FontDatabase {
  private readonly db: Database;
  private readonly insert: Statement;

  constructor(path = DEFAULT_PATH) {
    this.db = new Database(path, { create: true, strict: true });
    this.db.run(`create table if not exists font (
      name text primary key,
      category text not null,
      source text not null,
      kind text not null,
      ${FEATURES.map((feature) => `${feature} real not null`).join(",\n      ")}
    )`);
    this.insert = this.db.query(`insert or replace into font (name, category, source, kind, ${FEATURES.join(", ")})
      values ($name, $category, $source, $kind, ${FEATURES.map((feature) => `$${feature}`).join(", ")})`);
  }

  save({ name, category, source, measurement }: FontEntry): void {
    this.insert.run({ name, category, source, kind: measurement.kind, ...measurement.features });
  }

  all(): FontRow[] {
    return this.db.query<FontRow, []>("select * from font").all();
  }

  find(name: string): FontRow | null {
    return this.db.query<FontRow, [string]>("select * from font where name = ? collate nocase").get(name);
  }
}
