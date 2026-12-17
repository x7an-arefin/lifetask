import { describe, expect, it } from 'vitest'
import {
  allLifetaskTools,
  findLifetaskTool,
  getToolsForMode,
  hasLifetaskScope,
  lifetaskScopes,
  parseLifetaskScopes,
  requiredScopeForTool
} from '../src/index.js'

describe('LifeTask MCP tool catalog', () => {
  it('registers the complete curated workflow-first toolset without duplicates', () => {
    expect(allLifetaskTools.length).toBe(82)
    const names = allLifetaskTools.map((tool) => tool.name)
    expect(new Set(names).size).toBe(names.length)

    for (const tool of allLifetaskTools) {
      expect(lifetaskScopes).toContain(tool.scope)
      expect(tool.title.length).toBeGreaterThan(2)
      expect(tool.description.length).toBeGreaterThan(10)
      if (tool.readOnly) {
        expect(tool.scope).toBe('lifetask:read')
        expect(tool.destructive).toBe(false)
      }
      if (tool.destructive) {
        expect(tool.readOnly).toBe(false)
      }
    }
  })

  it('supports compact mode subset and scope filtering', () => {
    const compact = getToolsForMode('compact')
    expect(compact.length).toBeGreaterThanOrEqual(25)
    expect(compact.length).toBeLessThan(allLifetaskTools.length)
    expect(compact.some((tool) => tool.name === 'get_workspace_context')).toBe(true)
    expect(compact.some((tool) => tool.name === 'create_task')).toBe(true)

    const readOnlyTools = getToolsForMode('full', ['lifetask:read'])
    expect(readOnlyTools.every((tool) => tool.scope === 'lifetask:read')).toBe(true)
  })

  it('maps critical tools to expected scopes and preserves scope hierarchy', () => {
    expect(requiredScopeForTool('get_workspace_context')).toBe('lifetask:read')
    expect(requiredScopeForTool('create_task')).toBe('lifetask:write')
    expect(requiredScopeForTool('delete_goal_safely')).toBe('lifetask:admin')
    expect(requiredScopeForTool('nonexistent_tool')).toBeNull()
    expect(findLifetaskTool('initialize_workspace_defaults')?.idempotent).toBe(true)

    expect(parseLifetaskScopes(['lifetask:read', 'bogus', 'lifetask:write', 'lifetask:read'])).toEqual([
      'lifetask:read',
      'lifetask:write'
    ])
    expect(hasLifetaskScope(['lifetask:write'], 'lifetask:read')).toBe(true)
    expect(hasLifetaskScope(['lifetask:read'], 'lifetask:write')).toBe(false)
    expect(hasLifetaskScope(['lifetask:admin'], 'lifetask:write')).toBe(true)
  })
})
