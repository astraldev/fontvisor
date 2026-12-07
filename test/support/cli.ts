import { root } from '#support/paths'

interface Licensed {
  name: string
  license: string
}

interface Ranked extends Licensed {
  match: number
}

export interface Suggestions {
  font: string
  kind: string
  suggestions: Record<string, Ranked[]>
}

export interface Comparison {
  fonts: [Licensed, Licensed]
  match: number
  unlike: string[]
  better: Ranked[]
}

interface Result {
  code: number
  stdout: string
  stderr: string
}

export async function run(
  args: string[],
  db: string,
  env: Record<string, string> = {},
): Promise<Result> {
  const clean: Record<string, string | undefined> = {
    ...process.env,
    ...env,
    FONT_MATCH_DB: db,
  }
  if (!('CI' in env)) delete clean.CI
  const proc = Bun.spawn(['bun', 'src/cli.ts', ...args], {
    cwd: root,
    env: clean,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [stdout, stderr, code] = await Promise.all([
    proc.stdout.text(),
    proc.stderr.text(),
    proc.exited,
  ])
  return { code, stdout, stderr }
}

export async function json<T>(args: string[], db: string): Promise<T> {
  const result = await run([...args, '--json'], db)
  if (result.code !== 0) throw new Error(`exit ${result.code}: ${result.stderr}`)
  const parsed: T = JSON.parse(result.stdout)
  return parsed
}
