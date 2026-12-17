import type { Db } from '../db.ts'
import type { ParsedCsv } from './csv.ts'
import { upsertDish } from './repository.ts'

export interface ImportResult {
  created: number
  updated: number
  skipped: number
}

export function importDishRows(db: Db, parsed: ParsedCsv, now = new Date()): ImportResult {
  if (parsed.dishes.length === 0) throw new Error('В файле нет блюд')

  return db.transaction(() => {
    const result: ImportResult = { created: 0, updated: 0, skipped: parsed.skipped }
    for (const dish of parsed.dishes) {
      if (upsertDish(db, dish, now).created) result.created += 1
      else result.updated += 1
    }
    return result
  })()
}
