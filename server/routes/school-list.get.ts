import { readFile } from 'node:fs/promises'

/** Development only: the static build has no server, so it never contains the department's data. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Content-Type', 'application/json')
  try {
    return await readFile('.data/schools.json', 'utf8')
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'No school list yet' })
  }
})
