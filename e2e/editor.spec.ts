import { test, expect } from '@playwright/test';

test.describe('Deckforge Core Editor E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads editor shell with initial slide and title', async ({ page }) => {
    await expect(page.getByText('Deckforge')).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Slide filmstrip' })).toBeVisible();
    await expect(page.getByRole('main', { name: 'Slide canvas' })).toBeVisible();
    await expect(page.getByText('Welcome to Deckforge')).toBeVisible();
  });

  test('adds, duplicates, and deletes slides in the filmstrip', async ({ page }) => {
    // Add slide
    const addSlideBtn = page.getByRole('button', { name: 'Slide', exact: false });
    await addSlideBtn.click();
    await expect(page.getByText('Slides (2)')).toBeVisible();

    // Duplicate slide
    const duplicateBtn = page.getByTitle('Duplicate').first();
    await duplicateBtn.click({ force: true });
    await expect(page.getByText('Slides (3)')).toBeVisible();

    // Delete slide
    const deleteBtn = page.getByTitle('Delete').last();
    await deleteBtn.click({ force: true });
    await expect(page.getByText('Slides (2)')).toBeVisible();
  });

  test('inserts text and shape elements and tests undo/redo', async ({ page }) => {
    // Insert Rectangle
    const rectBtn = page.getByRole('button', { name: 'Rectangle' });
    await rectBtn.click();

    // Verify Rectangle inserted
    await expect(page.locator('[data-element-type="shape"]')).toBeVisible();

    // Undo insertion
    const undoBtn = page.getByTitle('Undo (Ctrl+Z)');
    await undoBtn.click();

    // Verify rectangle is removed after undo
    await expect(page.locator('[data-element-type="shape"]')).toHaveCount(0);

    // Redo insertion
    const redoBtn = page.getByTitle('Redo (Ctrl+Y)');
    await redoBtn.click();

    // Verify rectangle is back
    await expect(page.locator('[data-element-type="shape"]')).toBeVisible();
  });
});
