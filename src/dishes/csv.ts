import { compareNames, normalizeName } from './normalize.ts'
import { MAX_NAME_LENGTH, MAX_NUMBER, MAX_TEXT_LENGTH, NUMBER_FIELDS, type DishDraft } from './types.ts'

const COLUMNS = ['name', 'ccal', 'protein', 'fat', 'carbs', 'category', 'notes'] as const

export interface ParsedCsv {
  dishes: DishDraft[]
  skipped: number
}

export function parseDishCsv(text: string): ParsedCsv {
  const source = text.replace(/^\uFEFF/, '')
  if (/<html[\s>]/i.test(source)) {
    throw new Error('Вместо CSV пришёл HTML: таблица закрыта или ссылка неверна')
  }

  const rows = readRows(source).filter((row) => row.some((value) => value.trim()))
  const labels = (rows[0] ?? []).map((label) => label.trim().toLowerCase())
  const byName = new Map<string, DishDraft>()
  let skipped = 0

  rows.slice(1).forEach((row, index) => {
    const read = (label: string) => {
      const column = labels.indexOf(label)
      return column === -1 ? '' : (row[column] ?? '')
    }
    const fail = (message: string): never => {
      throw new Error(`Строка ${index + 1} после заголовка: ${message}`)
    }

    const name = normalizeName(read('name'))
    if (!name) {
      skipped += 1
      return
    }
    if (name.length > MAX_NAME_LENGTH) fail(`name длиннее ${MAX_NAME_LENGTH} символов`)

    const dish: DishDraft = {
      name,
      ccal: null,
      protein: null,
      fat: null,
      carbs: null,
      category: read('category').trim(),
      notes: read('notes').trim(),
    }
    for (const field of NUMBER_FIELDS) {
      const value = toNumber(read(field))
      if (value !== null && (value < 0 || value > MAX_NUMBER)) fail(`${field} вне 0–${MAX_NUMBER}`)
      dish[field] = value
    }
    for (const field of ['category', 'notes'] as const) {
      if (dish[field].length > MAX_TEXT_LENGTH) fail(`${field} длиннее ${MAX_TEXT_LENGTH} символов`)
    }

    byName.set(name, dish)
  })

  return { dishes: [...byName.values()], skipped }
}

export function serializeDishes(dishes: readonly DishDraft[]): string {
  const lines = [...dishes]
    .sort((left, right) => compareNames(left.name, right.name))
    .map((dish) => COLUMNS.map((column) => formatField(dish[column])).join(','))
  return [COLUMNS.join(','), ...lines].map((line) => `${line}\n`).join('')
}

function readRows(source: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"'
        index += 1
      } else if (char === '"') {
        quoted = false
      } else {
        cell += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === ',') {
      row.push(cell)
      cell = ''
    } else if (char === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else if (char !== '\r') {
      cell += char
    }
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

function toNumber(value: string): number | null {
  const token = value.trim().replace(/\s/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/)?.[0]
  return token ? Number(token) : null
}

function formatField(value: string | number | null): string {
  if (value === null) return ''
  const text = typeof value === 'number' ? formatNumber(value) : value
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function formatNumber(value: number): string {
  const text = String(value)
  return text.includes('e') ? value.toFixed(20).replace(/\.?0+$/, '') : text
}
