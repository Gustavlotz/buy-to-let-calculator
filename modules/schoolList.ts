import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineNuxtModule } from 'nuxt/kit'

const DAY = 24 * 60 * 60 * 1000
const script = fileURLToPath(new URL('../scripts/update-schools.ts', import.meta.url))
const file = fileURLToPath(new URL('../.data/schools.json', import.meta.url))

/** The script has its own process, because reading the list takes a few seconds. */
function update(): Promise<void> {
  return new Promise((resolve) => {
    spawn(process.execPath, [script], { stdio: 'inherit' })
      .on('error', (error) => {
        console.warn(`Schools: the update did not start. ${error.message}`)
        resolve()
      })
      .on('close', () => {
        resolve()
      })
  })
}

/**
 * Keeps the official school list current: daily while the app runs in development, and before each
 * build, which saves the list in the static site. The script decides whether a check is due.
 */
export default defineNuxtModule({
  meta: { name: 'school-list' },
  setup(_options, nuxt) {
    if (nuxt.options._prepare) return
    if (!nuxt.options.dev) {
      nuxt.hook('build:before', update)
      nuxt.hook('prerender:routes', ({ routes }) => {
        if (existsSync(file)) routes.add('/school-list.json')
        else
          console.warn('Schools: this build has no school list, so the site cannot show schools.')
      })
      return
    }
    nuxt.hook('ready', () => {
      void update()
    })
    const timer = setInterval(() => {
      void update()
    }, DAY)
    timer.unref()
    nuxt.hook('close', () => {
      clearInterval(timer)
    })
  },
})
