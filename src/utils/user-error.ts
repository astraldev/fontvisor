/** A mistake in the input, printed as one line without a stack trace. */
export class UserError extends Error {
  [Bun.inspect.custom](): string {
    return `error: ${this.message}`
  }
}
