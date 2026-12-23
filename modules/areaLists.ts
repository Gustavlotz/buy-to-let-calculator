import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineNuxtModule } from 'nuxt/kit'

const DAY = 24 * 60 * 60 * 1000
const toPath = (path: string) => fileURLToPath(new URL(path, import.meta.url))
interface List {
  name: string
  /** Absent when another list's script saves this one too. */
  script?: string
  file: string
  route: string
}
const LISTS: List[] = [
  {
    name: 'school',
    script: toPath('../scripts/update-schools.ts'),
    file: toPath('../.data/schools.json'),
    route: '/school-list.json',
  },
  {
    name: 'transport',
    script: toPath('../scripts/update-transport.ts'),
    file: toPath('../.data/transport.json'),
    route: '/transport-list.json',
  },
  {
    name: 'jobs',
    script: toPath('../scripts/update-jobs.ts'),
    file: toPath('../.data/jobs.json'),
    route: '/jobs-list.json',
  },
  {
    name: 'crime',
    script: toPath('../scripts/update-crime.ts'),
    file: toPath('../.data/crime.json'),
    route: '/crime-list.json',
  },
  {
    name: 'police area',
    file: toPath('../.data/police-areas.json'),
    route: '/police-areas.json',
  },
  {
    name: 'water alert',
    script: toPath('../scripts/update-water.ts'),
    file: toPath('../.data/water.json'),
    route: '/water-list.json',
  },
  {
    name: 'municipal',
    script: toPath('../scripts/update-municipal.ts'),
    file: toPath('../.data/municipal.json'),
    route: '/municipal-list.json',
  },
  {
    name: 'building site',
    script: toPath('../scripts/update-building-sites.ts'),
    file: toPath('../.data/building-sites.json'),
    route: '/building-site-list.json',
  },
]

/** Each script has its own process, because reading a list takes a few seconds. */
function run(script: string): Promise<void> {
  return new Promise((resolve) => {
    spawn(process.execPath, [script], { stdio: 'inherit' })
      .on('error', (error) => {
        console.warn(`${script} did not start. ${error.message}`)
        resolve()
      })
      .on('close', () => {
        resolve()
      })
  })
}

async function update(): Promise<void> {
  await Promise.all(LISTS.flatMap(({ script }) => (script ? [run(script)] : [])))
}

/**
 * Keeps the lists above current: daily while the app runs in development, and
 * before each build, which saves them in the static site. The scripts decide what is due.
 */
export default defineNuxtModule({
  meta: { name: 'area-lists' },
  setup(_options, nuxt) {
    if (nuxt.options._prepare) return
    if (!nuxt.options.dev) {
      nuxt.hook('build:before', update)
      nuxt.hook('prerender:routes', ({ routes }) => {
        for (const { name, file, route } of LISTS) {
          if (existsSync(file)) routes.add(route)
          else console.warn(`This build has no ${name} list, so the site cannot show it.`)
        }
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
