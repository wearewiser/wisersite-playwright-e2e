import type { Locator, Page } from '@playwright/test';
import {
  CONTENT_GENERATION_COPY,
  CONTENT_GENERATION_SECTIONS,
  TOV_COPY,
} from '../../../../constants/wisersite/content-generation.constants';
import type { ToneOfVoiceBarReading } from '../../../../types/wisersite/content-generation.types';

/**
 * "What are we writing today?" (WP23-108): title, brief, Type and Tone of Voice pills, the
 * tone of voice bar and Generate, inside the "Content generation" region.
 */
export class ComposerComponent {
  readonly root: Locator;
  readonly title: Locator;
  readonly brief: Locator;
  readonly typeGroup: Locator;
  readonly toneGroup: Locator;
  /** "Generate", or "Generating…" while a request runs. */
  readonly generateButton: Locator;
  /** The tone of voice bar beside Generate (WP23-387 AC 1.2 / 2.2 / 3.2). */
  readonly tovBar: Locator;
  readonly uploadGuideLink: Locator;
  /** The title's error, shown when Generate is pressed without one (WP23-108 AC 4.1). */
  readonly titleAlert: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('region', {
      name: CONTENT_GENERATION_SECTIONS.composerRegion,
      exact: true,
    });
    this.title = this.root.getByRole('textbox', { name: 'Title', exact: true });
    this.brief = this.root.getByRole('textbox', { name: 'Ask me anything', exact: true });
    this.typeGroup = this.root.getByRole('group', { name: 'Type', exact: true });
    this.toneGroup = this.root.getByRole('group', { name: 'Tone of Voice', exact: true });
    this.generateButton = this.root.getByRole('button', {
      name: new RegExp(
        `^(${CONTENT_GENERATION_COPY.generate}|${CONTENT_GENERATION_COPY.generating})$`,
      ),
    });
    this.tovBar = this.root.getByRole('status').filter({ hasText: /^TOV Guide/ });
    this.uploadGuideLink = this.tovBar.getByRole('link', {
      name: TOV_COPY.uploadGuideLink,
      exact: true,
    });
    this.titleAlert = this.root.getByRole('alert').filter({
      hasText: CONTENT_GENERATION_COPY.titleMissing,
    });
  }

  typePill(label: string): Locator {
    return this.typeGroup.getByRole('button', { name: label, exact: true });
  }

  tonePill(label: string): Locator {
    return this.toneGroup.getByRole('button', { name: label, exact: true });
  }

  /** The brief's helper line, by its wording (e.g. "Add at least 1 more word…"). */
  briefMessage(text: RegExp): Locator {
    return this.root.getByText(text);
  }

  /** Labels of the pressed pills in a group (should always be exactly one, AC 3). */
  async readPressed(group: Locator): Promise<string[]> {
    const pressed = group.locator('[aria-pressed="true"]');
    return (await pressed.allInnerTexts()).map((text) => text.trim());
  }

  async readPillLabels(group: Locator): Promise<string[]> {
    return (await group.getByRole('button').allInnerTexts()).map((text) => text.trim());
  }

  async fill(title: string, brief: string): Promise<void> {
    await this.title.fill(title);
    await this.brief.fill(brief);
  }

  async selectType(label: string): Promise<void> {
    await this.typePill(label).click();
  }

  async selectTone(label: string): Promise<void> {
    await this.tonePill(label).click();
  }

  async generate(): Promise<void> {
    await this.generateButton.click();
  }

  /** The bar's two lines: heading ("TOV Guide — …") and detail (may be empty). */
  async readTovBar(): Promise<ToneOfVoiceBarReading> {
    const lines = (await this.tovBar.getByRole('paragraph').allInnerTexts()).map((line) =>
      line.replace(/\s+/g, ' ').trim(),
    );
    return { heading: lines[0] ?? '', detail: lines.slice(1).join(' ') };
  }
}
