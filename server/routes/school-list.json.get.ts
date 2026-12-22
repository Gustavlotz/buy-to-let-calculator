import { readFile } from 'node:fs/promises'

/** Answers in development. A build saves the answer as a file in the static site. */
export default defineEventHandler(async (event) => {
  setHeader(event, 'Content-Type', 'application/json')
  try {
    return await readFile('.data/schools.json', 'utf8')
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'No school list yet' })
  }
})
