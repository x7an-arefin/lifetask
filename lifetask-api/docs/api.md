# API reference

The endpoint table is generated from the `@openapi` annotations in the controllers. Refresh it with `npm run docs:generate`.

The running service exposes the same document at `/openapi.json` a simple reference at `/docs`, and interactive Swagger UI at `/swagger` (loaded from jsDelivr).

| Method | Path | Tag | Access | Summary |
|---|---|---|---|---|
| `GET` | `/access-tokens` | Access tokens | session or secret | List access tokens visible to the caller |
| `POST` | `/access-tokens` | Access tokens | session or secret | Create a access token |
| `DELETE` | `/access-tokens/{id}` | Access tokens | session or secret | Delete a access token |
| `GET` | `/access-tokens/{id}` | Access tokens | session or secret | Fetch one access token |
| `PATCH` | `/access-tokens/{id}` | Access tokens | session or secret | Update a access token |
| `GET` | `/access-tokens/search` | Access tokens | session or secret | Search access tokens with filtered facets |
| `GET` | `/api/auth/{path}` | Authentication | public | Better Auth endpoints such as get-session |
| `POST` | `/api/auth/{path}` | Authentication | public | Better Auth endpoints such as sign-up/email, sign-in/email and sign-out |
| `GET` | `/areas` | Areas | session or secret | List areas visible to the caller |
| `POST` | `/areas` | Areas | session or secret | Create a area |
| `DELETE` | `/areas/{id}` | Areas | session or secret | Delete a area |
| `GET` | `/areas/{id}` | Areas | session or secret | Fetch one area |
| `PATCH` | `/areas/{id}` | Areas | session or secret | Update a area |
| `GET` | `/areas/search` | Areas | session or secret | Search areas with filtered facets |
| `GET` | `/calendar-connections` | Calendar connections | session or secret | List calendar connections visible to the caller |
| `POST` | `/calendar-connections` | Calendar connections | session or secret | Create a calendar connection |
| `DELETE` | `/calendar-connections/{id}` | Calendar connections | session or secret | Delete a calendar connection |
| `GET` | `/calendar-connections/{id}` | Calendar connections | session or secret | Fetch one calendar connection |
| `PATCH` | `/calendar-connections/{id}` | Calendar connections | session or secret | Update a calendar connection |
| `GET` | `/calendar-connections/search` | Calendar connections | session or secret | Search calendar connections with filtered facets |
| `GET` | `/calendar-events` | Calendar events | session or secret | List calendar events visible to the caller |
| `POST` | `/calendar-events` | Calendar events | session or secret | Create a calendar event |
| `DELETE` | `/calendar-events/{id}` | Calendar events | session or secret | Delete a calendar event |
| `GET` | `/calendar-events/{id}` | Calendar events | session or secret | Fetch one calendar event |
| `PATCH` | `/calendar-events/{id}` | Calendar events | session or secret | Update a calendar event |
| `GET` | `/calendar-events/search` | Calendar events | session or secret | Search calendar events with filtered facets |
| `GET` | `/contact-memories` | Contact memories | session or secret | List contact memories visible to the caller |
| `POST` | `/contact-memories` | Contact memories | session or secret | Create a contact memory |
| `DELETE` | `/contact-memories/{id}` | Contact memories | session or secret | Delete a contact memory |
| `GET` | `/contact-memories/{id}` | Contact memories | session or secret | Fetch one contact memory |
| `PATCH` | `/contact-memories/{id}` | Contact memories | session or secret | Update a contact memory |
| `GET` | `/contact-memories/search` | Contact memories | session or secret | Search contact memories with filtered facets |
| `GET` | `/contacts` | Contacts | session or secret | List contacts visible to the caller |
| `POST` | `/contacts` | Contacts | session or secret | Create a contact |
| `DELETE` | `/contacts/{id}` | Contacts | session or secret | Delete a contact |
| `GET` | `/contacts/{id}` | Contacts | session or secret | Fetch one contact |
| `PATCH` | `/contacts/{id}` | Contacts | session or secret | Update a contact |
| `GET` | `/contacts/search` | Contacts | session or secret | Search contacts with filtered facets |
| `POST` | `/crm-actions/contacts/{id}/reconnect` | CRM Actions | session or secret | Record a reconnection, advance the next reminder from the cadence and optionally log a memory |
| `GET` | `/crm-actions/overdue` | CRM Actions | session or secret | List contacts overdue for a reconnect check-in with overdue day counts |
| `GET` | `/crm-actions/upcoming-birthdays` | CRM Actions | session or secret | List non-archived contacts with birthdays occurring within the requested horizon |
| `GET` | `/daily-planner/day` | Daily Planner | session or secret | Fetch the unified daily timeline with external events, time blocks and the smart Next Habit card |
| `POST` | `/daily-planner/events/{id}/meeting-note` | Daily Planner | session or secret | Create a meeting note linked to a calendar event, optionally seeded from a note template |
| `POST` | `/daily-planner/quick-note/promote` | Daily Planner | session or secret | Promote the active Quick Note scratchpad into a permanent Note or Journal entry |
| `GET` | `/docs` | Platform | public | Human readable API reference |
| `GET` | `/emotion-presets` | Emotion presets | session or secret | List emotion presets visible to the caller |
| `POST` | `/emotion-presets` | Emotion presets | session or secret | Create a emotion preset |
| `DELETE` | `/emotion-presets/{id}` | Emotion presets | session or secret | Delete a emotion preset |
| `GET` | `/emotion-presets/{id}` | Emotion presets | session or secret | Fetch one emotion preset by slug or UUID |
| `PATCH` | `/emotion-presets/{id}` | Emotion presets | session or secret | Update a emotion preset |
| `GET` | `/emotion-presets/search` | Emotion presets | session or secret | Search emotion presets with filtered facets |
| `POST` | `/files` | Files | session or secret | Upload a file after MIME, signature and size validation |
| `DELETE` | `/files/{id}` | Files | session or secret | Delete a file and its stored object |
| `GET` | `/files/{id}` | Files | session or secret | Fetch file metadata |
| `GET` | `/files/{id}/content` | Files | session or secret | Download file bytes through the API |
| `GET` | `/files/{id}/download-url` | Files | session or secret | Create a short-lived presigned download URL |
| `GET` | `/files/local/object` | Files | public | Serve a locally stored object through a signed, expiring URL |
| `GET` | `/focus-sessions` | Focus sessions | session or secret | List focus sessions visible to the caller |
| `POST` | `/focus-sessions` | Focus sessions | session or secret | Create a focus session |
| `DELETE` | `/focus-sessions/{id}` | Focus sessions | session or secret | Delete a focus session |
| `GET` | `/focus-sessions/{id}` | Focus sessions | session or secret | Fetch one focus session |
| `PATCH` | `/focus-sessions/{id}` | Focus sessions | session or secret | Update a focus session |
| `GET` | `/focus-sessions/search` | Focus sessions | session or secret | Search focus sessions with filtered facets |
| `GET` | `/goals` | Goals | session or secret | List goals visible to the caller |
| `POST` | `/goals` | Goals | session or secret | Create a goal |
| `DELETE` | `/goals/{id}` | Goals | session or secret | Delete a goal |
| `GET` | `/goals/{id}` | Goals | session or secret | Fetch one goal |
| `PATCH` | `/goals/{id}` | Goals | session or secret | Update a goal |
| `GET` | `/goals/search` | Goals | session or secret | Search goals with filtered facets |
| `POST` | `/habit-analytics/habits/{id}/track` | Habit Analytics | session or secret | Log, increment, decrement/undo or skip a habit on a date and recalculate streaks |
| `GET` | `/habit-analytics/matrix` | Habit Analytics | session or secret | Return grouped habits, completion logs and daily well-being snapshots for a date window |
| `GET` | `/habit-analytics/wellbeing/summary` | Habit Analytics | session or secret | Compute Mood, Energy, Stress and Most Common Emotions analytics across all 11 timeframes |
| `POST` | `/habit-analytics/wellbeing/upsert` | Habit Analytics | session or secret | Create or update the single daily unified Mood, Energy, Stress and Emotions snapshot |
| `GET` | `/habit-groups` | Habit groups | session or secret | List habit groups visible to the caller |
| `POST` | `/habit-groups` | Habit groups | session or secret | Create a habit group |
| `DELETE` | `/habit-groups/{id}` | Habit groups | session or secret | Delete a habit group |
| `GET` | `/habit-groups/{id}` | Habit groups | session or secret | Fetch one habit group |
| `PATCH` | `/habit-groups/{id}` | Habit groups | session or secret | Update a habit group |
| `GET` | `/habit-groups/search` | Habit groups | session or secret | Search habit groups with filtered facets |
| `GET` | `/habit-logs` | Habit logs | session or secret | List habit logs visible to the caller |
| `POST` | `/habit-logs` | Habit logs | session or secret | Create a habit log |
| `DELETE` | `/habit-logs/{id}` | Habit logs | session or secret | Delete a habit log |
| `GET` | `/habit-logs/{id}` | Habit logs | session or secret | Fetch one habit log |
| `PATCH` | `/habit-logs/{id}` | Habit logs | session or secret | Update a habit log |
| `GET` | `/habit-logs/search` | Habit logs | session or secret | Search habit logs with filtered facets |
| `GET` | `/habits` | Habits | session or secret | List habits visible to the caller |
| `POST` | `/habits` | Habits | session or secret | Create a habit |
| `DELETE` | `/habits/{id}` | Habits | session or secret | Delete a habit |
| `GET` | `/habits/{id}` | Habits | session or secret | Fetch one habit |
| `PATCH` | `/habits/{id}` | Habits | session or secret | Update a habit |
| `GET` | `/habits/search` | Habits | session or secret | Search habits with filtered facets |
| `GET` | `/health/live` | Platform | public | Liveness probe |
| `GET` | `/health/ready` | Platform | public | Readiness probe with dependency states |
| `POST` | `/integrations/ingest/contacts` | Integrations | session or secret | One-way push a personal CRM contact using a personal access token |
| `POST` | `/integrations/ingest/habits` | Integrations | session or secret | One-way push a habit log entry by Habit ID via Shortcuts, Zapier or API |
| `POST` | `/integrations/ingest/journal` | Integrations | session or secret | One-way push a journal entry using a personal access token |
| `POST` | `/integrations/ingest/notes` | Integrations | session or secret | One-way push a note using a personal access token |
| `POST` | `/integrations/ingest/tasks` | Integrations | session or secret | One-way push a task via Zapier, Apple Shortcuts, bookmarklet or API with source/sourceId deduplication |
| `GET` | `/integrations/ingest/vault-key` | Integrations | session or secret | Fetch only the account Curve25519 public key so external automations can encrypt payloads before pushing |
| `POST` | `/integrations/tokens` | Integrations | session or secret | Create a personal one-way ingest access token; the raw token is returned once and only its SHA-256 hash is stored |
| `POST` | `/integrations/tokens/{id}/revoke` | Integrations | session or secret | Revoke an existing personal access token |
| `GET` | `/journal-entries` | Journal entries | session or secret | List journal entries visible to the caller |
| `POST` | `/journal-entries` | Journal entries | session or secret | Create a journal entry |
| `DELETE` | `/journal-entries/{id}` | Journal entries | session or secret | Delete a journal entry |
| `GET` | `/journal-entries/{id}` | Journal entries | session or secret | Fetch one journal entry |
| `PATCH` | `/journal-entries/{id}` | Journal entries | session or secret | Update a journal entry |
| `GET` | `/journal-entries/search` | Journal entries | session or secret | Search journal entries with filtered facets |
| `POST` | `/journal-insights/entries/today` | Journal Insights | session or secret | Open today or a backfilled date entry, auto-applying the default journal template and returning synced mood |
| `GET` | `/journal-insights/memories` | Journal Insights | session or secret | List Happy Memories filtered optionally by year with synced mood score |
| `GET` | `/journal-insights/stats` | Journal Insights | session or secret | Return lifetime journaling telemetry, streak and month/memory archive indexes |
| `GET` | `/journal-templates` | Journal templates | session or secret | List journal templates visible to the caller |
| `POST` | `/journal-templates` | Journal templates | session or secret | Create a journal template |
| `DELETE` | `/journal-templates/{id}` | Journal templates | session or secret | Delete a journal template |
| `GET` | `/journal-templates/{id}` | Journal templates | session or secret | Fetch one journal template |
| `PATCH` | `/journal-templates/{id}` | Journal templates | session or secret | Update a journal template |
| `GET` | `/journal-templates/search` | Journal templates | session or secret | Search journal templates with filtered facets |
| `GET` | `/notebooks` | Notebooks | session or secret | List notebooks visible to the caller |
| `POST` | `/notebooks` | Notebooks | session or secret | Create a notebook |
| `DELETE` | `/notebooks/{id}` | Notebooks | session or secret | Delete a notebook |
| `GET` | `/notebooks/{id}` | Notebooks | session or secret | Fetch one notebook |
| `PATCH` | `/notebooks/{id}` | Notebooks | session or secret | Update a notebook |
| `GET` | `/notebooks/search` | Notebooks | session or secret | Search notebooks with filtered facets |
| `GET` | `/notes` | Notes | session or secret | List notes visible to the caller |
| `POST` | `/notes` | Notes | session or secret | Create a note |
| `DELETE` | `/notes/{id}` | Notes | session or secret | Delete a note |
| `GET` | `/notes/{id}` | Notes | session or secret | Fetch one note |
| `PATCH` | `/notes/{id}` | Notes | session or secret | Update a note |
| `GET` | `/notes/search` | Notes | session or secret | Search notes with filtered facets |
| `GET` | `/openapi.json` | Platform | public | OpenAPI document generated at build time |
| `GET` | `/public-notes` | Public notes | session or secret | List public notes visible to the caller |
| `POST` | `/public-notes` | Public notes | session or secret | Create a public note |
| `DELETE` | `/public-notes/{id}` | Public notes | session or secret | Delete a public note |
| `GET` | `/public-notes/{id}` | Public notes | session or secret | Fetch one public note |
| `PATCH` | `/public-notes/{id}` | Public notes | session or secret | Update a public note |
| `GET` | `/public-notes/search` | Public notes | session or secret | Search public notes with filtered facets |
| `GET` | `/quick-notes` | Quick notes | session or secret | List quick notes visible to the caller |
| `POST` | `/quick-notes` | Quick notes | session or secret | Create a quick note |
| `DELETE` | `/quick-notes/{id}` | Quick notes | session or secret | Delete a quick note |
| `GET` | `/quick-notes/{id}` | Quick notes | session or secret | Fetch one quick note |
| `PATCH` | `/quick-notes/{id}` | Quick notes | session or secret | Update a quick note |
| `POST` | `/shared-notes/{id}/revoke` | Shared Notes | session or secret | Revoke an active public note share link |
| `GET` | `/shared-notes/{slug}` | Shared Notes | session or secret | Read a single active non-expired public note by its unlisted slug without enumerating shares |
| `POST` | `/shared-notes/from-template` | Shared Notes | session or secret | Instantiate a new note from a saved note template |
| `POST` | `/shared-notes/publish` | Shared Notes | session or secret | Publish a read-only unlisted public snapshot of an owned note with a random slug |
| `GET` | `/swagger` | Platform | public | Interactive Swagger UI API reference |
| `GET` | `/sync-changes` | Sync changes | session or secret | List sync changes visible to the caller |
| `POST` | `/sync-changes` | Sync changes | session or secret | Create a sync change |
| `DELETE` | `/sync-changes/{id}` | Sync changes | session or secret | Delete a sync change |
| `GET` | `/sync-changes/{id}` | Sync changes | session or secret | Fetch one sync change |
| `PATCH` | `/sync-changes/{id}` | Sync changes | session or secret | Update a sync change |
| `GET` | `/sync-changes/search` | Sync changes | session or secret | Search sync changes with filtered facets |
| `GET` | `/sync-devices` | Sync devices | session or secret | List sync devices visible to the caller |
| `POST` | `/sync-devices` | Sync devices | session or secret | Create a sync device |
| `DELETE` | `/sync-devices/{id}` | Sync devices | session or secret | Delete a sync device |
| `GET` | `/sync-devices/{id}` | Sync devices | session or secret | Fetch one sync device |
| `PATCH` | `/sync-devices/{id}` | Sync devices | session or secret | Update a sync device |
| `GET` | `/sync-devices/search` | Sync devices | session or secret | Search sync devices with filtered facets |
| `GET` | `/task-subtasks` | Task subtasks | session or secret | List task subtasks visible to the caller |
| `POST` | `/task-subtasks` | Task subtasks | session or secret | Create a task subtask |
| `DELETE` | `/task-subtasks/{id}` | Task subtasks | session or secret | Delete a task subtask |
| `GET` | `/task-subtasks/{id}` | Task subtasks | session or secret | Fetch one task subtask |
| `PATCH` | `/task-subtasks/{id}` | Task subtasks | session or secret | Update a task subtask |
| `GET` | `/task-subtasks/search` | Task subtasks | session or secret | Search task subtasks with filtered facets |
| `POST` | `/task-workflows/areas/{id}/switch-workflow` | Task Workflows | session or secret | Non-destructively switch an area between all six prioritization workflows |
| `POST` | `/task-workflows/focus/{id}/cancel` | Task Workflows | session or secret | Cancel a running or paused focus timer |
| `POST` | `/task-workflows/focus/{id}/complete` | Task Workflows | session or secret | Mark a focus timer completed |
| `POST` | `/task-workflows/focus/start` | Task Workflows | session or secret | Start a cloud-synced focus timer and cancel any previously running timer |
| `POST` | `/task-workflows/goals/{id}/delete` | Task Workflows | session or secret | Safely delete a goal by either unsetting the goal on remaining tasks or deleting them |
| `GET` | `/task-workflows/goals/{id}/progress` | Task Workflows | session or secret | Compute task completion progress for a goal |
| `GET` | `/task-workflows/logbook` | Task Workflows | session or secret | List completed tasks archive with total completion counter |
| `GET` | `/task-workflows/next` | Task Workflows | session or secret | Cross-area Next to work on overview capping flat Priority Lists |
| `GET` | `/task-workflows/prioritized` | Task Workflows | session or secret | List tasks ranked by the Age plus Priority engine with WIP warning status |
| `POST` | `/task-workflows/surface-due` | Task Workflows | session or secret | Surface deferred tasks whose scheduled date has arrived and reset their age |
| `POST` | `/task-workflows/tasks/{id}/complete` | Task Workflows | session or secret | Mark a task completed or reopen it and sync active focus timers and time blocks |
| `POST` | `/task-workflows/tasks/{id}/defer` | Task Workflows | session or secret | Defer a task to Later until a scheduled future date |
| `POST` | `/task-workflows/tasks/{id}/duplicate` | Task Workflows | session or secret | Duplicate a task and all nested subtasks atomically |
| `GET` | `/tasks` | Tasks | session or secret | List tasks visible to the caller |
| `POST` | `/tasks` | Tasks | session or secret | Create a task |
| `DELETE` | `/tasks/{id}` | Tasks | session or secret | Delete a task |
| `GET` | `/tasks/{id}` | Tasks | session or secret | Fetch one task |
| `PATCH` | `/tasks/{id}` | Tasks | session or secret | Update a task |
| `GET` | `/tasks/search` | Tasks | session or secret | Search tasks with filtered facets |
| `GET` | `/time-blocks` | Time blocks | session or secret | List time blocks visible to the caller |
| `POST` | `/time-blocks` | Time blocks | session or secret | Create a time block |
| `DELETE` | `/time-blocks/{id}` | Time blocks | session or secret | Delete a time block |
| `GET` | `/time-blocks/{id}` | Time blocks | session or secret | Fetch one time block |
| `PATCH` | `/time-blocks/{id}` | Time blocks | session or secret | Update a time block |
| `GET` | `/time-blocks/search` | Time blocks | session or secret | Search time blocks with filtered facets |
| `GET` | `/user-preferences` | User preferences | session or secret | List user preferences visible to the caller |
| `POST` | `/user-preferences` | User preferences | session or secret | Create a user preference |
| `DELETE` | `/user-preferences/{id}` | User preferences | session or secret | Delete a user preference |
| `GET` | `/user-preferences/{id}` | User preferences | session or secret | Fetch one user preference |
| `PATCH` | `/user-preferences/{id}` | User preferences | session or secret | Update a user preference |
| `GET` | `/user-vaults` | User vaults | session or secret | List user vaults visible to the caller |
| `POST` | `/user-vaults` | User vaults | session or secret | Create a user vault |
| `DELETE` | `/user-vaults/{id}` | User vaults | session or secret | Delete a user vault |
| `GET` | `/user-vaults/{id}` | User vaults | session or secret | Fetch one user vault |
| `PATCH` | `/user-vaults/{id}` | User vaults | session or secret | Update a user vault |
| `POST` | `/webhooks/plunk/{event}` | Email webhooks | session or secret | Receive a Plunk workflow webhook; only email.delivery marks a message delivered |
| `GET` | `/wellbeing-checkins` | Wellbeing checkins | session or secret | List wellbeing checkins visible to the caller |
| `POST` | `/wellbeing-checkins` | Wellbeing checkins | session or secret | Create a wellbeing checkin |
| `DELETE` | `/wellbeing-checkins/{id}` | Wellbeing checkins | session or secret | Delete a wellbeing checkin |
| `GET` | `/wellbeing-checkins/{id}` | Wellbeing checkins | session or secret | Fetch one wellbeing checkin |
| `PATCH` | `/wellbeing-checkins/{id}` | Wellbeing checkins | session or secret | Update a wellbeing checkin |
| `GET` | `/wellbeing-checkins/search` | Wellbeing checkins | session or secret | Search wellbeing checkins with filtered facets |
| `GET` | `/workspace-sync/export` | Workspace Sync | session or secret | Export a complete user-scoped JSON backup archive with sensitive hashes redacted |
| `GET` | `/workspace-sync/overview` | Workspace Sync | session or secret | Return top-bar badge counts, vault status and active cloud-synced focus timer |
| `GET` | `/workspace-sync/pull` | Workspace Sync | session or secret | Pull encrypted sync deltas newer than the supplied version cursor |
| `POST` | `/workspace-sync/push` | Workspace Sync | session or secret | Append opaque encrypted CRDT or delta changes with monotonic per-user version numbers |
| `GET` | `/workspace-sync/search` | Workspace Sync | session or secret | Cross-module global search across tasks, goals, notes, journal entries, habits and contacts |
| `POST` | `/workspace-sync/vault/reset` | Workspace Sync | session or secret | Permanently wipe unreadable encrypted domain records and reset the user vault |

Successful JSON responses are wrapped as `{ "data": ... }`. Errors use `{ "error": { "code", "message", "retryable", "requestId", "details?" } }`.
