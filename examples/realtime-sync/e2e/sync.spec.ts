import { test, expect } from '@playwright/test';

test.describe('collaborative textarea', () => {
  test('syncs typed text between two browser contexts', async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();

    try {
      const pageA = await contextA.newPage();
      const pageB = await contextB.newPage();

      await pageA.goto('/');
      await pageB.goto('/');

      const textareaA = pageA.locator('textarea');
      const textareaB = pageB.locator('textarea');

      await expect(textareaA).toBeVisible();
      await expect(textareaB).toBeVisible();

      await expect(pageA.getByText('Online')).toBeVisible();
      await expect(pageB.getByText('Online')).toBeVisible();

      await textareaA.click();
      await textareaA.pressSequentially('Hello E2E', { delay: 40 });

      await expect(textareaB).toHaveValue('Hello E2E');
    } finally {
      await contextA.close();
      await contextB.close();
    }
  });
});
