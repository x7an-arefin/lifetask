import { McpServer } from '@modelcontextprotocol/server'
import { LifetaskApiError } from './api-client.js'
import { registerLifetaskPrompts } from './prompts.js'
import { registerLifetaskResources } from './resources.js'
import { getToolsForMode } from './tools/registry.js'
import {
  hasLifetaskScope,
  type LifetaskApiClient,
  type LifetaskPrincipal,
  type ToolsetMode
} from './types.js'

export interface CreateLifetaskMcpServerOptions {
  client: LifetaskApiClient
  principal: LifetaskPrincipal
  toolset?: ToolsetMode
  name?: string
  version?: string
}

function formatErrorResult(err: unknown) {
  if (err instanceof LifetaskApiError) {
    return {
      isError: true as const,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(
            {
              error: err.apiError.code,
              status: err.apiError.status,
              message: err.apiError.message,
              retryable: err.apiError.retryable,
              ...(err.apiError.details ? { details: err.apiError.details } : {})
            },
            null,
            2
          )
        }
      ]
    }
  }

  return {
    isError: true as const,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({
          error: 'MCP_TOOL_ERROR',
          message: err instanceof Error ? err.message : 'Unexpected tool execution error'
        })
      }
    ]
  }
}

export function createLifetaskMcpServer(options: CreateLifetaskMcpServerOptions): McpServer {
  const server = new McpServer({
    name: options.name ?? 'lifetask-mcp',
    version: options.version ?? '0.1.0'
  })

  const tools = getToolsForMode(options.toolset ?? 'full')
  for (const tool of tools) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          title: tool.title,
          readOnlyHint: tool.readOnly,
          destructiveHint: tool.destructive,
          idempotentHint: tool.idempotent,
          openWorldHint: false
        }
      },
      async (args, extra) => {
        if (!hasLifetaskScope(options.principal.scopes, tool.scope)) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  error: 'insufficient_scope',
                  requiredScope: tool.scope,
                  grantedScopes: options.principal.scopes,
                  message: `Tool "${tool.name}" requires scope "${tool.scope}".`
                })
              }
            ]
          }
        }
        try {
          const result = await tool.execute(options.client, args, extra?.mcpReq?.signal)
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify(result, null, 2)
              }
            ]
          }
        } catch (err) {
          return formatErrorResult(err)
        }
      }
    )
  }

  registerLifetaskResources(server, options.client, options.principal)
  registerLifetaskPrompts(server)

  return server
}
