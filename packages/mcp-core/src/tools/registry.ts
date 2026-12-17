import { hasLifetaskScope, type LifetaskScope, type LifetaskToolDefinition, type ToolsetMode } from '../types.js'
import { areasGoalsTools } from './areas-goals.js'
import { crmTools } from './crm.js'
import { filesPreferencesTools } from './files-preferences.js'
import { habitsWellbeingTools } from './habits-wellbeing.js'
import { journalTools } from './journal.js'
import { noteTools } from './notes.js'
import { plannerTools } from './planner.js'
import { taskTools } from './tasks.js'
import { workspaceTools } from './workspace.js'

export const allLifetaskTools: readonly LifetaskToolDefinition[] = [
  ...workspaceTools,
  ...areasGoalsTools,
  ...taskTools,
  ...plannerTools,
  ...habitsWellbeingTools,
  ...noteTools,
  ...journalTools,
  ...crmTools,
  ...filesPreferencesTools
]

const toolsByName = new Map<string, LifetaskToolDefinition>(allLifetaskTools.map((tool) => [tool.name, tool]))

export function findLifetaskTool(name: string): LifetaskToolDefinition | undefined {
  return toolsByName.get(name)
}

export function requiredScopeForTool(name: string): LifetaskScope | null {
  return toolsByName.get(name)?.scope ?? null
}

export function getToolsForMode(mode: ToolsetMode = 'full', scopes?: readonly LifetaskScope[]): LifetaskToolDefinition[] {
  return allLifetaskTools.filter((tool) => {
    if (mode === 'compact' && !tool.includeInCompact) return false
    if (scopes !== undefined && !hasLifetaskScope(scopes, tool.scope)) return false
    return true
  })
}
