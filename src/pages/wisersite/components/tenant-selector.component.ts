import type { Locator, Page } from '@playwright/test';

/**
 * Payload's multi-tenant selector at the top of every admin page. It has no accessible name, so
 * it is found by Payload's own stable `tenant-selector` class (not a hashed CSS-module class), in
 * the page header (the collapsed sidebar holds a second copy).
 */
export class TenantSelector {
  readonly root: Locator;
  readonly input: Locator;
  readonly selectedValue: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByRole('banner').locator('.tenant-selector');
    this.input = this.root.getByRole('combobox');
    this.selectedValue = this.root.locator('.rs__single-value');
  }

  async readSelected(): Promise<string> {
    if (!(await this.selectedValue.isVisible())) return '';
    return (await this.selectedValue.innerText()).trim();
  }

  /** Picks `label` the way a user does: open the list, click the option. */
  async select(label: string): Promise<void> {
    await this.input.click();
    await this.page.getByRole('option', { name: label, exact: true }).click();
  }
}
