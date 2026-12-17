import type { McpServer } from '@modelcontextprotocol/server'
import { hasLifetaskScope, type LifetaskApiClient, type LifetaskPrincipal } from './types.js'

const LIFETASK_WORKSPACE_GUIDE = `# LifeTask Workspace & Agent Guide

LifeTask is a unified personal productivity and reflection workspace across 7 core modules:

1. **Workspace & Areas of Life**
   - Always start multi-step sessions with \`get_workspace_context\` (or read \`lifetask://workspace/context\`).
   - Each Area of Life uses one of 6 prioritization workflows:
     - \`now_later\`: sections \`now\`, \`later\`, \`just_came_up\`
     - \`kanban\`: sections \`todo\`, \`in_progress\`, \`done\`
     - \`priority_list\`: sections \`top_priority\`, \`next_up\`, \`backlog\`
     - \`plan_your_days\`: sections \`today\`, \`tomorrow\`, \`later\`
     - \`must_should_want\`: sections \`must\`, \`should\`, \`want\`
     - \`eisenhower_matrix\`: sections \`do_first\`, \`schedule\`, \`delegate\`, \`eliminate\`
   - Switching an Area workflow with \`switch_area_workflow\` automatically remaps existing tasks to compatible sections.

2. **Tasks, Subtasks & Focus Timer**
   - Use \`get_prioritized_tasks\` to view active tasks grouped by Area sections and due-date urgency.
   - Use \`get_next_tasks_overview\` for the "Next" cross-area view (\`over_due\`, \`due_today\`, \`just_came_up\`, \`top_priority\`).
   - Use \`manage_focus_timer\` to \`start\`, \`pause\`, \`resume\`, or \`complete\` live Pomodoro/focus sessions.

3. **Daily Planner, Time Blocks, Calendar & Quick Note**
   - \`get_daily_plan\` aggregates the daily focus note, scheduled time blocks, due tasks, and habit summary.
   - \`save_quick_note\` updates the global scratchpad and \`promote_quick_note\` converts it into a Note or Journal Entry.

4. **Habits & Wellbeing**
   - \`get_habit_matrix\` returns habit groups, target schedules, streaks, and completion cells for a date window.
   - \`track_habit\` records or updates completion values (yes/no check or numeric target).
   - \`upsert_wellbeing_checkin\` logs daily mood (1-5), energy (1-5), stress (1-5), and emotion tags.

5. **Notes & Notebooks**
   - Search with \`search_notes\`, read with \`get_note\`, manage notebooks with \`list_notebooks\` / \`upsert_notebook\`, and share externally via \`manage_public_note_share\`.

6. **Journal & Happy Memories**
   - Open today's entry (optionally applying a template) with \`open_today_journal\`.
   - Query streaks and "Happy Memories" with \`get_journal_stats\` and \`list_happy_memories\`.

7. **Personal CRM**
   - Monitor overdue relationships (\`get_overdue_relationships\`) and upcoming birthdays (\`get_upcoming_birthdays\`).
   - Log a reconnection and optional timeline memory together with \`record_contact_reconnect\`.

## End-to-End Encrypted Items
Some records may carry \`isEncrypted: true\`. Their ciphertext is end-to-end encrypted by the client app — treat ciphertext as opaque and never attempt to decode or overwrite encrypted payloads unless explicitly asked.
`

export function registerLifetaskResources(server: McpServer, client: LifetaskApiClient, principal: LifetaskPrincipal): void {
  server.registerResource(
    'workspace-context',
    'lifetask://workspace/context',
    {
      title: 'LifeTask Workspace Context',
      description: 'Live JSON snapshot of workspace counters, areas of life, active goals, habit groups, user preferences, and quick note.',
      mimeType: 'application/json'
    },
    async (uri) => {
      if (!hasLifetaskScope(principal.scopes, 'lifetask:read')) {
        throw new Error('Insufficient scope: requires lifetask:read to read lifetask://workspace/context')
      }
      const [overview, areas, goals, habitGroups, preferences, quickNotes] = await Promise.all([
        client.get('/workspace-sync/overview'),
        client.get<{ items?: unknown[] }>('/areas', { limit: 100, offset: 0 }),
        client.get<{ items?: unknown[] }>('/goals', { limit: 100, offset: 0 }),
        client.get<{ items?: unknown[] }>('/habit-groups', { limit: 100, offset: 0 }),
        client.get<{ items?: unknown[] }>('/user-preferences', { limit: 10, offset: 0 }),
        client.get<{ items?: unknown[] }>('/quick-notes', { limit: 5, offset: 0 })
      ])
      return {
        contents: [
          {
            uri: uri.toString(),
            mimeType: 'application/json',
            text: JSON.stringify(
              {
                principal: { userId: principal.userId, email: principal.email, scopes: principal.scopes },
                overview,
                areas: areas.items ?? [],
                goals: goals.items ?? [],
                habitGroups: habitGroups.items ?? [],
                preferences: preferences.items ?? [],
                quickNote: quickNotes.items?.[0] ?? null
              },
              null,
              2
            )
          }
        ]
      }
    }
  )

  server.registerResource(
    'workspace-guide',
    'lifetask://workspace/guide',
    {
      title: 'LifeTask Workflows & Conventions Guide',
      description: 'Reference guide describing LifeTask prioritization workflows, modules, and tool selection patterns.',
      mimeType: 'text/markdown'
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.toString(),
          mimeType: 'text/markdown',
          text: LIFETASK_WORKSPACE_GUIDE
        }
      ]
    })
  )

  server.registerResource(
    'api-openapi',
    'lifetask://api/openapi',
    {
      title: 'LifeTask API OpenAPI Specification',
      description: 'Live OpenAPI 3.1 document served by lifetask-api (/openapi.json).',
      mimeType: 'application/json'
    },
    async (uri) => {
      if (!hasLifetaskScope(principal.scopes, 'lifetask:read')) {
        throw new Error('Insufficient scope: requires lifetask:read to read lifetask://api/openapi')
      }
      const doc = await client.get('/openapi.json')
      return {
        contents: [
          {
            uri: uri.toString(),
            mimeType: 'application/json',
            text: JSON.stringify(doc, null, 2)
          }
        ]
      }
    }
  )
}
