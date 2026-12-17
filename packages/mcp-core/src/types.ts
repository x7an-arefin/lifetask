import type { z } from 'zod'

export const lifetaskScopes = ['lifetask:read', 'lifetask:write', 'lifetask:admin'] as const
export type LifetaskScope = (typeof lifetaskScopes)[number]

export type ToolsetMode = 'full' | 'compact'

export interface LifetaskPrincipal {
  userId: string
  email: string | null
  roles: readonly string[]
  scopes: readonly LifetaskScope[]
}

export interface ApiClientError {
  status: number
  code: string
  message: string
  retryable: boolean
  details?: Record<string, unknown>
}

export interface BinaryDownloadResult {
  contentType: string
  filename: string | null
  sizeBytes: number
  base64: string
}

export interface LifetaskApiClient {
  get<T = unknown>(path: string, query?: Record<string, string | number | boolean | undefined>, signal?: AbortSignal): Promise<T>
  post<T = unknown>(path: string, body?: unknown, signal?: AbortSignal): Promise<T>
  patch<T = unknown>(path: string, body?: unknown, signal?: AbortSignal): Promise<T>
  delete<T = unknown>(path: string, signal?: AbortSignal): Promise<T>
  uploadFile<T = unknown>(filename: string, bytes: Uint8Array, contentType?: string, signal?: AbortSignal): Promise<T>
  downloadFile(path: string, signal?: AbortSignal): Promise<BinaryDownloadResult>
}

export interface LifetaskToolDefinition<TInput = unknown> {
  name: string
  title: string
  description: string
  scope: LifetaskScope
  readOnly: boolean
  destructive: boolean
  idempotent: boolean
  includeInCompact: boolean
  inputSchema: z.ZodType<TInput>
  execute(client: LifetaskApiClient, input: TInput, signal?: AbortSignal): Promise<unknown>
}

export function defineTool<TSchema extends z.ZodType>(
  spec: Omit<LifetaskToolDefinition<z.infer<TSchema>>, 'inputSchema'> & { inputSchema: TSchema }
): LifetaskToolDefinition<z.infer<TSchema>> {
  return spec as unknown as LifetaskToolDefinition<z.infer<TSchema>>
}

export function parseLifetaskScopes(raw: readonly string[]): LifetaskScope[] {
  const valid = new Set<string>(lifetaskScopes)
  return Array.from(new Set(raw.filter((s): s is LifetaskScope => valid.has(s))))
}

export function hasLifetaskScope(scopes: readonly LifetaskScope[], required: LifetaskScope): boolean {
  if (scopes.includes('lifetask:admin')) return true
  if (required === 'lifetask:read') return scopes.includes('lifetask:read') || scopes.includes('lifetask:write')
  return scopes.includes(required)
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}
