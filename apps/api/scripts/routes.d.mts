export interface ScannedRoute {
  method: string
  path: string
  file: string
  wildcard: boolean
}

export interface DocumentedOperation {
  method: string
  path: string
  operation: Record<string, unknown>
}

export function listFiles(directory: string, predicate: (path: string) => boolean): Promise<string[]>
export function collectRoutes(root: string): Promise<ScannedRoute[]>
export function documentedOperations(document: Record<string, unknown>): DocumentedOperation[]
