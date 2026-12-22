/**
 * Saves each municipality's audit opinions and a few money figures where the app can read them.
 * `modules/areaLists.ts` runs this by itself; it does nothing if the last check was recent.
 * If anything goes wrong the saved list stays as it was, and the next run tries again.
 */
import type { MunicipalList } from '../app/location/municipal/municipalTypes.ts'
import {
  AUDIT_YEARS,
  checkComplete,
  findUpdateDay,
  findYear,
  ITEMS,
  LIST_VERSION,
  readMunicipalities,
  type Amount,
  type Audit,
} from './municipalList.ts'
import { isCheckDue, readSaved, save } from './savedList.ts'

const API = 'https://municipaldata.treasury.gov.za/api/cubes/'
const FILE = 'municipal.json'

async function download(path: string, query: Record<string, string>): Promise<unknown> {
  const url = new URL(`${path}?${new URLSearchParams(query)}`, API)
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`Municipal Money answered with status ${response.status}`)
  return response.json()
}

async function downloadAmounts(cube: string, cut: string, drilldown: string): Promise<Amount[]> {
  const query = { cut, drilldown, aggregates: 'amount.sum' }
  const answer = (await download(`${cube}/aggregate`, query)) as {
    cells: Amount[]
    total_cell_count: number
  }
  return checkComplete(answer.cells, answer.total_cell_count)
}

async function downloadUpdateTime(cube: string): Promise<string | undefined> {
  const { model } = (await download(`${cube}/model`, {})) as { model: { last_updated?: string } }
  return model.last_updated
}

async function update(): Promise<string> {
  const answer = (await download('audit_opinions/facts', { pagesize: '10000' })) as {
    data: Audit[]
    total_fact_count: number
  }
  const data = checkComplete(answer.data, answer.total_fact_count)
  const year = findYear(data)
  const audits = data.filter((audit) => audit['financial_year_end.year'] > year - AUDIT_YEARS)
  const items = Object.values(ITEMS)
    .map((code) => `"${code}"`)
    .join(';')
  const [statement, badSpending] = await Promise.all([
    downloadAmounts(
      'incexp_v2',
      `financial_year_end.year:${year}|period_length.length:year|amount_type.code:AUDA|item.code:${items}`,
      'demarcation.code|item.code|function.label',
    ),
    downloadAmounts('uifwexp', `financial_year_end.year:${year}`, 'demarcation.code|item.code'),
  ])
  const times = await Promise.all(
    ['audit_opinions', 'incexp_v2', 'uifwexp'].map((cube) => downloadUpdateTime(cube)),
  )
  const list: MunicipalList = {
    version: LIST_VERSION,
    checkedOn: new Date().toISOString(),
    updatedOn: findUpdateDay(times),
    ...readMunicipalities(year, audits, statement, badSpending),
  }
  await save(FILE, list)
  return `saved ${Object.keys(list.municipalities).length} municipalities for ${year}.`
}

const saved = await readSaved<MunicipalList>(FILE)
if (saved?.version !== LIST_VERSION || isCheckDue(saved.checkedOn, new Date())) {
  console.log('Municipal services: checking for new figures…')
  try {
    console.log(`Municipal services: ${await update()}`)
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown problem'
    const outcome = saved ? 'Keeping the saved list' : 'There is no saved list yet'
    console.warn(
      `Municipal services: could not update. ${reason}. ${outcome}; the next start tries again.`,
    )
  }
}
