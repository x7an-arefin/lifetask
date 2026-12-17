import { expect, test } from '@playwright/test';

// Screenshots are intentional artifacts for the manual verification guide.
test('sign-in view renders and supports sign-up mode', async ({ page }) => {
  await page.goto('/signin');
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/sign-in.png', fullPage: true });

  await page.getByRole('button', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'A fresh start.' })).toBeVisible();
  await expect(page.getByLabel('Your name')).toBeVisible();
  await expect(page.getByLabel('Password')).toHaveAttribute('minlength', '12');
  await page.screenshot({ path: 'test-results/screenshots/sign-up.png', fullPage: true });
});

test('invalid sign-in reports API failure without losing entered email', async ({ page }) => {
  await page.route('**/api/auth/sign-in/email', async (route) => {
    await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ message: 'Invalid email or password.' }) });
  });
  await page.goto('/signin');
  await page.getByLabel('Email address').fill('test@example.com');
  await page.getByLabel('Password').fill('incorrect-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  await expect(page.getByLabel('Email address')).toHaveValue('test@example.com');
  await page.screenshot({ path: 'test-results/screenshots/sign-in-error.png', fullPage: true });
});

test('protected workspace redirects unauthenticated visitors to sign-in', async ({ page }) => {
  await page.route('**/api/auth/get-session', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(null) });
  });
  await page.goto('/tasks');
  await expect(page).toHaveURL(/\/signin$/);
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.screenshot({ path: 'test-results/screenshots/protected-route-redirect.png', fullPage: true });
});
