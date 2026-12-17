import {
  hasLifetaskScope,
  requiredScopeForTool,
  type LifetaskScope
} from '@lifetask/mcp-core'

export interface StepUpRequirement {
  requiredScopes: LifetaskScope[]
  description: string
}

interface JsonRpcLike {
  method?: unknown
  params?: unknown
}

function requiredScopeForResourceUri(uri: string): LifetaskScope | null {
  if (uri === 'lifetask://workspace/guide') return null
  if (uri.startsWith('lifetask://')) return 'lifetask:read'
  return null
}

function inspectJsonRpcItem(item: unknown, grantedScopes: readonly LifetaskScope[]): LifetaskScope | null {
  if (typeof item !== 'object' || item === null) return null
  const rpc = item as JsonRpcLike
  if (rpc.method === 'tools/call') {
    const params = typeof rpc.params === 'object' && rpc.params !== null ? (rpc.params as { name?: unknown }) : null
    if (typeof params?.name !== 'string') return null
    const needed = requiredScopeForTool(params.name)
    if (needed && !hasLifetaskScope(grantedScopes, needed)) {
      return needed
    }
    return null
  }
  if (rpc.method === 'resources/read') {
    const params = typeof rpc.params === 'object' && rpc.params !== null ? (rpc.params as { uri?: unknown }) : null
    if (typeof params?.uri !== 'string') return null
    const needed = requiredScopeForResourceUri(params.uri)
    if (needed && !hasLifetaskScope(grantedScopes, needed)) {
      return needed
    }
  }
  return null
}

export async function detectInsufficientScopeForMcpRequest(
  request: Request,
  grantedScopes: readonly LifetaskScope[]
): Promise<StepUpRequirement | null> {
  if (request.method.toUpperCase() !== 'POST') return null

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? ''
  if (!contentType.includes('application/json')) return null

  let parsed: unknown
  try {
    const text = await request.clone().text()
    if (!text) return null
    parsed = JSON.parse(text) as unknown
  } catch {
    return null
  }

  const items = Array.isArray(parsed) ? parsed : [parsed]
  const missing = new Set<LifetaskScope>()
  for (const item of items) {
    const needed = inspectJsonRpcItem(item, grantedScopes)
    if (needed) missing.add(needed)
  }

  if (missing.size === 0) return null

  const combined = Array.from(new Set<LifetaskScope>([...grantedScopes, ...missing]))
  return {
    requiredScopes: combined,
    description: `Additional permission required: ${Array.from(missing).join(', ')}`
  }
}
