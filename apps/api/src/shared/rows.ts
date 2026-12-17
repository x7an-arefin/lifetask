export function readText(value: unknown): string {
  return String(value)
}

export function readNullableText(value: unknown): string | null {
  return value === null || value === undefined ? null : String(value)
}

export function readNumber(value: unknown): number {
  return Number(value)
}

export function readNullableNumber(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value)
}

export function readFlag(value: unknown): boolean {
  return value === true || value === 1 || value === 1n || value === '1' || value === 'true' || value === 't'
}

export function readNullableFlag(value: unknown): boolean | null {
  return value === null || value === undefined ? null : readFlag(value)
}
