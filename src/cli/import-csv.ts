import { readFileSync } from 'node:fs'
import { openDatabase } from '../db.ts'
import { parseDishCsv } from '../dishes/csv.ts'
import { importDishRows } from '../dishes/import-rows.ts'
import { loadDatabasePath } from '../env.ts'

function main(filePath: string | undefined): void {
  if (!filePath) throw new Error('Укажите файл: npm run import -- ./data/catalog.csv')

  const parsed = parseDishCsv(readFileSync(filePath, 'utf8'))
  const db = openDatabase(loadDatabasePath())
  try {
    const { created, updated, skipped } = importDishRows(db, parsed)
    console.log(`created=${created} updated=${updated} skipped=${skipped}`)
  } finally {
    db.close()
  }
}

try {
  main(process.argv[2])
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
