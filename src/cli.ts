#!/usr/bin/env bun
import { defineCommand, runMain } from 'citty'

await runMain(defineCommand({
  meta: { name: 'font-match', description: 'Pair fonts by measuring their letterforms' },
  subCommands: {
    suggest: () => import('./commands/suggest').then(module => module.default),
    compare: () => import('./commands/compare').then(module => module.default),
    add: () => import('./commands/add').then(module => module.default),
    sync: () => import('./commands/sync').then(module => module.default),
  },
}))
