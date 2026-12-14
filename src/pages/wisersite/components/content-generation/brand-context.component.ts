import type { Locator, Page } from '@playwright/test';
import {
  CONTENT_GENERATION_SECTIONS,
  TOV_COPY,
} from '../../../../constants/wisersite/content-generation.constants';
import { sectionCard } from '../../../../utils/dom/widget-card';

/**
 * "Brand Context" (WP23-107, 334, 387): PDF upload with its file list and Save, and the written
 * guidelines box with its notice, word count and Save.
 */
export class BrandContextComponent {
  readonly heading: Locator;
  readonly root: Locator;
  /** The drop zone ("Upload tone of voice guides…"), a button that opens the file chooser. */
  readonly dropZone: Locator;
  readonly fileRows: Locator;
  readonly freeText: Locator;
  /** The PDF side: drop zone, file list and its Save footer (no textbox). */
  readonly pdfArea: Locator;
  /** The written-guidelines side: textbox, notice, count and its Save. */
  readonly textArea: Locator;
  readonly pdfSaveButton: Locator;
  readonly textSaveButton: Locator;
  readonly alerts: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', {
      level: 2,
      name: CONTENT_GENERATION_SECTIONS.brandContext,
      exact: true,
    });
    this.root = sectionCard(this.heading);
    this.dropZone = this.root.getByRole('button', { name: TOV_COPY.uploadDrop });
    this.fileRows = this.root.getByRole('listitem');
    this.freeText = this.root.getByRole('textbox', { name: TOV_COPY.freeTextBox });
    this.pdfArea = this.dropZone.locator('xpath=ancestor::*[not(.//textarea)][last()]');
    this.textArea = this.freeText.locator(
      `xpath=ancestor::*[.//button[normalize-space()="${TOV_COPY.save}"]][not(.//input[@type="file"])][last()]`,
    );
    this.pdfSaveButton = this.pdfArea.getByRole('button', { name: TOV_COPY.save, exact: true });
    this.textSaveButton = this.textArea.getByRole('button', { name: TOV_COPY.save, exact: true });
    this.alerts = this.root.getByRole('alert');
  }

  fileRow(fileName: string): Locator {
    return this.fileRows.filter({ hasText: fileName });
  }

  /** A file row's second line: size / date / status, or the reason it was refused. */
  async readFileRowDetail(fileName: string): Promise<string> {
    const lines = await this.fileRow(fileName).getByRole('paragraph').allInnerTexts();
    return (lines[1] ?? '').trim();
  }

  removeFileButton(fileName: string): Locator {
    return this.root.getByRole('button', { name: `Remove ${fileName}`, exact: true });
  }

  notice(text: string): Locator {
    return this.root.getByText(text, { exact: true });
  }

  /** Text inside the written-guidelines side (count, "Unsaved changes", "Saved", saved date). */
  textStatus(text: string | RegExp): Locator {
    return this.textArea.getByText(text, { exact: typeof text === 'string' });
  }

  /** Text inside the PDF side ("Not saved yet", "Ready — used in generation", "Saved"). */
  pdfStatus(text: string | RegExp): Locator {
    return this.pdfArea.getByText(text, { exact: typeof text === 'string' });
  }

  /** Chooses a file through the drop zone's file chooser, as a user picking a file does. */
  async uploadFile(filePath: string): Promise<void> {
    const chooser = this.page.waitForEvent('filechooser');
    await this.dropZone.click();
    await (await chooser).setFiles(filePath);
  }

  async savePdf(): Promise<void> {
    await this.pdfSaveButton.click();
  }

  async readFreeText(): Promise<string> {
    return this.freeText.inputValue();
  }

  async writeFreeText(text: string): Promise<void> {
    await this.freeText.fill(text);
  }

  async saveFreeText(): Promise<void> {
    await this.textSaveButton.click();
  }
}
