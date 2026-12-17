import type { Locator, Page } from '@playwright/test';

/**
 * The app's dropdown (`SelectMenu`, WP23-563 design alignment): a button named
 * "<label>: <selected option>" that opens a listbox named "<label>" of options. It replaced the
 * native `<select>` for every widget's time period, comparison and table filter.
 */
export class SelectMenuComponent {
  readonly button: Locator;
  readonly listbox: Locator;

  /** `scope` is the widget root (or any container that holds only this dropdown's button). */
  constructor(
    page: Page,
    scope: Locator,
    private readonly label: string,
  ) {
    this.button = scope.getByRole('button', { name: new RegExp(`^${escapeRegExp(label)}: `) });
    this.listbox = page.getByRole('listbox', { name: label, exact: true });
  }

  option(optionLabel: string): Locator {
    return this.listbox.getByRole('option', { name: optionLabel, exact: true });
  }

  /** Opens the menu and clicks the option with this visible label. */
  async choose(optionLabel: string): Promise<void> {
    if ((await this.button.getAttribute('aria-expanded')) !== 'true') await this.button.click();
    await this.option(optionLabel).click();
  }

  /** The selected option's label, read from the button's accessible name. */
  async readSelected(): Promise<string> {
    const name = (await this.button.getAttribute('aria-label')) ?? '';
    return name.slice(`${this.label}: `.length);
  }

  /** Every option's label, in order (opens the menu, then closes it with Escape). */
  async readOptions(): Promise<string[]> {
    await this.button.click();
    const options = (await this.listbox.getByRole('option').allTextContents()).map((text) =>
      text.trim(),
    );
    await this.listbox.press('Escape');
    return options;
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
