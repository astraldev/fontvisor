# font-match

Pair fonts by measuring their letterforms. Give it any font and it suggests the closest sans, serif and mono
fonts of the other kinds.

> This project is maintained by Claude. Avoid writing to it yourself,
> as claude may not be happy with your human slop

```bash
bun install
bun src/cli.ts suggest Montserrat
```

## Commands

| Command | What it does |
| --- | --- |
| `suggest <font>` | The 3 closest fonts of each other kind: a sans gets serifs and monos, a mono gets sans and serifs. `--top 5` |
| `compare <a> <b>` | Every feature of two fonts side by side, and how far apart they are. |
| `add <file…>` | Measures local `.ttf`, `.otf`, `.woff` or `.woff2` files into the database, so `suggest` can offer them. |
| `sync` | Re-measures every Google Fonts sans, serif and mono family (about a minute). |

A font is a file, a name in the database, or any Google Fonts family. Typos resolve to the nearest name.
`--agents` (on by default when `CI` is set) prints one line of JSON instead of the styled table.

## How it works

Matching uses only what is measured from the glyphs, never names or categories.

1. **Measure.** The glyphs `o n x H a g c e d p` are flattened to polygons, and lines and rays are cast through
   them. Ink follows the nonzero winding rule, so overlapping contours in variable fonts read as one stroke.
   Lengths are relative to the cap height or x-height, so fonts of any size compare. A font is mono when its
   glyphs share one advance width, and serif when the feet of `n` are wider than its stem.
2. **Store.** `data/fonts.db` holds one row per font and one column per feature.
3. **Match.** Each feature gap is divided by that feature's tolerance in `src/match.ts`, and the gaps are summed.

## Accuracy

`bun scripts/eval.ts` takes every family that ships its own mono (`Fira Sans` and `Fira Mono`, `Source Sans 3` and
`Source Code Pro`) and prints where that mono ranks among all monos. Today: first for 28 of 39 faces, top 3 for 33.
