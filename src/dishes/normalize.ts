export function normalizeName(name: unknown): string {
  const trimmed = String(name ?? '').trim()
  if (!trimmed) return ''
  return trimmed.charAt(0).toLocaleUpperCase('ru') + trimmed.slice(1)
}

export function compareNames(left: string, right: string): number {
  return left.localeCompare(right, 'ru', { sensitivity: 'base' })
}
