import type { Locator, Page } from '@playwright/test';
import { CONTENT_HOME_CARD_HEADING } from '../../../../constants/wisersite/content-generation.constants';
import { widgetCard } from '../../../../utils/dom/widget-card';

/** The Content home page's Content Generation card (WP23-387 AC 1.3 / 2.3 / 3.3). */
export class ContentGenerationCardComponent {
  readonly heading: Locator;
  readonly root: Locator;
  /** The card's tone of voice line (term + definition). */
  readonly tovTerm: Locator;
  readonly tovDefinition: Locator;
  /** "Upload / Replace TOV guide": goes to Brand Context. */
  readonly tovLink: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', {
      level: 3,
      name: CONTENT_HOME_CARD_HEADING,
      exact: true,
    });
    this.root = widgetCard(this.heading);
    this.tovTerm = this.root.getByRole('term');
    this.tovDefinition = this.root.getByRole('definition');
    this.tovLink = this.root.getByRole('link', { name: /TOV guide/i });
  }

  /** The tone of voice line as one string, e.g. "TOV guide Manual TOV · saved 11 Nov 2026". */
  async readTovLine(): Promise<string> {
    const term = (await this.tovTerm.innerText()).trim();
    const definition = (await this.tovDefinition.innerText()).trim();
    return `${term} ${definition}`.replace(/\s+/g, ' ');
  }
}
