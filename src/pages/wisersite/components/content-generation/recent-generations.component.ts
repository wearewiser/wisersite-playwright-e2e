import type { Locator, Page } from '@playwright/test';
import {
  CONTENT_GENERATION_COPY,
  CONTENT_GENERATION_SECTIONS,
} from '../../../../constants/wisersite/content-generation.constants';
import type {
  RecentGenerationColumn,
  RecentGenerationRow,
  SortDirection,
} from '../../../../types/wisersite/content-generation.types';
import { parseLocaleCount } from '../../../../utils/format/locale-number';
import { sectionCard } from '../../../../utils/dom/widget-card';
import { snapshotTableBodyRows } from '../../../../utils/playwright/table-snapshot';

/** "Recent Generations" (WP23-286): sortable table, "Showing n of N", View more, View action. */
export class RecentGenerationsComponent {
  readonly heading: Locator;
  readonly root: Locator;
  readonly table: Locator;
  readonly bodyRows: Locator;
  readonly viewMoreButton: Locator;
  /** "Showing 10 of N generations" (WP23-286 AC 3). */
  readonly showingCount: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', {
      level: 2,
      name: CONTENT_GENERATION_SECTIONS.recent,
      exact: true,
    });
    this.root = sectionCard(this.heading);
    this.table = this.root.getByRole('table');
    this.bodyRows = this.table.locator('tbody tr');
    this.showingCount = this.root.getByText(CONTENT_GENERATION_COPY.showingCount);
    this.viewMoreButton = this.root.getByRole('button', {
      name: CONTENT_GENERATION_COPY.viewMore,
      exact: true,
    });
  }

  columnHeader(column: RecentGenerationColumn): Locator {
    return this.table.getByRole('columnheader', { name: column, exact: true });
  }

  /** The row's View action (its title, as a button "View <title>"). */
  viewButton(title: string): Locator {
    return this.table.getByRole('button', { name: `View ${title}`, exact: true });
  }

  async readRows(): Promise<RecentGenerationRow[]> {
    const rows = await snapshotTableBodyRows(this.table);
    return rows.map(({ cells }) => ({
      title: cells[0] ?? '',
      type: cells[1] ?? '',
      tone: cells[2] ?? '',
      words: parseLocaleCount(cells[3] ?? ''),
      date: cells[4] ?? '',
    }));
  }

  /** The top row without Words, or null when the table is empty. */
  async readTopRow(): Promise<Omit<RecentGenerationRow, 'words'> | null> {
    const [first] = await this.readRows();
    if (!first) return null;
    return { title: first.title, type: first.type, tone: first.tone, date: first.date };
  }

  /** The top row's title, type and tone (no Words or Date), or null when the table is empty. */
  async readTopRowSummary(): Promise<Pick<RecentGenerationRow, 'title' | 'type' | 'tone'> | null> {
    const top = await this.readTopRow();
    return top && { title: top.title, type: top.type, tone: top.tone };
  }

  /** "Showing 10 of 117 generations" → { shown: 10, total: 117 }. */
  async readShowingCount(): Promise<{ shown: number; total: number }> {
    const match = (await this.showingCount.innerText())
      .trim()
      .match(CONTENT_GENERATION_COPY.showingCount);
    return { shown: Number(match?.[1] ?? NaN), total: Number(match?.[2] ?? NaN) };
  }

  async readSortDirection(column: RecentGenerationColumn): Promise<SortDirection> {
    return ((await this.columnHeader(column).getAttribute('aria-sort')) ?? 'none') as SortDirection;
  }

  /** Clicks the column's sort button once. */
  async sortBy(column: RecentGenerationColumn): Promise<void> {
    await this.columnHeader(column).getByRole('button', { name: column, exact: true }).click();
  }

  async viewMore(): Promise<void> {
    await this.viewMoreButton.click();
  }

  /** Opens the first row with this title. */
  async openPreview(title: string): Promise<void> {
    await this.viewButton(title).first().click();
  }
}
