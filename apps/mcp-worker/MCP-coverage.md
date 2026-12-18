# LifeTask MCP integration results · 2026-12-18

**Full: 82/82 passed. Compact: 39/39 passed.** Two independent runs used the local Cloudflare Worker, OAuth PKCE, the Node API, and disposable file-backed SQLite databases. No mocked API responses. This is a test snapshot, not a deployed-environment check.

From the repository root after `npm ci`:

```sh
npm run test:live
npm run test:live -- --compact
```

The second run routes every compact tool through compact mode and uses full mode for the other 43 dependencies and checks. A dash means not advertised in compact mode. Both runs verify discovery and reject `get_task` in compact mode. The suite prints one `TOOL` line per tool and exits nonzero on failures.

## Checks

- Each PASS requires a successful MCP call with a non-null JSON result under the listed OAuth scope. Search checks use seeded identifiers; selected reads and updates check returned fields. This does not cover every argument combination or independently validate every analytics calculation.
- All 41 write and six admin tools rejected read-only calls with HTTP 403. The six admin tools also rejected write-only calls. All ten delete tools were checked through REST before authorized deletion and for HTTP 404 afterward. A second account retained its task after an admin-scoped cross-account deletion attempt.
- REST-created tasks and calendar events were read through MCP. MCP-created tasks and notes were read through REST, including a task update.
- A refreshed read token could read but not write. Revoking it caused HTTP 401; revoking the refresh token caused `invalid_grant` on reuse. The discovery document advertises `/oauth/token` for revocation.

## Individual results

| # | Tool | OAuth scope | Full | Compact |
|---:|---|---|---|---|
| 1 | `check_api_health` | read | PASS | PASS |
| 2 | `get_workspace_context` | read | PASS | PASS |
| 3 | `initialize_workspace_defaults` | write | PASS | PASS |
| 4 | `search_workspace` | read | PASS | PASS |
| 5 | `export_workspace_backup` | read | PASS | — |
| 6 | `list_areas` | read | PASS | PASS |
| 7 | `create_area` | write | PASS | PASS |
| 8 | `update_area` | write | PASS | — |
| 9 | `delete_area` | admin | PASS | — |
| 10 | `switch_area_workflow` | write | PASS | PASS |
| 11 | `list_goals` | read | PASS | PASS |
| 12 | `get_goal_progress` | read | PASS | PASS |
| 13 | `create_goal` | write | PASS | PASS |
| 14 | `update_goal` | write | PASS | — |
| 15 | `delete_goal_safely` | admin | PASS | — |
| 16 | `get_prioritized_tasks` | read | PASS | PASS |
| 17 | `get_next_tasks_overview` | read | PASS | PASS |
| 18 | `get_logbook` | read | PASS | PASS |
| 19 | `search_tasks` | read | PASS | PASS |
| 20 | `get_task` | read | PASS | — |
| 21 | `create_task` | write | PASS | PASS |
| 22 | `update_task` | write | PASS | PASS |
| 23 | `delete_task` | admin | PASS | — |
| 24 | `complete_task` | write | PASS | PASS |
| 25 | `defer_task` | write | PASS | PASS |
| 26 | `duplicate_task` | write | PASS | — |
| 27 | `surface_due_tasks` | write | PASS | PASS |
| 28 | `list_task_subtasks` | read | PASS | — |
| 29 | `upsert_task_subtask` | write | PASS | — |
| 30 | `delete_task_subtask` | admin | PASS | — |
| 31 | `manage_focus_timer` | write | PASS | PASS |
| 32 | `get_daily_plan` | read | PASS | PASS |
| 33 | `search_time_blocks` | read | PASS | — |
| 34 | `upsert_time_block` | write | PASS | PASS |
| 35 | `delete_time_block` | admin | PASS | — |
| 36 | `search_calendar_events` | read | PASS | — |
| 37 | `create_meeting_note` | write | PASS | — |
| 38 | `get_quick_note` | read | PASS | PASS |
| 39 | `save_quick_note` | write | PASS | PASS |
| 40 | `promote_quick_note` | write | PASS | PASS |
| 41 | `get_habit_matrix` | read | PASS | PASS |
| 42 | `track_habit` | write | PASS | PASS |
| 43 | `list_habits` | read | PASS | — |
| 44 | `create_habit` | write | PASS | — |
| 45 | `update_habit` | write | PASS | — |
| 46 | `delete_habit` | admin | PASS | — |
| 47 | `list_habit_groups` | read | PASS | — |
| 48 | `upsert_habit_group` | write | PASS | — |
| 49 | `upsert_wellbeing_checkin` | write | PASS | PASS |
| 50 | `get_wellbeing_analytics` | read | PASS | PASS |
| 51 | `list_emotion_presets` | read | PASS | — |
| 52 | `list_notebooks` | read | PASS | PASS |
| 53 | `upsert_notebook` | write | PASS | — |
| 54 | `search_notes` | read | PASS | PASS |
| 55 | `get_note` | read | PASS | PASS |
| 56 | `create_note` | write | PASS | PASS |
| 57 | `update_note` | write | PASS | PASS |
| 58 | `delete_note` | write | PASS | — |
| 59 | `create_note_from_template` | write | PASS | — |
| 60 | `manage_public_note_share` | write | PASS | — |
| 61 | `open_today_journal` | write | PASS | PASS |
| 62 | `get_journal_stats` | read | PASS | — |
| 63 | `list_happy_memories` | read | PASS | — |
| 64 | `search_journal_entries` | read | PASS | PASS |
| 65 | `create_journal_entry` | write | PASS | — |
| 66 | `update_journal_entry` | write | PASS | — |
| 67 | `delete_journal_entry` | write | PASS | — |
| 68 | `get_overdue_relationships` | read | PASS | PASS |
| 69 | `get_upcoming_birthdays` | read | PASS | — |
| 70 | `record_contact_reconnect` | write | PASS | PASS |
| 71 | `search_contacts` | read | PASS | PASS |
| 72 | `get_contact` | read | PASS | — |
| 73 | `create_contact` | write | PASS | — |
| 74 | `update_contact` | write | PASS | — |
| 75 | `delete_contact` | write | PASS | — |
| 76 | `list_contact_memories` | read | PASS | — |
| 77 | `create_contact_memory` | write | PASS | — |
| 78 | `upload_file` | write | PASS | — |
| 79 | `get_file_asset` | read | PASS | — |
| 80 | `delete_file` | write | PASS | — |
| 81 | `get_user_preferences` | read | PASS | — |
| 82 | `update_user_preferences` | write | PASS | — |
