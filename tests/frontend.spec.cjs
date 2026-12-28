const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload();
});

test('app loads all nine navigation sections without runtime errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.reload();
  const labels = await page.locator('#navigation button').allTextContents();
  expect(labels).toEqual([
    'Dashboard', 'My Skills', 'Learning Resources', 'Study Planner',
    'Practice & Exams', 'Notebook', 'Analytics', 'AI Tutor', 'Settings'
  ]);
  for (const label of labels) {
    await page.getByRole('button', { name: label, exact: true }).click();
    await expect(page.locator('main')).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('creates a skill, generates roadmap tasks, and preserves them after reload', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  await page.locator('#name').fill('Browser Test Skill');
  await page.locator('#add button').click();
  const project = page.locator('#projects article').filter({ hasText: 'Browser Test Skill' });
  await expect(project).toBeVisible();
  await project.getByText('Roadmap, resources and notebook').click();
  await project.getByPlaceholder('What do you want to achieve?').fill('Build a small project');
  await project.getByRole('button', { name: 'Generate roadmap' }).click();
  await expect(project.locator('.task')).toHaveCount(9, { timeout: 5000 });
  await page.reload();
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  await expect(page.locator('#projects')).toContainText('Browser Test Skill');
  await expect(page.locator('#projects .task')).toHaveCount(9);
  expect(errors).toEqual([]);
});

test('settings theme change applies and survives a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.locator('#localPreferences select').nth(2).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('tolerates incomplete optional metadata and resets an invalid saved exam draft', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    localStorage.setItem('skillhub-v1', JSON.stringify({
      schemaVersion: 1,
      budget: 180,
      projects: [{
        id: 'compatibility-skill',
        name: 'Compatibility skill',
        priority: 'Unexpected priority',
        target: '',
        tasks: [{
          name: 'C: Setup and syntax',
          done: false,
          roadmapMeta: { level: 'Foundation', estimatedMinutes: 30, objective: 'Learn basics', completion: 'Practice' },
          completionHistory: [null],
          generatedNotes: [null],
          exam: { length: 1 },
          examDraft: { chosen: 'invalid draft' }
        }],
        notes: '',
        summary: '',
        minutes: 0,
        resources: []
      }]
    }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Notebook', exact: true }).click();
  await page.getByRole('button', { name: 'Practice & Exams', exact: true }).click();
  await page.locator('#workspace summary').filter({ hasText: 'Compatibility skill' }).click();
  await page.locator('#workspace summary').filter({ hasText: 'C: Setup and syntax' }).click();
  await page.locator('#workspace summary').filter({ hasText: 'Topic test' }).click();
  const start = page.locator('#workspace').getByRole('button', { name: 'Start / retake test' });
  await expect(start).toBeVisible();
  await start.click();
  await expect(page.locator('#workspace')).toContainText('Question 1 of');
  expect(errors).toEqual([]);
});

test('service worker serves the app after the network goes offline', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page).toHaveTitle('Skill Hub');
  await expect(page.locator('#navigation button')).toHaveCount(9);
});
