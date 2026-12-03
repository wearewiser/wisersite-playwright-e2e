import type { Page } from '@playwright/test';
import {
  CONTENT_HOME_PATH,
  PAGE_LOAD_TIMEOUT_MS,
} from '../../constants/wisersite/content-generation.constants';
import { BasePage } from '../base.page';
import { ContentGenerationCardComponent } from './components/content-home/content-generation-card.component';

/** The Content home page (/ai-content): feature cards, incl. Content Generation (WP23-387). */
export class ContentHomePage extends BasePage {
  protected readonly path = CONTENT_HOME_PATH;

  readonly contentGenerationCard: ContentGenerationCardComponent;

  constructor(page: Page) {
    super(page);
    this.contentGenerationCard = new ContentGenerationCardComponent(page);
  }

  override async goto(queryString = ''): Promise<void> {
    await super.goto(queryString);
    await this.contentGenerationCard.heading.waitFor({
      state: 'visible',
      timeout: PAGE_LOAD_TIMEOUT_MS,
    });
  }

  /** Follows the card's tone of voice link (to Brand Context). */
  async openTovLink(): Promise<void> {
    await this.contentGenerationCard.tovLink.click();
  }
}
