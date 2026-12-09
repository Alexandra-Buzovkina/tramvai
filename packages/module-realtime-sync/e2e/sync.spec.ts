import { test, expect } from '@playwright/test';

test('syncs a changed value between two browser contexts', async ({ browser, baseURL }) => {
  const contextA = await browser.newContext();
  const contextB = await browser.newContext();

  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  const url = ${baseURL}/test-page.html?ws=ws://127.0.0.1:8081&store=counter&namespace=e2e;
  await Promise.all([pageA.goto(url), pageB.goto(url)]);

  await expect(pageA.getByTestId('status')).toHaveText('connected');
  await expect(pageB.getByTestId('status')).toHaveText('connected');

  await pageA.getByTestId('input').fill('42');
  await pageA.getByTestId('apply').click();

  await expect(pageA.getByTestId('value')).toHaveText('42');
  await expect(pageB.getByTestId('value')).toHaveText('42');

  // Reverse direction to ensure bidirectional sync works too.
  await pageB.getByTestId('input').fill('7');
  await pageB.getByTestId('apply').click();

  await expect(pageB.getByTestId('value')).toHaveText('7');
  await expect(pageA.getByTestId('value')).toHaveText('7');

  await contextA.close();
  await contextB.close();
});
