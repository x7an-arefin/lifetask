import { z } from 'zod'
import type { McpServer } from '@modelcontextprotocol/server'

export function registerLifetaskPrompts(server: McpServer): void {
  server.registerPrompt(
    'daily_planning_brief',
    {
      title: 'Daily Planning Brief',
      description: 'Build a clear, grounded plan for today across tasks, time blocks, habits, and overdue relationships.',
      argsSchema: {
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Target YYYY-MM-DD date (defaults to today).'),
        focus: z.string().max(200).optional().describe('Optional priority focus theme for today.')
      }
    },
    ({ date, focus }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Prepare a concise daily planning brief${date ? ` for ${date}` : ' for today'}${focus ? ` with focus on "${focus}"` : ''}.`,
              'Steps:',
              '1. Call `get_workspace_context` and `get_daily_plan` (and `get_next_tasks_overview`) to gather live tasks, time blocks, and counters.',
              '2. Call `get_habit_matrix` for today and `get_overdue_relationships` to spot pending habits or reconnects.',
              '3. Highlight overdue/due-today tasks, suggest 1-3 realistic WIP blocks, list remaining habits, and flag any encrypted items rather than guessing their content.'
            ].join('\n')
          }
        }
      ]
    })
  )

  server.registerPrompt(
    'inbox_triage',
    {
      title: 'Inbox & Quick Note Triage',
      description: 'Review unorganized Quick Note lines and "just came up" tasks and help organize them into Areas and Goals.',
      argsSchema: {
        areaId: z.string().uuid().optional().describe('Optional Area UUID to focus triage on.')
      }
    },
    ({ areaId }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Run an Inbox triage${areaId ? ` for Area ${areaId}` : ' across all Areas'}.`,
              'Steps:',
              '1. Call `get_quick_note`, `get_next_tasks_overview`, and `get_prioritized_tasks` to inspect captured items and inbox tasks.',
              '2. Call `list_areas` and `list_goals` so every recommendation targets a real Area workflow section and Goal.',
              '3. Propose concrete `update_task`, `create_task`, or `promote_quick_note` actions, asking before any destructive changes.'
            ].join('\n')
          }
        }
      ]
    })
  )

  server.registerPrompt(
    'weekly_review',
    {
      title: 'Weekly Review',
      description: 'Synthesize accomplishments, goal progress, habit streaks, journal highlights, and wellbeing trends for the week.',
      argsSchema: {
        referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Anchor YYYY-MM-DD date for the week being reviewed.')
      }
    },
    ({ referenceDate }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Conduct a thoughtful weekly review${referenceDate ? ` anchored on ${referenceDate}` : ''}.`,
              'Steps:',
              '1. Call `get_logbook`, `list_goals`, and `get_prioritized_tasks` to review completed work and stalled priorities.',
              '2. Call `get_habit_matrix`, `get_wellbeing_analytics` (timeframe="this_week"), and `search_journal_entries` / `list_happy_memories`.',
              '3. Summarize wins, lessons, goal health, habit adherence, and suggest top 3 priorities for next week.'
            ].join('\n')
          }
        }
      ]
    })
  )

  server.registerPrompt(
    'habit_and_wellbeing_check',
    {
      title: 'Habit & Wellbeing Check-In',
      description: 'Guide a quick daily reflection covering mood/energy/stress check-in, remaining habits, and today’s journal entry.',
      argsSchema: {
        timeframe: z.string().max(32).optional().describe('Optional wellbeing analytics timeframe (e.g., last_7_days, last_30_days).'),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe('Optional YYYY-MM-DD date override.')
      }
    },
    ({ timeframe, date }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Guide a habit and wellbeing check-in${date ? ` for ${date}` : ''}.`,
              'Steps:',
              `1. Call \`get_habit_matrix\`, \`get_wellbeing_analytics\` (timeframe=${timeframe ?? 'last_7_days'}), and \`list_emotion_presets\`.`,
              '2. Share current streaks and trends concisely, then invite me to report mood/energy/stress and habit completions.',
              '3. Once confirmed, record updates using `track_habit`, `upsert_wellbeing_checkin`, and `open_today_journal` / `update_journal_entry`.'
            ].join('\n')
          }
        }
      ]
    })
  )

  server.registerPrompt(
    'relationship_reconnect_sweep',
    {
      title: 'Relationship Reconnect Sweep',
      description: 'Review overdue CRM contacts and upcoming birthdays, then draft outreach notes and log check-ins.',
      argsSchema: {
        daysAhead: z.string().regex(/^\d+$/).optional().describe('Lookahead window in days for upcoming birthdays (default 30).')
      }
    },
    ({ daysAhead }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              'Help me nurture important personal and professional relationships.',
              'Steps:',
              `1. Call \`get_overdue_relationships\` and \`get_upcoming_birthdays\` (daysAhead=${daysAhead ?? '30'}).`,
              '2. For top priority contacts, call `list_contact_memories` to recall past conversations or gift ideas.',
              '3. Suggest short, personal check-in messages, and use `record_contact_reconnect` whenever I confirm I reached out.'
            ].join('\n')
          }
        }
      ]
    })
  )
}
