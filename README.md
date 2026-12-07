# fontvisor

fontvisor tells you which fonts pair with a font you already use, how well two fonts pair, and
the license each font comes under. It decides by measuring the shapes of the letters, such as
the x-height, the stroke weight and the shape of the `o`, never by font names or categories.

## Install

Install the dependencies with Bun, then link the package so the `fontvisor` command works from
any folder:

```bash
bun install
```

```bash
bun link
```

`bun link` puts `fontvisor` in Bun's global bin folder, `~/.bun/bin`. When the shell reports
`fontvisor: command not found`, add that folder to your `PATH`. To skip linking, run
`bun src/cli.ts` from the repository folder in place of `fontvisor` in any example.

## Find fonts that pair with yours

Pass the font you use to `suggest`:

```bash
fontvisor suggest Montserrat
```

```text
  Pairs for Montserrat sans

  mono
  ━━━━━━────  60%  Atkinson Hyperlegible Mono  OFL · more overshoot · heavier
  ━━━━━━────  59%  Red Hat Mono                OFL · shorter x-height · more overshoot
  ━━━━━━────  58%  Inconsolata                 OFL · more overshoot · narrower o

  serif
  ━━━━━━────  60%  Hepta Slab                  OFL · shorter x-height · more overshoot
  ━━━━━─────  52%  Roboto Serif                OFL · more contrast · heavier
  ━━━━━─────  52%  Epunda Slab                 OFL · narrower o · heavier
```

A sans font gets the three closest mono and serif fonts, a mono gets sans and serif fonts, and a
serif gets mono and sans fonts. Each line gives the match, the license, and the two biggest
ways the suggested font looks different from yours. Add `--top 10` to see up to 50 fonts of
each kind.

The match is 100% when two fonts measure the same. A font and the mono its own designers drew
for it usually score over 80%. Two fonts picked at random score about 30%.

## Find fonts of one kind that pair with yours

`suggest` lists fonts of the kinds your font is not, so mono and serif fonts for a sans. To get
fonts of one kind, such as a second sans for a sans you already use, pass the font to `pair`:

```bash
fontvisor pair Inter --top 3
```

```text
  Pairs for Inter sans

  sans
  ━━━━━━━━━─  94%  Inter Tight  OFL · lighter · more even strokes
  ━━━━━━━━──  81%  Onest        OFL · squarer o · wider o
  ━━━━━━━━──  80%  Golos Text   OFL · more overshoot · wider o
```

`pair` lists fonts of the font's own kind. Add `--kind serif` to list serif fonts instead. It
lists five fonts by default, and `--top` sets how many, from 1 to 50. The list is ranked by
match, so the first fonts look most like yours instead of contrasting with it.

## Check how well two fonts pair

Pass both fonts to `compare`:

```bash
fontvisor compare Montserrat "JetBrains Mono"
```

To make the command read as a sentence, name the second font with `--to` instead. The two forms
give the same result:

```bash
fontvisor compare Montserrat --to "JetBrains Mono"
```

```text
  Montserrat × JetBrains Mono OFL / OFL
  ━━━━──────  36%  loose pair

  Shared              x-height · contrast · stress · e opening · a shape · g shape
  JetBrains Mono has  squarer o · narrower o · shorter ascenders

  Better mono fonts for Montserrat
  ━━━━━━────  60%  Atkinson Hyperlegible Mono  OFL
  ━━━━━━────  59%  Red Hat Mono                OFL
  ━━━━━━────  58%  Inconsolata                 OFL
```

The `Shared` line names what the two fonts measure alike, and the next line names how the
second font differs. When fonts of the second font's kind pair better with the first font, up
to three of them are listed under `Better <kind> fonts for <first font>`. `--alternatives` sets
that number. A pair scores very close from 75%, a good pair from 55% and a loose
pair from 35%.

## Use a font from your computer

Pass a font file or a folder of font files wherever a font name goes:

```bash
fontvisor suggest ~/Downloads/Lato
```

A folder is read as its regular face: the upright face whose weight is nearest 400, so a
family's Bold and Italic files do not change the result. The files can be `.ttf`, `.otf`,
`.woff`, `.woff2` or `.ttc`.

To have `suggest`, `pair` and `compare` offer your own fonts as well, store them with `add`:

```bash
fontvisor add ~/Downloads/Lato
```

## Name fonts the way you remember them

A font name works in any letter case, misspelt, or shortened to part of the name. The tool
shows the results for the font it thinks you meant and asks about it first, so
`suggest "plex mono"` prints `Did you mean IBM Plex Mono?` and the results for IBM Plex Mono. A
Google Fonts or Fontshare family that is not stored yet is downloaded and measured the first
time you name it, which needs a network connection.

## Read the results from a script or an agent

Add `--json` to get one line of JSON instead of the styled output. Setting the `CI`
environment variable turns it on without the flag.

```bash
fontvisor compare Montserrat "JetBrains Mono" --json
```

```json
{"fonts":[{"name":"Montserrat","license":"OFL"},{"name":"JetBrains Mono","license":"OFL"}],"match":36,"unlike":["squarer o","narrower o","shorter ascenders"],"better":[{"name":"Atkinson Hyperlegible Mono","match":60,"license":"OFL"},{"name":"Red Hat Mono","match":59,"license":"OFL"},{"name":"Inconsolata","match":58,"license":"OFL"}]}
```

`suggest` returns `{ "font", "kind", "suggestions" }`, where `suggestions` holds a list of
`{ "name", "match", "license", "differences" }` for each other kind. `match` is a whole
percentage. `license` is `OFL`, `Apache 2.0`, `Ubuntu Font License`, `ITF Free Font License`,
or `null` when the font file names none of those.

`list` returns a list of `{ "name", "kind", "license", "source" }`, where `source` is `google`,
`fontshare`, or the file path for a font stored with `add`.

## How to use in a browser

The measuring and matching code also runs in a web page. Build it once:

```bash
bun run build
```

This writes the browser module to `dist/browser.js` and the stored measurements to
`dist/fonts.json` (151 KB, 35 KB gzipped). Load the measurements when the page needs them,
then suggest pairs for a font file the visitor picks:

```ts
import { loadCatalogue, suggestPairs } from 'fontvisor'

const input = document.querySelector('input[type=file]')
input?.addEventListener('change', async () => {
  const file = input.files?.[0]
  if (!file) return
  const pairs = suggestPairs(new Uint8Array(await file.arrayBuffer()), await loadCatalogue())
  console.log(pairs.suggestions.mono)
})
```

`loadCatalogue()` reads the `fonts.json` next to the module, which bundlers such as Vite copy
as a separate file, so the measurements never end up inside your script. Pass a URL to load
them from somewhere else. `suggestPairs` returns the same shape as `suggest --json`.

The page reads fonts with opentype.js, which adds about 70 KB gzipped to your bundle and opens
`.ttf`, `.otf` and `.woff` files. It reads a variable font at its default instance, which for
most families is the regular weight. To read other formats, pass a loader of your own as
`suggestPairs(bytes, catalogue, { loader })`: an object whose `load(bytes)` returns the
`LoadedFont` shape this package exports.

## See every stored font

List the stored fonts, narrowed by kind or license if you want:

```bash
fontvisor list --kind mono --license OFL
```

Name a font to list it with the fonts that pair with it. The named font comes first, then the 5
best of its own kind, as `pair` ranks them, then the 5 best of each other kind, as `suggest` ranks
them. A misspelt or partial name works as it does in `suggest`. With `--kind`, only that kind is
ranked:

```bash
fontvisor list inter --kind serif
```

To browse them, write a page that shows each font in its own face:

```bash
fontvisor list --kind serif --html serifs.html
```

Open the page in a browser. Each card loads its font from Google Fonts or Fontshare as it
scrolls into view, so the page needs a network connection.

## Refresh the stored fonts

`data/fonts.db` holds the measurements of every text family on Google Fonts and Fontshare. To
pick up families added since, measure them all again:

```bash
fontvisor sync
```

This takes a minute or two. To keep a separate database, for tests for example, point the
`FONTVISOR_DB` environment variable at another file.

## Check a change to fontvisor

Run the type check, the linter and the tests:

```bash
bun check
```

```bash
bun run lint
```

```bash
bun run test
```

After a change to how fonts are measured or matched, also run the accuracy check:

```bash
bun scripts/eval.ts
```

It lists every font whose family also ships a mono, with the rank of that mono among all
monos. The last line totals them, for example `own mono first: 31/63, top 3: 53/63`. A change
that lowers those numbers made matching worse.

## Contributing

> This project is maintained by Claude. Avoid writing to it yourself,
> as claude may not be happy with your human slop
