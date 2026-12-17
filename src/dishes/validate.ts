import { z } from 'zod'
import { normalizeName } from './normalize.ts'
import { MAX_NAME_LENGTH, MAX_NUMBER, MAX_TEXT_LENGTH, type DishDraft, type DishPatch } from './types.ts'

const name = z.string().transform(normalizeName).pipe(z.string().min(1).max(MAX_NAME_LENGTH))
const text = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().max(MAX_TEXT_LENGTH))
const amount = z.number().min(0).max(MAX_NUMBER).nullable()

const optionalFields = {
  ccal: amount.optional(),
  protein: amount.optional(),
  fat: amount.optional(),
  carbs: amount.optional(),
  category: text.optional(),
  notes: text.optional(),
}

export const draftSchema = z.strictObject({ name, ...optionalFields }).transform(
  (body): DishDraft => ({
    name: body.name,
    ccal: body.ccal ?? null,
    protein: body.protein ?? null,
    fat: body.fat ?? null,
    carbs: body.carbs ?? null,
    category: body.category ?? '',
    notes: body.notes ?? '',
  }),
)

export const patchSchema = z
  .strictObject({ name: name.optional(), ...optionalFields })
  .refine((body) => Object.keys(body).length > 0)
  .transform((body): DishPatch => body)

export function parseDishId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) ? id : null
}
