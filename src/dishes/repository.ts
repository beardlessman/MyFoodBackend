import type { Db } from '../db.ts'
import { compareNames, normalizeName } from './normalize.ts'
import type { Dish, DishDraft, DishPatch } from './types.ts'

const EDITABLE = ['name', 'ccal', 'protein', 'fat', 'carbs', 'category', 'notes'] as const
const SELECT = 'SELECT id, name, ccal, protein, fat, carbs, category, notes, updated_at FROM dishes'

interface DishRow extends DishDraft {
  id: number
  updated_at: string
}

export class DishNameTaken extends Error {
  constructor(name: string) {
    super(`Блюдо «${name}» уже есть`)
    this.name = 'DishNameTaken'
  }
}

export function listDishes(db: Db): Dish[] {
  const rows = db.prepare(SELECT).all() as DishRow[]
  return rows.map(toDish).sort((left, right) => compareNames(left.name, right.name))
}

export function findDish(db: Db, id: number): Dish | null {
  const row = db.prepare(`${SELECT} WHERE id = ?`).get(id) as DishRow | undefined
  return row ? toDish(row) : null
}

export function insertDish(db: Db, draft: DishDraft, now = new Date()): Dish {
  const timestamp = now.toISOString()
  const values = { ...pickEditable(draft), name: normalizeName(draft.name), created_at: timestamp, updated_at: timestamp }
  const { lastInsertRowid } = guardName(values.name, () =>
    db
      .prepare(
        `INSERT INTO dishes (name, ccal, protein, fat, carbs, category, notes, created_at, updated_at)
         VALUES (@name, @ccal, @protein, @fat, @carbs, @category, @notes, @created_at, @updated_at)`,
      )
      .run(values),
  )
  return findDish(db, Number(lastInsertRowid))!
}

export function updateDish(db: Db, id: number, patch: DishPatch, now = new Date()): Dish | null {
  const values: Record<string, unknown> = { ...pickEditable(patch), id, updated_at: now.toISOString() }
  if (typeof values.name === 'string') values.name = normalizeName(values.name)
  const assignments = Object.keys(values)
    .filter((key) => key !== 'id')
    .map((key) => `${key} = @${key}`)
    .join(', ')

  const { changes } = guardName(String(values.name), () =>
    db.prepare(`UPDATE dishes SET ${assignments} WHERE id = @id`).run(values),
  )
  return changes ? findDish(db, id) : null
}

export function removeDish(db: Db, id: number): boolean {
  return db.prepare('DELETE FROM dishes WHERE id = ?').run(id).changes > 0
}

export function upsertDish(db: Db, draft: DishDraft, now = new Date()): { dish: Dish; created: boolean } {
  const name = normalizeName(draft.name)
  const existing = db.prepare('SELECT id FROM dishes WHERE name = ?').get(name) as { id: number } | undefined
  if (!existing) return { dish: insertDish(db, draft, now), created: true }
  return { dish: updateDish(db, existing.id, { ...draft, name }, now)!, created: false }
}

function pickEditable(source: DishPatch): DishPatch {
  return Object.fromEntries(EDITABLE.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]))
}

function guardName<T>(name: string, write: () => T): T {
  try {
    return write()
  } catch (error) {
    if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') throw new DishNameTaken(name)
    throw error
  }
}

function toDish(row: DishRow): Dish {
  return {
    id: row.id,
    name: row.name,
    ccal: row.ccal,
    protein: row.protein,
    fat: row.fat,
    carbs: row.carbs,
    category: row.category,
    notes: row.notes,
    updatedAt: row.updated_at,
  }
}
