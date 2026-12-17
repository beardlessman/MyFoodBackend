import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseDishCsv, serializeDishes } from '../src/dishes/csv.ts'
import { compareNames, normalizeName } from '../src/dishes/normalize.ts'
import type { DishDraft } from '../src/dishes/types.ts'

const fixture = readFileSync(new URL('./fixtures/dishes.csv', import.meta.url), 'utf8')

const oatmeal: DishDraft = {
  name: 'Овсянка',
  ccal: 350,
  protein: 12,
  fat: 8,
  carbs: 55,
  category: 'завтрак',
  notes: 'с ягодами',
}
const borscht: DishDraft = {
  name: 'Борщ, домашний',
  ccal: 180,
  protein: 7.5,
  fat: 6,
  carbs: 18,
  category: 'обед',
  notes: 'много "свеклы"',
}

test('normalizeName обрезает пробелы и поднимает только первую букву', () => {
  assert.equal(normalizeName('  борщ  '), 'Борщ')
  assert.equal(normalizeName('ёжики'), 'Ёжики')
  assert.equal(normalizeName('БОРЩ'), 'БОРЩ')
  assert.notEqual(normalizeName('БОРЩ'), normalizeName('борщ'))
  assert.equal(normalizeName('   '), '')
  assert.equal(normalizeName(undefined), '')
  assert.equal(normalizeName(null), '')
})

test('compareNames сортирует по-русски без учёта регистра', () => {
  assert.deepEqual(['яблоко', 'Борщ', 'ёжик', 'арбуз', 'Ежевика'].sort(compareNames), [
    'арбуз',
    'Борщ',
    'Ежевика',
    'ёжик',
    'яблоко',
  ])
})

test('parseDishCsv разбирает фикстуру и пропускает пустое имя', () => {
  assert.deepEqual(parseDishCsv(fixture), { dishes: [oatmeal, borscht], skipped: 1 })
})

test('parseDishCsv ищет колонки по заголовку, понимает BOM и \\r\\n', () => {
  const text = '\uFEFFNotes, Name ,CCAL\r\nбез сахара,кофе,2\r\n\r\n'
  assert.deepEqual(parseDishCsv(text).dishes, [
    { name: 'Кофе', ccal: 2, protein: null, fat: null, carbs: null, category: '', notes: 'без сахара' },
  ])
})

test('parseDishCsv превращает пустые и мусорные числа в null', () => {
  const text = 'name,ccal,protein,fat,carbs\nчай,,—,около 3.5 г,0\n'
  assert.deepEqual(parseDishCsv(text).dishes[0], {
    name: 'Чай',
    ccal: null,
    protein: null,
    fat: 3.5,
    carbs: 0,
    category: '',
    notes: '',
  })
})

test('parseDishCsv: нижняя строка с тем же именем перезаписывает верхнюю', () => {
  const text = 'name,ccal\nборщ,100\nБорщ,200\n'
  assert.deepEqual(parseDishCsv(text), {
    dishes: [{ name: 'Борщ', ccal: 200, protein: null, fat: null, carbs: null, category: '', notes: '' }],
    skipped: 0,
  })
})

test('parseDishCsv отвергает HTML вместо таблицы', () => {
  assert.throws(() => parseDishCsv('<!DOCTYPE html><html lang="ru"><body>Вход</body></html>'), /HTML/)
  assert.throws(() => parseDishCsv('<HTML>\n'), /HTML/)
})

test('parseDishCsv отвергает числа вне 0–100000 и слишком длинный текст', () => {
  assert.throws(() => parseDishCsv('name,ccal\nсуп,-5\n'), /ccal/)
  assert.throws(() => parseDishCsv('name,fat\nсуп,100001\n'), /fat/)
  assert.throws(() => parseDishCsv(`name\n${'а'.repeat(201)}\n`), /name/)
  assert.throws(() => parseDishCsv(`name,notes\nсуп,${'х'.repeat(501)}\n`), /notes/)
  assert.equal(parseDishCsv(`name,ccal,category\nсуп,100000,  ${'к'.repeat(500)}  \n`).dishes.length, 1)
})

test('serializeDishes сортирует по-русски, экранирует поля и не меняет вход', () => {
  const input = [oatmeal, borscht, { ...oatmeal, name: 'Яблоко', ccal: null, notes: 'строка\nвторая' }]
  const before = structuredClone(input)

  const csv = serializeDishes(input)

  assert.deepEqual(input, before)
  assert.equal(
    csv,
    [
      'name,ccal,protein,fat,carbs,category,notes',
      '"Борщ, домашний",180,7.5,6,18,обед,"много ""свеклы"""',
      'Овсянка,350,12,8,55,завтрак,с ягодами',
      'Яблоко,,12,8,55,завтрак,"строка\nвторая"',
      '',
    ].join('\n'),
  )
})

test('serializeDishes не пишет числа в экспоненте', () => {
  const csv = serializeDishes([{ ...oatmeal, ccal: 0.0000001, protein: 0 }])
  assert.match(csv, /^Овсянка,0\.0000001,0,/m)
})

test('serializeDishes без блюд отдаёт одну строку заголовка', () => {
  assert.equal(serializeDishes([]), 'name,ccal,protein,fat,carbs,category,notes\n')
})

test('serializeDishes переживает повторный разбор', () => {
  const dishes = [borscht, oatmeal]
  assert.deepEqual(parseDishCsv(serializeDishes(dishes)), { dishes, skipped: 0 })
})
