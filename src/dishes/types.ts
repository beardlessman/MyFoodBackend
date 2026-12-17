export const NUMBER_FIELDS = ['ccal', 'protein', 'fat', 'carbs'] as const
export type NumberField = (typeof NUMBER_FIELDS)[number]

export const MAX_NAME_LENGTH = 200
export const MAX_TEXT_LENGTH = 500
export const MAX_NUMBER = 100000

export interface DishDraft {
  name: string
  ccal: number | null
  protein: number | null
  fat: number | null
  carbs: number | null
  category: string
  notes: string
}

export type DishPatch = Partial<DishDraft>

export interface Dish extends DishDraft {
  id: number
  updatedAt: string
}
