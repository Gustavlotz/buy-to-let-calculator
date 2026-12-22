import { readFile } from 'node:fs/promises'

/** Answers in development. A build saves the answer as a file in the static site. */
export const serveSavedList = (name: string) =>
  defineEventHandler(async (event) => {
    setHeader(event, 'Content-Type', 'application/json')
    try {
      return await readFile(`.data/${name}`, 'utf8')
    } catch {
      throw createError({ statusCode: 404, statusMessage: 'This list is not saved yet' })
    }
  })
