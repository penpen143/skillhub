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
  await page.getByLabel('Theme').selectOption('dark');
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

test('generates, validates and persists an AI course without replacing roadmap progress', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  await page.locator('#name').fill('Course Builder Test');
  await page.locator('#add button').click();
  const project = page.locator('#projects article').filter({ hasText: 'Course Builder Test' });
  await project.getByText('Roadmap, resources and notebook').click();
  await project.getByRole('button', { name: 'Generate roadmap' }).click();
  await project.locator('summary').filter({ hasText: /\d+% \(/ }).click();
  await project.locator('.task input[type="checkbox"]').first().check();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('AI connection mode').selectOption('worker');
  await page.getByLabel('Skill Hub AI backend URL').fill('https://worker.test');
  await page.getByLabel('Skill Hub AI access token').fill('test-session-token');
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  const modules = Array.from({ length: 4 }, (_, i) => ({
    title: 'Module ' + (i + 1),
    objective: 'Demonstrate objective ' + (i + 1),
    topics: ['Concept A', 'Concept B'],
    practice: 'Complete a practical task',
    estimatedMinutes: 60
  }));
  await page.route('https://worker.test/api/study', async route => {
    const request = route.request().postDataJSON();
    expect(request.mode).toBe('course');
    expect(request.skill).toBe('Course Builder Test');
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      mode: 'course', model: 'test-model', content: '{}',
      course: { title: 'Generated Course Test', description: 'A test course', level: 'Beginner', modules }
    }) });
  });
  const courseProject = page.locator('#projects article').filter({ hasText: 'Course Builder Test' });
  if (!(await courseProject.getByRole('button', { name: 'Generate complete AI course' }).isVisible())) await courseProject.getByText('Roadmap, resources and notebook').click();
  await courseProject.locator('summary').filter({ hasText: 'Complete course manual' }).click();
  await courseProject.getByRole('button', { name: 'Generate complete AI course' }).click();
  await expect(courseProject).toContainText('Course generated and saved locally.');
  await expect(courseProject).toContainText('Generated Course Test');
  await page.reload();
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  const reloaded = page.locator('#projects article').filter({ hasText: 'Course Builder Test' });
  await reloaded.getByText('Roadmap, resources and notebook').click();
  await reloaded.locator('summary').filter({ hasText: /\d+% \(/ }).click();
  await expect(reloaded).toContainText('Generated Course Test');
  await expect(reloaded.locator('.task')).toHaveCount(9);
  await expect(reloaded.locator('.task input[type="checkbox"]').first()).toBeChecked();
  await reloaded.locator('summary').filter({ hasText: 'Complete course manual' }).click();
  await reloaded.locator('summary').filter({ hasText: 'Generated Course Test' }).click();
  page.once('dialog', d => d.accept());
  await reloaded.getByRole('button', { name: 'Add course topics to roadmap' }).click();
  await expect(reloaded.locator('.task')).toHaveCount(21);
  await page.reload();
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  const afterApply = page.locator('#projects article').filter({ hasText: 'Course Builder Test' });
  await afterApply.getByText('Roadmap, resources and notebook').click();
  await afterApply.locator('summary').filter({ hasText: /\d+% \(/ }).click();
  await expect(afterApply.locator('.task')).toHaveCount(21);
  await expect(afterApply.locator('.task input[type="checkbox"]').first()).toBeChecked();
  await afterApply.locator('summary').filter({ hasText: 'Complete course manual' }).click();
  await afterApply.locator('summary').filter({ hasText: 'Generated Course Test' }).click();
  await afterApply.getByRole('button', { name: 'Add course topics to roadmap' }).click();
  await expect(afterApply.locator('.task')).toHaveCount(21);
  expect(errors).toEqual([]);
});

test('local AI mode is the default and stores only a loopback endpoint', async ({ page }) => {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByLabel('AI connection mode')).toHaveValue('local');
  await expect(page.getByLabel('Local AI endpoint')).toHaveValue('http://127.0.0.1:8080/v1');
  await expect(page.getByLabel('Skill Hub AI access token')).toHaveCount(0);
  await page.getByLabel('Local AI endpoint').fill('http://localhost:8080/v1');
  await page.getByLabel('Local AI endpoint').press('Tab');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('skillhub-local-ai-endpoint'))).toBe('http://localhost:8080/v1');
  await page.getByLabel('AI connection mode').selectOption('worker');
  await expect(page.getByLabel('Skill Hub AI access token')).toBeVisible();
  await page.getByLabel('AI connection mode').selectOption('local');
  await expect(page.getByLabel('Skill Hub AI access token')).toHaveCount(0);
});
