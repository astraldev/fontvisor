import { createConsola, LogLevels, type ConsolaReporter } from 'consola'

// consola lowers its level in test and CI runs, which would silence the results themselves.
const level = LogLevels.info

/** Writes each message as it is, since consola tags lines with their type in CI and tests. */
function plain(stream: NodeJS.WriteStream): ConsolaReporter {
  return {
    log(entry) {
      stream.write(`${entry.args.join(' ')}\n`)
    },
  }
}

/** The answer a command gives, on stdout. */
export const output = createConsola({ level, reporters: [plain(process.stdout)] })

/** Remarks about the input, such as a guessed name, on stderr so piped output stays clean. */
export const notice = createConsola({ level, reporters: [plain(process.stderr)] })
