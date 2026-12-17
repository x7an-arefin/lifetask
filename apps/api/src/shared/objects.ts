export function withoutUndefined<T extends object>(value: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
  const output: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) output[key] = entry
  }
  return output as { [K in keyof T]?: Exclude<T[K], undefined> }
}
