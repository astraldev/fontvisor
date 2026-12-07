import { root } from './paths'

interface Result {
  code: number
  stdout: string
  stderr: string
}

type RunOptions = {
  /** The database file the CLI reads, never the shipped one. */
  db: string
  /** Variables added to the environment. `CI` is unset unless given here. */
  env?: Record<string, string>
}

export async function run(args: string[], options: RunOptions): Promise<Result> {
  const env = options.env ?? {}
  const clean: Record<string, string | undefined> = {
    ...process.env,
    ...env,
    FONT_MATCH_DB: options.db,
  }
  if (!('CI' in env)) {
    delete clean.CI
  }
  const proc = Bun.spawn(['bun', 'src/cli.ts', ...args], {
    cwd: root,
    env: clean,
    stdout: 'pipe',
    stderr: 'pipe',
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { code, stdout, stderr }
}

export async function json<T>(args: string[], options: RunOptions): Promise<T> {
  const result = await run([...args, '--json'], options)
  if (result.code !== 0) throw new Error(`exit ${result.code}: ${result.stderr}`)
  const parsed: T = JSON.parse(result.stdout)
  return parsed
}
