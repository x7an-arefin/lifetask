import { expect, test } from '@playwright/test';
import { setupMockApi } from './fixtures/mock-api';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 }
] as const;

for (const vp of VIEWPORTS) {
  test.describe(`LifeTask E2E & Screenshots (${vp.name})`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('captures all screens and CRUD sheets with populated data', async ({ page }) => {
      test.setTimeout(90_000);
      await setupMockApi(page);

      const snap = async (fileName: string) => {
        await page.waitForTimeout(250);
        await page.screenshot({
          path: `test-results/screenshots/${vp.name}/${fileName}.png`,
          fullPage: true
        });
      };

      await page.goto('/signin');
      await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
      await snap('01-signin');

      await page.goto('/today');
      await expect(page.getByText('Next to Work On Across Areas')).toBeVisible();
      if (vp.width >= 1024) {
        const sidebarInput = page.getByPlaceholder('Quick search modules...');
        await expect(sidebarInput).toBeVisible();
        await sidebarInput.fill('hab');
        await expect(page.locator('aside button', { hasText: 'Habits' })).toBeVisible();
        await page.getByRole('button', { name: 'Clear sidebar search' }).click();
        await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
        await expect(sidebarInput).not.toBeVisible();
        await snap('00b-today-full-width-collapsed');
        await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
        await expect(sidebarInput).toBeVisible();
      } else {
        const sidebarInput = page.getByPlaceholder('Quick search modules...');
        await expect(sidebarInput).not.toBeVisible();
        await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
        await expect(sidebarInput).toBeVisible();
        await snap('00b-sidebar-drawer');
        await page.getByRole('button', { name: 'Toggle navigation sidebar' }).click();
      }
      await snap('00-today');

      await page.goto('/tasks');
      await expect(page.getByRole('heading', { name: 'Personal Life' })).toBeVisible();
      await page.getByText('Draft architecture RFC for local sync', { exact: true }).click();
      await expect(page.getByText('Define SQLite tables')).toBeVisible();
      await page.getByRole('button', { name: 'Timeline' }).click();
      await expect(page.getByText("Today's Timeline")).toBeVisible();
      await snap('02-tasks-expanded-timeline');

      await page.getByRole('button', { name: 'Quick view task' }).first().click();
      await expect(page.getByText('Workflow & Focus Effort').or(page.getByText('Notes & Context'))).toBeVisible();
      await snap('02b-sheet-task-quick-view');
      await page.getByRole('button', { name: 'Close', exact: true }).click();

      await page.getByRole('button', { name: 'New Task' }).click();
      await expect(page.getByRole('heading', { name: 'Create Task' })).toBeVisible();
      await snap('03-sheet-task-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/logbook');
      await expect(page.getByText('2 completed tasks, keep it up!')).toBeVisible();
      await snap('04-logbook');

      await page.goto('/areas');
      await expect(page.getByRole('heading', { name: 'Areas of Life' })).toBeVisible();
      await expect(page.getByText('Work & Engineering')).toBeVisible();
      await snap('05-areas');

      await page.getByRole('button', { name: 'New Area' }).click();
      await expect(page.getByRole('heading', { name: 'Create Area of Life' })).toBeVisible();
      await snap('06-sheet-area-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/goals');
      await expect(page.getByRole('heading', { name: 'Goals' })).toBeVisible();
      await expect(page.getByText('Be more social')).toBeVisible();
      await snap('07-goals');

      await page.getByRole('button', { name: 'New Goal' }).click();
      await expect(page.getByRole('heading', { name: 'Create Goal' })).toBeVisible();
      await snap('08-sheet-goal-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/calendar');
      await expect(page.getByRole('heading', { name: 'Daily Calendar' })).toBeVisible();
      await snap('09-calendar');

      await page.getByRole('button', { name: 'New Block' }).click();
      await expect(page.getByRole('heading', { name: 'Schedule Time Block' })).toBeVisible();
      await snap('10-sheet-timeblock-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/quick-note');
      await expect(page.getByRole('heading', { name: 'Quick Note' })).toBeVisible();
      await snap('11-quick-note');

      await page.goto('/habits');
      await expect(page.getByRole('heading', { name: 'Habits & Mood' })).toBeVisible();
      await expect(page.getByText('Wake up early')).toBeVisible();
      await snap('12-habits');

      await page.getByRole('button', { name: 'New Habit' }).click();
      await expect(page.getByRole('heading', { name: 'Create Habit' })).toBeVisible();
      await snap('13-sheet-habit-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/mood');
      await expect(page.getByRole('heading', { name: 'Mood & Energy Analytics' })).toBeVisible();
      await snap('14-mood');

      await page.goto('/notes');
      await expect(page.getByRole('heading', { name: 'Notes', exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Q4 Architecture Notes' })).toBeVisible();
      await expect(page.getByText('Finalize sync schema', { exact: true })).toBeVisible();
      await snap('15-notes');

      await page.getByRole('button', { name: 'New Note' }).click();
      await expect(page.getByRole('heading', { name: 'Create Note' })).toBeVisible();
      await snap('16-sheet-note-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/notebooks');
      await expect(page.getByRole('heading', { name: 'Notebooks' })).toBeVisible();
      await snap('17-notebooks');

      await page.goto('/journal');
      await expect(page.getByRole('heading', { name: 'Journal', exact: true })).toBeVisible();
      await expect(page.getByText('Steady momentum')).toBeVisible();
      await expect(page.getByText('Browse Archive')).toBeVisible();
      await snap('18-journal');

      await page.getByRole('button', { name: 'New Entry' }).click();
      await expect(page.getByRole('heading', { name: 'New Journal Entry' })).toBeVisible();
      await snap('19-sheet-journal-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/journal/memories');
      await expect(page.getByRole('heading', { name: 'Moments Worth Keeping' })).toBeVisible();
      await snap('20-journal-memories');

      await page.goto('/journal/templates');
      await expect(page.getByRole('heading', { name: 'Journal Templates' })).toBeVisible();
      await snap('21-journal-templates');

      await page.goto('/people');
      await expect(page.getByRole('heading', { name: 'People & Relationships' })).toBeVisible();
      await expect(page.getByText('Reconnect Around:')).toBeVisible();
      await snap('22-people');

      await page.getByRole('button', { name: 'Add Person' }).click();
      await expect(page.getByRole('heading', { name: 'Add Person' })).toBeVisible();
      await snap('23-sheet-person-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/integrations');
      await expect(page.getByRole('heading', { name: 'Integrations & Portability' })).toBeVisible();
      await expect(page.getByText('Zapier Gmail Sync')).toBeVisible();
      await snap('24-integrations');

      await page.getByRole('button', { name: 'Create Access Token' }).click();
      await expect(page.getByRole('heading', { name: 'Create Access Token' })).toBeVisible();
      await snap('25-sheet-token-create');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.goto('/settings');
      await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
      await expect(page.getByText('Workspace Preferences')).toBeVisible();
      await snap('26-settings');

      await page.getByRole('button', { name: 'Log daily mood (M)' }).or(page.locator('button[title="Log daily mood (M)"]')).click();
      await expect(page.getByRole('heading', { name: 'Daily Mood & Well-Being' })).toBeVisible();
      await page.getByRole('radio', { name: /Overwhelmed/i }).click();
      await page.getByRole('button', { name: /Irritable/i }).click();
      await page.getByText('High Pressure / Overwhelmed').scrollIntoViewIfNeeded();
      await snap('27-sheet-global-mood');
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();

      await page.locator('button[title="Quick Note scratchpad"]').click();
      await expect(page.getByRole('heading', { name: 'Quick Note' })).toBeVisible();
      await snap('28-sheet-global-quick-note');
      await page.getByRole('button', { name: 'Done' }).click();

      await page.locator('button[title="Global Search (Ctrl+K)"]').click();
      await expect(page.getByPlaceholder('Search tasks, notes, people, or jump to a view...')).toBeVisible();
      await page.getByPlaceholder('Search tasks, notes, people, or jump to a view...').fill('sync');
      await expect(page.getByText('Q4 Architecture Notes').first()).toBeVisible();
      await snap('29-sheet-global-search');
    });
  });
}
