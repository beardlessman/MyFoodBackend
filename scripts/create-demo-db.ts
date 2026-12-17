import { rmSync } from 'node:fs'
import { openDatabase } from '../src/db.ts'

const filePath = process.argv[2] ?? './data/demo.sqlite'

const dishes = [
  { name: 'Овсянка', ccal: 350, protein: 12, fat: 8, carbs: 55, category: 'завтрак', notes: 'с ягодами' },
  { name: 'Борщ, домашний', ccal: 180, protein: 7.5, fat: 6, carbs: 18, category: 'обед', notes: 'много "свеклы"' },
  { name: 'Гречка с курицей', ccal: 160, protein: 14, fat: 3.5, carbs: 19, category: 'обед', notes: '' },
  { name: 'Творог 5%', ccal: 121, protein: 17, fat: 5, carbs: 1.8, category: 'перекус', notes: '' },
  { name: 'Яблоко', ccal: 47, protein: 0.4, fat: 0.4, carbs: 9.8, category: 'перекус', notes: '' },
  { name: 'Кофе чёрный', ccal: 2, protein: 0.2, fat: 0, carbs: 0, category: 'напитки', notes: 'без сахара' },
  { name: 'Салат из ресторана', ccal: null, protein: null, fat: null, carbs: null, category: 'ужин', notes: 'состав неизвестен' },
]

for (const suffix of ['', '-wal', '-shm']) {
  rmSync(filePath + suffix, { force: true })
}

const db = openDatabase(filePath)
const now = new Date().toISOString()
const insert = db.prepare(`
  INSERT INTO dishes (name, ccal, protein, fat, carbs, category, notes, created_at, updated_at)
  VALUES (@name, @ccal, @protein, @fat, @carbs, @category, @notes, @now, @now)
`)
db.transaction(() => {
  for (const dish of dishes) insert.run({ ...dish, now })
})()

console.log(`База: ${filePath}, версия схемы ${db.pragma('user_version', { simple: true })}`)
console.table(db.prepare('SELECT id, name, ccal, protein, fat, carbs, category, notes FROM dishes').all())
db.close()
