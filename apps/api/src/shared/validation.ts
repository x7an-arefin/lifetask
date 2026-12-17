import type { z } from 'zod'

export interface ValidationIssue {
  path: string
  message: string
}

export function issuesOf(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }))
}
