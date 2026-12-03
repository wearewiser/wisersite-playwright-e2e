import type { Locator, Page } from '@playwright/test';
import { CONTENT_GENERATION_COPY } from '../../../../constants/wisersite/content-generation.constants';
import type { GenerationPreview } from '../../../../types/wisersite/content-generation.types';

/** The preview dialog a Recent Generations row's View action opens (WP23-286 AC 6). */
export class GenerationPreviewComponent {
  readonly dialog: Locator;
  readonly title: Locator;
  readonly closeButton: Locator;

  constructor(page: Page) {
    this.dialog = page.getByRole('dialog');
    this.title = this.dialog.getByRole('heading', { level: 2 });
    this.closeButton = this.dialog
      .getByRole('button', { name: CONTENT_GENERATION_COPY.closePreview, exact: true })
      .first();
  }

  /**
   * The dialog's title and the generated text's blocks (headings, paragraphs, list items), in
   * order. The "PREVIEW" eyebrow and the Type / Tone / Words / Date list are left out.
   */
  async read(): Promise<GenerationPreview> {
    const title = (await this.title.innerText()).trim();
    const bodyTexts = await this.dialog.evaluate((dialog) =>
      Array.from(dialog.querySelectorAll('h3, h4, h5, p, li'))
        .filter((element) => !element.closest('dl'))
        .filter((element) => !(element.tagName === 'LI' && element.querySelector('p')))
        .map((element) => (element.textContent ?? '').trim())
        .filter((text) => text && text !== 'PREVIEW'),
    );
    return { title, bodyTexts };
  }

  async close(): Promise<void> {
    await this.closeButton.click();
  }
}
