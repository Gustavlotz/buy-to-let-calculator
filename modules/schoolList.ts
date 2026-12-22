import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { defineNuxtModule } from 'nuxt/kit'

const DAY = 24 * 60 * 60 * 1000
const script = fileURLToPath(new URL('../scripts/update-schools.ts', import.meta.url))

/**
 * Keeps the official school list current while the app runs in development. The script decides
 * whether a check is due. It has its own process, because reading the list takes a few seconds.
 */
export default defineNuxtModule({
  meta: { name: 'school-list' },
  setup(_options, nuxt) {
    if (!nuxt.options.dev || nuxt.options._prepare) return
    const update = () => {
      spawn(process.execPath, [script], { stdio: 'inherit' }).on('error', (error) => {
        console.warn(`Schools: the update did not start. ${error.message}`)
      })
    }
    nuxt.hook('ready', update)
    const timer = setInterval(update, DAY)
    timer.unref()
    nuxt.hook('close', () => {
      clearInterval(timer)
    })
  },
})
