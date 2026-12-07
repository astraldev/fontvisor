# font-match

A font adviser CLI: it measures letterforms and pairs, compares and licenses fonts. Bun only:
runtime, package manager, type checking (`bun check`) and SQLite (`bun:sqlite`).

## Quick reference

| What | Where |
| --- | --- |
| Entry and subcommands | `src/cli.ts` |
| One file per command, the `--json` flag | `src/commands/` |
| Feature table: tolerance and wording per feature | `src/fonts/features.ts` |
| Measuring and comparing fonts | `src/fonts/` |
| Font parsers behind one `LoadedFont` shape | `src/fonts/loaders/` |
| Finding the font a person means | `src/fonts/resolve.ts` |
| Font sources, one `FontProvider` class each | `src/providers/` |
| Measured fonts | `src/store/font-database.ts`, `data/fonts.db` |
| Browser entry, built by `tsdown.config.ts` (no Bun APIs below it) | `src/browser.ts` |
| Shared types | `src/types.ts` |
| Aliases | `#` + each `src/` folder, `#support` for tests, `~/` for `src/` |

Checks are in the README, under "Check a change to font-match".
