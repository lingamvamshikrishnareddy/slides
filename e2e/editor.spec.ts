import fs from 'node:fs/promises';
import { test, expect } from '@playwright/test';

test.describe('Deckforge Core Editor E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads editor shell with initial slide and title', async ({ page }) => {
    await expect(page.getByText('Deckforge', { exact: true })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Slide filmstrip' })).toBeVisible();
    const canvas = page.getByRole('main', { name: 'Slide canvas' });
    await expect(canvas).toBeVisible();
    await expect(canvas.getByText('Welcome to Deckforge')).toBeVisible();
  });

  test('adds, duplicates, and deletes slides in the filmstrip', async ({ page }) => {
    const filmstrip = page.getByRole('complementary', { name: 'Slide filmstrip' });

    // Add slide
    const addSlideBtn = filmstrip.getByRole('button', { name: 'New Slide' });
    await addSlideBtn.click();
    await expect(page.getByText('Slides (2)')).toBeVisible();

    // Duplicate slide
    const duplicateBtn = filmstrip.getByTitle('Duplicate Slide').first();
    await duplicateBtn.click({ force: true });
    await expect(page.getByText('Slides (3)')).toBeVisible();

    // Delete slide
    const deleteBtn = filmstrip.getByTitle('Delete Slide').last();
    await deleteBtn.click({ force: true });
    await expect(page.getByText('Slides (2)')).toBeVisible();
  });

  test('inserts text and shape elements and tests undo/redo', async ({ page }) => {
    const canvas = page.getByRole('main', { name: 'Slide canvas' });

    // Insert Rectangle
    const rectBtn = page.getByRole('button', { name: 'Rectangle' });
    await rectBtn.click();

    // Verify Rectangle inserted on canvas
    await expect(canvas.locator('[data-element-type="shape"]')).toBeVisible();

    // Undo insertion
    const undoBtn = page.getByTitle('Undo (Ctrl+Z)');
    await undoBtn.click();

    // Verify rectangle is removed after undo
    await expect(canvas.locator('[data-element-type="shape"]')).toHaveCount(0);

    // Redo insertion
    const redoBtn = page.getByTitle('Redo (Ctrl+Y or Ctrl+Shift+Z)');
    await redoBtn.click();

    // Verify rectangle is back
    await expect(canvas.locator('[data-element-type="shape"]')).toBeVisible();
  });

  test('exports valid PowerPoint (.pptx), PDF (.pdf), PNG zip, and .deck from File menu and top-right quick actions', async ({
    page
  }) => {
    // Top-right quick actions: Primary PPTX download
    const pptxQuickBtn = page.getByRole('button', { name: 'Download PowerPoint (.pptx)' });
    await expect(pptxQuickBtn).toBeVisible();

    const [pptxDownload] = await Promise.all([
      page.waitForEvent('download'),
      pptxQuickBtn.click()
    ]);
    expect(pptxDownload.suggestedFilename()).toMatch(/\.pptx$/);
    const pptxPath = await pptxDownload.path();
    expect(pptxPath).toBeTruthy();
    const pptxBytes = await fs.readFile(pptxPath!);
    expect(pptxBytes.byteLength).toBeGreaterThan(5000);
    // OOXML ZIP magic header 'PK'
    expect(pptxBytes[0]).toBe(0x50);
    expect(pptxBytes[1]).toBe(0x4b);

    // File menu actions
    await page.getByRole('button', { name: /File/i }).click();
    await expect(page.getByRole('menuitem', { name: 'Open / Import .pptx...' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Download PowerPoint (.pptx)' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Download PDF (.pdf)' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Export as Images (.png zip)' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Save .deck Project' })).toBeVisible();

    // 1-click PDF download
    const [pdfDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menuitem', { name: 'Download PDF (.pdf)' }).click()
    ]);
    expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);
    const pdfPath = await pdfDownload.path();
    expect(pdfPath).toBeTruthy();
    const pdfBytes = await fs.readFile(pdfPath!);
    expect(pdfBytes.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    // Top-right split button dropdown -> PNG zip
    await page.getByRole('button', { name: 'More export options' }).click();
    const [pngZipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menuitem', { name: 'Export as Images (.png zip)' }).click()
    ]);
    expect(pngZipDownload.suggestedFilename()).toMatch(/-images\.zip$/);

    // File menu -> Save .deck Project
    await page.getByRole('button', { name: /File/i }).click();
    const [deckDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menuitem', { name: 'Save .deck Project' }).click()
    ]);
    expect(deckDownload.suggestedFilename()).toMatch(/\.deck$/);
  });

  test('saves edited text, title, and speaker notes across click-outside and page reload', async ({
    page
  }) => {
    const canvas = page.getByRole('main', { name: 'Slide canvas' });

    // Edit presentation title
    const titleInput = page.getByRole('textbox', { name: 'Presentation title' });
    await titleInput.fill('Q4 Board Deck');

    // Double-click the Title text box on canvas and type new text
    const titleOverlay = page.locator('[data-testid^="overlay-element-"]').first();
    await titleOverlay.dblclick();
    const textEditor = page.getByRole('textbox', { name: 'Edit slide text' });
    await expect(textEditor).toBeVisible();
    await textEditor.fill('Quarterly Business Review');

    // Click empty corner of canvas stage (tests click-outside commit!)
    await page.mouse.click(20, 20);
    await expect(canvas.getByText('Quarterly Business Review')).toBeVisible();

    // Enter speaker notes
    await page.getByRole('button', { name: 'Notes', exact: true }).click();
    const notesBox = page.getByRole('textbox', { name: 'Speaker notes' });
    await notesBox.fill('Highlight Q4 revenue growth');

    // Allow debounced autosave and reload page
    await page.waitForTimeout(300);
    await page.reload();

    // Verify everything survived reload
    await expect(page.getByRole('textbox', { name: 'Presentation title' })).toHaveValue(
      'Q4 Board Deck'
    );
    await expect(
      page.getByRole('main', { name: 'Slide canvas' }).getByText('Quarterly Business Review')
    ).toBeVisible();
    await page.getByRole('button', { name: 'Notes', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Speaker notes' })).toHaveValue(
      'Highlight Q4 revenue growth'
    );
  });
});
