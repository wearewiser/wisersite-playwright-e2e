import type { Locator, Page } from '@playwright/test';
import { widgetCard } from '../../../../utils/dom/widget-card';
import { optionLabel } from '../../../../utils/wisersite/option-label';
import { SelectMenuComponent } from '../select-menu.component';
import {
  COMPARISON_MONTH_COLUMN,
  HIRES_TREND_COMPARISONS,
  NO_DATA_MESSAGE,
  WIDGET_HEADINGS,
  WIDGET_TIME_PERIODS,
} from '../../../../constants/wisersite/source-to-hire.constants';
import type {
  HiresByMonthTable,
  HiresTrendComparisonValue,
  WidgetPresetValue,
} from '../../../../types/wisersite/source-to-hire.types';
import { parseLocaleCount } from '../../../../utils/format/locale-number';
import { snapshotTableBodyRows } from '../../../../utils/playwright/table-snapshot';
import { parseMonthLabel } from '../../../../utils/wisersite/date-format';

/**
 * "Hires Trend by Source" (WP23-158): a line chart with its own "Comparison" and "Time period"
 * dropdowns, an interactive legend, a hover tooltip, and a screen-reader table (one column per
 * plotted series; comparison series as "<source> (prior)").
 */
export class HiresTrendBySourceWidget {
  readonly heading: Locator;
  /**
   * The whole LineGraph: the nearest ancestor of the heading holding either the chart's data
   * table or its empty-state line (the header alone holds neither).
   */
  readonly root: Locator;
  readonly comparison: SelectMenuComponent;
  readonly timePeriod: SelectMenuComponent;
  readonly emptyState: Locator;
  readonly table: Locator;
  /** One toggle per plotted source (the "×" clear button excluded). */
  readonly legendButtons: Locator;
  /** The focusable plot area the crosshair and tooltip follow. */
  readonly plot: Locator;
  readonly tooltip: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', {
      level: 3,
      name: WIDGET_HEADINGS.hiresTrendBySource,
      exact: true,
    });
    this.root = widgetCard(this.heading);
    this.comparison = new SelectMenuComponent(page, this.root, 'Comparison');
    this.timePeriod = new SelectMenuComponent(page, this.root, 'Time period');
    this.emptyState = this.root.getByText(NO_DATA_MESSAGE, { exact: true });
    this.table = this.root
      .getByRole('table')
      .filter({ has: page.locator('caption', { hasText: 'Hires by Month' }) });
    this.legendButtons = this.root
      .getByRole('list', { name: 'Legend' })
      .getByRole('button')
      .filter({ hasNotText: '×' });
    this.plot = this.root.getByRole('group');
    this.tooltip = this.root.getByRole('status');
  }

  async setTimePeriod(value: WidgetPresetValue): Promise<void> {
    await this.timePeriod.choose(optionLabel(WIDGET_TIME_PERIODS, value));
  }

  async setComparison(value: HiresTrendComparisonValue): Promise<void> {
    await this.comparison.choose(optionLabel(HIRES_TREND_COMPARISONS, value));
  }

  /** The chart's data, from its accessible table. "No data" cells read as `null`. */
  async readTable(): Promise<HiresByMonthTable> {
    const seriesLabels = (await this.table.getByRole('columnheader').allTextContents())
      .slice(1) // first column is "Month"
      .map((text) => text.trim());
    // The comparison month column (WP23-513 AC3) holds labels, not counts: read on its own.
    const table: HiresByMonthTable = {};
    for (const row of await snapshotTableBodyRows(this.table)) {
      table[parseMonthLabel(row.rowHeader ?? '')] = Object.fromEntries(
        seriesLabels
          .map((label, index) => ({ label, index }))
          .filter(({ label }) => label !== COMPARISON_MONTH_COLUMN)
          .map(({ label, index }) => {
            const cell = row.cells[index];
            return [
              label,
              cell === undefined || cell === 'No data' ? null : parseLocaleCount(cell),
            ];
          }),
      );
    }
    return table;
  }

  /** Moves the mouse onto the plot near its first or last month. */
  async hoverPlot(edge: 'start' | 'end'): Promise<void> {
    const box = await this.plot.boundingBox();
    if (!box) throw new Error('Hires Trend plot has no bounding box');
    await this.plot.hover({
      position: { x: edge === 'start' ? 2 : box.width - 2, y: box.height / 2 },
    });
  }

  /**
   * The hover tooltip: the month it refers to and one `label -> value` per series; `null` until
   * it shows. Read it with a poll, so the wait lives in the spec.
   */
  async readTooltip(): Promise<{ month: string; rows: Record<string, string> } | null> {
    if (!(await this.tooltip.isVisible())) return null;
    const paragraphs = this.tooltip.locator('p');
    // First paragraph is the month; each one after it is a series row: [chip] [label] [value].
    const seriesRows = await paragraphs.evaluateAll((all) =>
      all
        .slice(1)
        .map((row) =>
          Array.from(row.querySelectorAll('span')).map((span) => span.textContent?.trim() ?? ''),
        ),
    );
    return {
      month: ((await paragraphs.first().textContent()) ?? '').trim(),
      rows: Object.fromEntries(seriesRows.map((spans) => [spans[1] ?? '', spans[2] ?? ''])),
    };
  }

  /**
   * WP23-513 AC3: each plotted month's comparison month (the secondary x axis), from the
   * accessible table's "Comparison month" column, keyed by month; `{}` when there is none.
   */
  async readComparisonMonths(): Promise<Record<string, string>> {
    if ((await this.table.count()) === 0) return {};
    const headers = (await this.table.getByRole('columnheader').allTextContents())
      .slice(1)
      .map((text) => text.trim());
    const column = headers.indexOf(COMPARISON_MONTH_COLUMN);
    if (column < 0) return {};
    const months: Record<string, string> = {};
    for (const row of await snapshotTableBodyRows(this.table)) {
      months[parseMonthLabel(row.rowHeader ?? '')] = (row.cells[column] ?? '').trim();
    }
    return months;
  }
}
