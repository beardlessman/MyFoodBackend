import { readFile } from 'node:fs/promises'

export type Dish = {
  name: string
  ccal: number
  protein: number
  fat: number
  carbs: number
  notes: string
}

const mealsFile = new URL('../data/meals.json', import.meta.url)

export async function loadDishes(): Promise<Dish[]> {
  const raw = await readFile(mealsFile, 'utf8')
  return JSON.parse(raw) as Dish[]
}
