#!/usr/bin/env bun
import { defineCommand, runMain } from 'citty'

// A reader such as `head` closing the pipe early means the output is no longer wanted.
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0)
  throw error
})

await runMain(defineCommand({
  meta: {
    name: 'fontvisor',
    description: 'Find fonts that pair with yours by measuring the shapes of their letters',
  },
  subCommands: {
    suggest: () => import('#commands/suggest').then(module => module.default),
    pair: () => import('#commands/pair').then(module => module.default),
    compare: () => import('#commands/compare').then(module => module.default),
    add: () => import('#commands/add').then(module => module.default),
    sync: () => import('#commands/sync').then(module => module.default),
    list: () => import('#commands/list').then(module => module.default),
  },
}))
