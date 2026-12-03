import type { Locator, Page } from '@playwright/test';
import {
  CONTENT_GENERATION_HEADING,
  CONTENT_GENERATION_PATH,
  CONTENT_TENANT,
  PAGE_LOAD_TIMEOUT_MS,
  TOV_COPY,
} from '../../constants/wisersite/content-generation.constants';
import { BasePage } from '../base.page';
import { BrandContextComponent } from './components/content-generation/brand-context.component';
import { ComposerComponent } from './components/content-generation/composer.component';
import { GeneratedOutputComponent } from './components/content-generation/generated-output.component';
import { GenerationPreviewComponent } from './components/content-generation/generation-preview.component';
import { RecentGenerationsComponent } from './components/content-generation/recent-generations.component';
import { TenantSelector } from './components/tenant-selector.component';

/**
 * Content → Generate (/ai-content/content-generation, epic WP23-73): composer, output, Recent
 * Generations and Brand Context, always as the Demo tenant.
 */
export class ContentGenerationPage extends BasePage {
  protected readonly path = CONTENT_GENERATION_PATH;

  readonly heading: Locator;
  readonly tenant: TenantSelector;
  readonly composer: ComposerComponent;
  readonly output: GeneratedOutputComponent;
  readonly recent: RecentGenerationsComponent;
  readonly preview: GenerationPreviewComponent;
  readonly brandContext: BrandContextComponent;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', {
      level: 1,
      name: CONTENT_GENERATION_HEADING,
      exact: true,
    });
    this.tenant = new TenantSelector(page);
    this.composer = new ComposerComponent(page);
    this.output = new GeneratedOutputComponent(page);
    this.recent = new RecentGenerationsComponent(page);
    this.preview = new GenerationPreviewComponent(page);
    this.brandContext = new BrandContextComponent(page);
  }

  /** Opens the page as the Demo tenant, switching tenant first when another one is selected. */
  override async goto(queryString = ''): Promise<void> {
    await super.goto(queryString);
    await this.heading.waitFor({ state: 'visible', timeout: PAGE_LOAD_TIMEOUT_MS });
    await this.tenant.selectedValue
      .waitFor({ state: 'visible', timeout: 10_000 })
      .catch(() => undefined);
    if ((await this.tenant.readSelected()) !== CONTENT_TENANT.label) {
      await this.tenant.select(CONTENT_TENANT.label);
      await this.page.waitForLoadState('load');
      await this.heading.waitFor({ state: 'visible', timeout: PAGE_LOAD_TIMEOUT_MS });
    }
  }

  async reload(): Promise<void> {
    await this.page.reload();
    await this.heading.waitFor({ state: 'visible', timeout: PAGE_LOAD_TIMEOUT_MS });
  }

  /**
   * Saves written guidelines the way a user does (type, Save) and waits for the answer: the
   * "Saved" confirmation or an error alert. Returns which one came.
   */
  async saveWrittenGuidelines(text: string, timeoutMs: number): Promise<'saved' | 'error'> {
    const saved = this.brandContext.textStatus(TOV_COPY.saved);
    const failed = this.brandContext.alerts.filter({ hasText: /\S/ });
    await this.brandContext.writeFreeText(text);
    await this.brandContext.saveFreeText();
    await saved.or(failed).first().waitFor({ state: 'visible', timeout: timeoutMs });
    return (await saved.isVisible()) ? 'saved' : 'error';
  }

  /** The URL fragment the page is at, e.g. "#brand-context". */
  currentHash(): string {
    return new URL(this.page.url()).hash;
  }

  /** The browser's time zone: dates on the page are the user's calendar dates. */
  async browserTimeZone(): Promise<string> {
    return this.page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  }

  /** What the clipboard holds (the context must grant clipboard-read). */
  async readClipboard(): Promise<string> {
    return this.page.evaluate(() => navigator.clipboard.readText());
  }
}
