import type { Locator, Page } from '@playwright/test';
import {
  CONTENT_GENERATION_COPY,
  CONTENT_GENERATION_SECTIONS,
} from '../../../../constants/wisersite/content-generation.constants';
import { sectionCard } from '../../../../utils/dom/widget-card';

/** "Generated Output" (WP23-108 AC 6, 7, 10): the result, its status line, Copy, Edit brief. */
export class GeneratedOutputComponent {
  readonly heading: Locator;
  readonly root: Locator;
  /** The panel's one paragraph: the generated text, or its status line before / while loading. */
  readonly body: Locator;
  readonly copyButton: Locator;
  readonly editBriefButton: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', {
      level: 2,
      name: CONTENT_GENERATION_SECTIONS.output,
      exact: true,
    });
    this.root = sectionCard(this.heading);
    this.body = this.root.getByRole('paragraph');
    this.copyButton = this.root.getByRole('button', { name: /^(Copy|Copied)$/ });
    this.editBriefButton = this.root.getByRole('button', {
      name: CONTENT_GENERATION_COPY.editBrief,
      exact: true,
    });
  }

  /** The panel text exactly as shown (line breaks kept). */
  async readBody(): Promise<string> {
    return (await this.body.innerText()).trim();
  }

  /** Everything the panel shows, header included (to check nothing like a grade is there). */
  async readAllText(): Promise<string> {
    return this.root.innerText();
  }

  async copy(): Promise<void> {
    await this.copyButton.click();
  }

  async editBrief(): Promise<void> {
    await this.editBriefButton.click();
  }
}
