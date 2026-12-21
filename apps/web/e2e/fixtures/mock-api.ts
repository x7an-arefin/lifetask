import type { Page } from '@playwright/test';

const today = new Date().toISOString().slice(0, 10);
const yearMonth = today.slice(0, 7);
const year = today.slice(0, 4);
const nowMs = Date.now();
const dayMs = 86_400_000;

const mockAreas = [
  {
    id: 'area-personal',
    name: 'Personal Life',
    description: 'Home, health, errands, and life administration.',
    color: 'blue',
    workflow: 'now_later',
    defaultSection: 'now',
    wipLimit: 5,
    showBadgeCount: true,
    isInbox: false,
    isArchived: false,
    sortOrder: 0
  },
  {
    id: 'area-work',
    name: 'Work & Engineering',
    description: 'Architecture, shipping LifeTask, and team collaboration.',
    color: 'purple',
    workflow: 'kanban',
    defaultSection: 'next',
    wipLimit: 4,
    showBadgeCount: true,
    isInbox: false,
    isArchived: false,
    sortOrder: 1
  },
  {
    id: 'area-learning',
    name: 'Education',
    description: 'Reading, research papers, and skill building.',
    color: 'cyan',
    workflow: 'must_should_want',
    defaultSection: 'must',
    wipLimit: null,
    showBadgeCount: true,
    isInbox: false,
    isArchived: false,
    sortOrder: 2
  }
];

const mockGoals = [
  {
    id: 'goal-social',
    areaId: 'area-personal',
    title: 'Be more social',
    description: 'Plan weekly dinners and reconnect with close friends.',
    color: 'pink',
    dueDate: '2026-12-31',
    status: 'active',
    sortOrder: 0
  },
  {
    id: 'goal-v1',
    areaId: 'area-work',
    title: 'Ship LifeTask v1.0',
    description: 'Complete local-first sync, E2EE recovery kit, and E2E suite.',
    color: 'blue',
    dueDate: '2027-01-15',
    status: 'active',
    sortOrder: 1
  }
];

const mockTasks = [
  {
    id: 'task-1',
    areaId: 'area-personal',
    goalId: 'goal-social',
    title: 'Draft architecture RFC for local sync',
    description: 'Define encrypted SQLite delta schema and conflict resolution.',
    status: 'now',
    motivation: 'must',
    eisenhowerQuadrant: 'do_now',
    plannedDate: today,
    priority: 40,
    urgencyScore: 95,
    estimateMinutes: 45,
    progressPercent: 40,
    scheduledDate: null,
    justCameUp: false,
    isPinned: true,
    isCompleted: false,
    completedAt: null
  },
  {
    id: 'task-2',
    areaId: 'area-personal',
    goalId: 'goal-social',
    title: 'Book Friday dinner with Maya and Alex',
    description: 'Check neighborhood spots with quiet seating.',
    status: 'now',
    motivation: 'should',
    eisenhowerQuadrant: 'do_later',
    plannedDate: today,
    priority: 20,
    urgencyScore: 70,
    estimateMinutes: 15,
    progressPercent: 0,
    scheduledDate: null,
    justCameUp: false,
    isPinned: false,
    isCompleted: false,
    completedAt: null
  },
  {
    id: 'task-3',
    areaId: 'area-personal',
    goalId: null,
    title: 'Organize winter coat closet',
    description: 'Donate unused jackets and label storage bins.',
    status: 'later',
    motivation: 'want',
    eisenhowerQuadrant: 'avoid',
    plannedDate: null,
    priority: -10,
    urgencyScore: 15,
    estimateMinutes: 30,
    progressPercent: 0,
    scheduledDate: null,
    justCameUp: false,
    isPinned: false,
    isCompleted: false,
    completedAt: null
  }
];

const mockCompletedTasks = [
  {
    id: 'task-done-1',
    areaId: 'area-personal',
    goalId: 'goal-social',
    title: 'Morning walk and sunlight check-in',
    description: '',
    status: 'completed',
    priority: 10,
    urgencyScore: 10,
    estimateMinutes: 20,
    progressPercent: 100,
    isPinned: false,
    isCompleted: true,
    completedAt: nowMs - 3600_000
  },
  {
    id: 'task-done-2',
    areaId: 'area-work',
    goalId: 'goal-v1',
    title: 'Audit zero-knowledge NaCl key derivation flow',
    description: '',
    status: 'completed',
    priority: 50,
    urgencyScore: 50,
    estimateMinutes: 60,
    progressPercent: 100,
    isPinned: false,
    isCompleted: true,
    completedAt: nowMs - dayMs
  }
];

const mockSubtasks = [
  { id: 'sub-1', taskId: 'task-1', title: 'Define SQLite tables', isCompleted: true, sortOrder: 0 },
  { id: 'sub-2', taskId: 'task-1', title: 'Benchmark XSalsa20 overhead', isCompleted: false, sortOrder: 1 }
];

const mockDates = Array.from({ length: 7 }, (_, idx) => {
  const d = new Date(nowMs - (6 - idx) * dayMs);
  return d.toISOString().slice(0, 10);
});

const mockHabitGroups = [
  {
    id: 'grp-healthy',
    name: 'HEALTHY LIFESTYLE',
    habits: [
      {
        id: 'hab-1',
        groupId: 'grp-healthy',
        name: 'Wake up early',
        description: 'Out of bed before 7:30am',
        color: 'orange',
        period: 'daily',
        trackingMode: 'once',
        targetCount: 1,
        polarity: 'positive',
        scheduledTime: '07:30',
        timeNeededMinutes: 15,
        currentStreak: 6,
        recordStreak: 14,
        logsByDate: Object.fromEntries(
          mockDates.slice(0, 6).map((d) => [d, { count: 1, status: 'completed' }])
        )
      },
      {
        id: 'hab-2',
        groupId: 'grp-healthy',
        name: 'Hydrate (glasses)',
        description: 'Drink 6 glasses of water',
        color: 'cyan',
        period: 'daily',
        trackingMode: 'many_times',
        targetCount: 6,
        polarity: 'positive',
        scheduledTime: null,
        timeNeededMinutes: null,
        currentStreak: 4,
        recordStreak: 9,
        logsByDate: Object.fromEntries(
          mockDates.slice(2, 7).map((d, i) => [d, { count: 4 + (i % 3), status: 'completed' }])
        )
      }
    ]
  },
  {
    id: 'grp-evening',
    name: 'EVENING ROUTINE',
    habits: [
      {
        id: 'hab-3',
        groupId: 'grp-evening',
        name: 'Track mood and energy level',
        description: 'Single calm end-of-day check-in',
        color: 'red',
        period: 'daily',
        trackingMode: 'once',
        targetCount: 1,
        polarity: 'positive',
        scheduledTime: '21:00',
        timeNeededMinutes: 10,
        currentStreak: 5,
        recordStreak: 12,
        logsByDate: Object.fromEntries(
          mockDates.slice(1, 6).map((d) => [d, { count: 1, status: 'completed' }])
        )
      }
    ]
  }
];

const mockNotebooks = [
  { id: 'nb-arch', name: 'Architecture', color: 'blue', isPinLocked: false },
  { id: 'nb-personal', name: 'Personal Vault', color: 'purple', isPinLocked: true }
];

const mockNotes = [
  {
    id: 'note-1',
    notebookId: 'nb-arch',
    title: 'Q4 Architecture Notes',
    content: '# Local-First Sync\n\n- [x] Finalize sync schema\n- [ ] Benchmark encryption overhead\n\nAll payloads remain end-to-end encrypted with NaCl.',
    tagsJson: JSON.stringify(['architecture', 'sync']),
    isPinned: true,
    isTemplate: false,
    wordCount: 22,
    updatedAt: nowMs - 1800_000
  },
  {
    id: 'note-2',
    notebookId: 'nb-arch',
    title: 'Weekly 1:1 Agenda Template',
    content: '## Wins this week\n\n## Blockers & Focus\n\n## Next Milestones',
    tagsJson: JSON.stringify(['template', 'meetings']),
    isPinned: false,
    isTemplate: true,
    wordCount: 11,
    updatedAt: nowMs - 86_400_000
  }
];

const mockJournalEntries = [
  {
    id: 'jr-1',
    entryDate: today,
    yearMonth,
    year,
    title: 'Steady momentum',
    content: 'Finished the new 3-column LifeTask shell and kept time blocks realistic without overcommitting.',
    isHappyMemory: true,
    happyMemoryExcerpt: 'Finished the new 3-column LifeTask shell with calm focus.',
    wordCount: 14
  },
  {
    id: 'jr-2',
    entryDate: mockDates[4],
    yearMonth,
    year,
    title: 'Evening walk',
    content: 'Took a long walk after work without checking notifications. Felt noticeably calmer.',
    isHappyMemory: false,
    happyMemoryExcerpt: '',
    wordCount: 13
  }
];

const mockContacts = [
  {
    id: 'con-1',
    firstName: 'Maya',
    lastName: 'Lin',
    category: 'family',
    intention: 'want_to_improve',
    reconnectCadence: 'Every week',
    lastConnectedAt: nowMs - 16 * dayMs,
    nextReconnectAt: nowMs - 9 * dayMs,
    birthday: '1995-05-14',
    avatarColor: 'pink',
    customFieldsJson: JSON.stringify({
      'Coffee Order': 'Iced oat latte',
      'Gift Idea': 'Ceramic pour-over'
    })
  },
  {
    id: 'con-2',
    firstName: 'Alex',
    lastName: 'Rivera',
    category: 'close_friends',
    intention: 'stay_in_touch',
    reconnectCadence: 'Every month',
    lastConnectedAt: nowMs - 5 * dayMs,
    nextReconnectAt: nowMs + 25 * dayMs,
    birthday: '1993-11-02',
    avatarColor: 'cyan',
    customFieldsJson: JSON.stringify({
      City: 'Seattle'
    })
  }
];

/**
- @author arefin
- @description Intercepts all LifeTask API routes with realistic seeded data for deterministic E2E screenshots
*/
export async function setupMockApi(page: Page): Promise<void> {
  const envelope = (data: unknown, status = 200) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ data })
  });

  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'document') {
      return route.continue();
    }
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();

    if (path === '/user-vaults') return route.fulfill(envelope({ items: [] }));
    if (path.startsWith('/api/auth/get-session')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: { id: 'user-1', email: 'arefin@lifetask.app', name: 'Arefin' } })
      });
    }
    if (path === '/workspace-sync/overview') {
      return route.fulfill(
        envelope({
          today,
          pendingHabitsCount: 2,
          overdueRelationshipsCount: 1,
          justCameUpTasksCount: 1,
          vaultConfigured: false,
          activeFocusSession: {
            id: 'focus-1',
            taskId: 'task-1',
            endsAt: Date.now() + 24 * 60 * 1000,
            durationMinutes: 25
          }
        })
      );
    }
    if (path === '/workspace-sync/search') {
      return route.fulfill(
        envelope({
          query: url.searchParams.get('q') ?? 'sync',
          tasks: [{ id: 'task-1', areaId: 'area-personal', title: 'Draft architecture RFC for local sync', status: 'now', isCompleted: false }],
          goals: [],
          notes: [{ id: 'note-1', notebookId: 'nb-arch', title: 'Q4 Architecture Notes', isTemplate: false }],
          journalEntries: [],
          habits: [],
          contacts: [{ id: 'con-1', firstName: 'Maya', lastName: 'Lin', category: 'family' }]
        })
      );
    }
    if (path === '/tasks' && method === 'GET') {
      return route.fulfill(envelope({ items: mockTasks }));
    }
    if (path.startsWith('/tasks/') && method === 'GET') {
      const id = path.slice('/tasks/'.length);
      const match = mockTasks.find((item) => item.id === id) ?? mockTasks[0];
      return route.fulfill(envelope(match));
    }
    if (path === '/areas' && method === 'GET') {
      return route.fulfill(envelope({ items: mockAreas }));
    }
    if (path === '/goals' && method === 'GET') {
      return route.fulfill(envelope({ items: mockGoals }));
    }
    if (path.startsWith('/task-workflows/goals/') && path.endsWith('/progress')) {
      return route.fulfill(envelope({ totalTasks: 5, completedTasks: 3, progressPercent: 60 }));
    }
    if (path === '/task-workflows/prioritized') {
      return route.fulfill(
        envelope({
          items: mockTasks,
          wipWarning: false,
          wipLimit: 5,
          activeCount: 2,
          justCameUpCount: 1
        })
      );
    }
    if (path === '/task-workflows/next') {
      return route.fulfill(
        envelope({
          today,
          justCameUp: [mockTasks[0]],
          areas: [
            {
              areaId: 'area-personal',
              areaName: 'Personal Life',
              workflow: 'now_later',
              color: 'blue',
              tasks: [mockTasks[0], mockTasks[1]]
            },
            {
              areaId: 'area-work',
              areaName: 'Work & Engineering',
              workflow: 'kanban',
              color: 'purple',
              tasks: [mockTasks[0]]
            }
          ]
        })
      );
    }
    if (path === '/task-workflows/logbook') {
      return route.fulfill(envelope({ items: mockCompletedTasks }));
    }
    if (path === '/task-subtasks' && method === 'GET') {
      return route.fulfill(envelope({ items: mockSubtasks }));
    }
    if (path === '/daily-planner/day') {
      const startAt = new Date();
      startAt.setHours(10, 0, 0, 0);
      const endAt = new Date();
      endAt.setHours(10, 45, 0, 0);
      return route.fulfill(
        envelope({
          date: today,
          events: [
            {
              id: 'evt-1',
              connectionId: 'cal-1',
              title: 'Architecture Sync Call',
              startAt: startAt.getTime(),
              endAt: endAt.getTime(),
              isAllDay: false,
              videoProvider: 'meet',
              videoJoinUrl: 'https://meet.example.com/arch',
              meetingNoteId: null,
              isEncrypted: false
            }
          ],
          timeBlocks: [
            {
              id: 'tb-1',
              title: 'Draft architecture RFC for local sync',
              blockDate: today,
              startMinute: 840,
              durationMinutes: 60,
              itemType: 'task',
              color: 'blue',
              status: 'scheduled'
            }
          ],
          nextHabit: {
            id: 'hab-1',
            name: 'Wake up early',
            color: 'orange',
            scheduledTime: '07:30'
          },
          pendingHabitsCount: 2
        })
      );
    }
    if (path === '/habit-analytics/matrix') {
      return route.fulfill(
        envelope({
          groups: mockHabitGroups.map((group) => ({
            ...group,
            groupId: group.id,
            habits: group.habits.map((habit) => ({
              ...habit,
              logs: Object.entries(habit.logsByDate).map(([logDate, log]) => ({ logDate, ...log }))
            }))
          })),
          wellbeing: mockDates.map((d, i) => ({
            id: `wb-${i}`,
            checkinDate: d,
            moodScore: 3 + (i % 3),
            energyScore: 3 + ((i + 1) % 3),
            stressScore: 2,
            emotionsJson: JSON.stringify(['Calm', 'Focused'])
          }))
        })
      );
    }
    if (path === '/habit-analytics/wellbeing/summary') {
      return route.fulfill(
        envelope({
          mood: { currentAverage: 4.2, deltaPercent: 8 },
          energy: { currentAverage: 3.9, deltaPercent: 5 },
          stress: { currentAverage: 2.1, deltaPercent: -12 },
          currentSeries: mockDates.map((d, i) => ({
            date: d,
            mood: 3.4 + (i % 3) * 0.6,
            energy: 3.2 + ((i + 1) % 3) * 0.5,
            stress: 2.4 - (i % 2) * 0.4
          })),
          previousSeries: mockDates.map((d, i) => ({
            date: d,
            mood: 3.1 + (i % 2) * 0.4,
            energy: 3.0 + (i % 2) * 0.4,
            stress: 2.8
          })),
          mostCommonEmotions: [
            { slug: 'Calm', count: 9 },
            { slug: 'Focused', count: 7 },
            { slug: 'Grateful', count: 5 }
          ]
        })
      );
    }
    if (path === '/wellbeing-checkins' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: mockDates.map((d, i) => ({
            id: `wb-${i}`,
            checkinDate: d,
            moodScore: 3 + (i % 3),
            energyScore: 3 + ((i + 1) % 3),
            stressScore: 2,
            emotionsJson: JSON.stringify(i % 2 === 0 ? ['Calm', 'Focused'] : ['Grateful']),
            note: i === mockDates.length - 1 ? 'Maintained calm steady energy across deep work blocks.' : null
          }))
        })
      );
    }
    if (path === '/sync-devices' && method === 'GET') {
      return route.fulfill(envelope({ items: [{ id: 'dev-1', deviceName: 'Desktop Browser', platform: 'Web' }] }));
    }
    if (path === '/notebooks' && method === 'GET') {
      return route.fulfill(envelope({ items: mockNotebooks }));
    }
    if (path === '/notes' && method === 'GET') {
      return route.fulfill(envelope({ items: mockNotes }));
    }
    if (path === '/journal-entries' && method === 'GET') {
      return route.fulfill(envelope({ items: mockJournalEntries }));
    }
    if (path === '/journal-insights/stats') {
      return route.fulfill(
        envelope({
          totalEntries: 24,
          totalMemories: 7,
          currentStreak: 6,
          monthsJournaling: 4
        })
      );
    }
    if (path === '/journal-insights/memories') {
      return route.fulfill(envelope({ items: mockJournalEntries.filter((e) => e.isHappyMemory) }));
    }
    if (path === '/journal-templates' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'tpl-1',
              name: 'Evening Shutdown',
              content: '1. What are you grateful for today?\n2. What is one happy memory to keep?',
              isDefault: true
            }
          ]
        })
      );
    }
    if (path === '/contacts' && method === 'GET') {
      return route.fulfill(envelope({ items: mockContacts }));
    }
    if (path === '/contact-memories' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'cm-1',
              contactId: 'con-1',
              content: 'Caught up over coffee and planned winter family trip.',
              memoryDate: mockDates[3]
            }
          ]
        })
      );
    }
    if (path === '/quick-notes' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'qn-1',
              content: 'Remember to pick up espresso beans and review local-first sync benchmarks.',
              revision: 3
            }
          ]
        })
      );
    }
    if (path === '/access-tokens' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'tok-1',
              name: 'Zapier Gmail Sync',
              tokenPrefix: 'lt_live_9a2f',
              lastUsedAt: nowMs - 7200_000,
              createdAt: nowMs - 14 * dayMs
            }
          ]
        })
      );
    }
    if (path === '/user-preferences' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'pref-1',
              appearance: 'dark',
              defaultTaskTimeBlockMinutes: 60,
              defaultFocusMinutes: 25,
              wipLimit: 5,
              highlightNextUrgent: true,
              showAreaBadges: true,
              timerBellEnabled: true,
              extractTaskLinks: true,
              dimSidebarWhenIdle: true,
              habitGridDensity: 'comfortable',
              moodTimeframe: 'last_30_days',
              journalPinLocked: false,
              contactsPinLocked: false,
              syncMode: 'cloud',
              timezone: 'UTC'
            }
          ]
        })
      );
    }
    if (path === '/calendar-connections' && method === 'GET') {
      return route.fulfill(
        envelope({
          items: [
            {
              id: 'cal-1',
              provider: 'ics',
              displayName: 'Personal Calendar',
              calendarUrl: 'https://calendar.example.com/feed.ics',
              isEnabled: true,
              syncMode: 'manual'
            }
          ]
        })
      );
    }
    if (method !== 'GET') {
      return route.fulfill(envelope({ ok: true, id: 'mock-created-id' }));
    }

    return route.continue();
  });
}
