import * as v from 'valibot'
import type { FontProvider, ProviderFamily } from '~/types'
import { LICENSE } from '#fonts/license'
import { GLYPHS } from '#measure/features'

const METADATA_URL = 'https://fonts.google.com/metadata/fonts'
const CSS_URL = 'https://fonts.googleapis.com/css2'
const TEXT_CATEGORIES = ['Sans Serif', 'Serif', 'Monospace']
const REPOSITORY_TREE = 'https://api.github.com/repos/google/fonts/git/trees'
/** google/fonts files each family in the folder of its license. */
const LICENSE_FOLDERS: Record<string, string> = {
  ofl: LICENSE.ofl,
  apache: LICENSE.apache,
  ufl: LICENSE.ufl,
}

/** The fields this reads from Google's font metadata. */
const Metadata = v.object({
  familyMetadataList: v.array(v.object({
    family: v.string(),
    category: v.string(),
    designers: v.array(v.string()),
    /** Empty for a Latin family, a script code such as `Arab` for any other. */
    primaryScript: v.optional(v.string(), ''),
  })),
})

const Tree = v.object({ tree: v.array(v.object({ path: v.string(), sha: v.string() })) })

async function listTree(id: string) {
  const tree = v.safeParse(Tree, await (await fetch(`${REPOSITORY_TREE}/${id}`)).json())
  if (!tree.success) {
    throw new Error(`The google/fonts tree changed shape: ${v.summarize(tree.issues)}`)
  }
  return tree.output.tree
}

async function licensesByFolder(): Promise<Map<string, string>> {
  const licenses = new Map<string, string>()
  for (const folder of await listTree('main')) {
    const license = LICENSE_FOLDERS[folder.path]
    if (!license) continue
    for (const family of await listTree(folder.sha)) {
      licenses.set(family.path, license)
    }
  }
  return licenses
}

function folderOf(family: string): string {
  return family.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export class GoogleFonts implements FontProvider {
  readonly id = 'google'

  async families(): Promise<ProviderFamily[]> {
    const metadata = v.safeParse(Metadata, await (await fetch(METADATA_URL)).json())
    if (!metadata.success) {
      throw new Error(`Google Fonts metadata changed shape: ${v.summarize(metadata.issues)}`)
    }

    const licenses = await licensesByFolder()
    return metadata.output.familyMetadataList
      .filter(family => TEXT_CATEGORIES.includes(family.category))
      .map(family => ({
        name: family.family,
        category: family.category,
        designers: family.designers,
        latin: !family.primaryScript,
        license: licenses.get(folderOf(family.family)) ?? null,
      }))
  }

  /** Cut down to the glyphs `measure` reads, so even a CJK family downloads in kilobytes. */
  async download(name: string): Promise<Uint8Array> {
    const query = new URLSearchParams({ family: `${name}:wght@400`, text: GLYPHS })
    // A non-browser User-Agent makes the CSS API answer with TrueType files.
    const css = await fetch(`${CSS_URL}?${query}`, { headers: { 'User-Agent': 'fontvisor' } })
    if (!css.ok) throw new Error(`Google Fonts has no family "${name}"`)

    const url = /url\((https:[^)]+)\)/.exec(await css.text())?.[1]
    if (!url) throw new Error(`Google Fonts returned no file for "${name}"`)

    const file = await fetch(url)
    return new Uint8Array(await file.arrayBuffer())
  }

  stylesheet(name: string): string {
    const query = new URLSearchParams({ family: `${name}:wght@400`, display: 'swap' })
    return `${CSS_URL}?${query}`
  }

  specimen(name: string): string {
    return `https://fonts.google.com/specimen/${name.replaceAll(' ', '+')}`
  }
}
