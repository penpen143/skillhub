const { test, expect } = require('@playwright/test');

test('published Skill Hub loads, creates a roadmap, and persists it', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const response = await page.goto('https://penpen143.github.io/skillhub/', { waitUntil: 'domcontentloaded' });
  expect(response && response.status()).toBe(200);
  await expect(page).toHaveTitle('Skill Hub');
  const labels = await page.locator('#navigation button').allTextContents();
  expect(labels).toContain('Dashboard');
  expect(labels).toContain('My Skills');
  expect(labels).toContain('AI Tutor');

  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  await page.locator('#name').fill('Live Deployment Smoke Test');
  await page.locator('#add button').click();
  const project = page.locator('#projects article').filter({ hasText: 'Live Deployment Smoke Test' });
  await project.getByText('Roadmap, resources and notebook').click();
  await project.getByPlaceholder('What do you want to achieve?').fill('Build a small project');
  await project.getByRole('button', { name: 'Generate roadmap' }).click();
  await expect(project.locator('.task')).toHaveCount(9);
  await page.reload();
  await page.getByRole('button', { name: 'My Skills', exact: true }).click();
  await expect(page.locator('#projects')).toContainText('Live Deployment Smoke Test');
  expect(errors).toEqual([]);
});
