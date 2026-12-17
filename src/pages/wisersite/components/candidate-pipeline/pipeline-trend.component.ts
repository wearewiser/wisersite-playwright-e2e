import type { Locator, Page } from '@playwright/test';
import { widgetCard } from '../../../../utils/dom/widget-card';
import { optionLabel } from '../../../../utils/wisersite/option-label';
import { SelectMenuComponent } from '../select-menu.component';
import {
  PIPELINE_TREND_COMPARISONS,
  PIPELINE_TREND_EMPTY_MESSAGE,
  PIPELINE_TREND_TIME_PERIODS,
  PIPELINE_TREND_TABLE_CAPTION,
  PIPELINE_WIDGET_HEADINGS,
} from '../../../../constants/wisersite/candidate-pipeline.constants';
import type {
  MonthlySeriesTable,
  PipelineTrendComparisonValue,
} from '../../../../types/wisersite/candidate-pipeline.types';
import { COMPARISON_MONTH_COLUMN } from '../../../../constants/wisersite/source-to-hire.constants';
import type { WidgetPresetValue } from '../../../../types/wisersite/source-to-hire.types';
import { parseLocaleCount } from '../../../../utils/format/locale-number';
import { snapshotTableBodyRows } from '../../../../utils/playwright/table-snapshot';
import { parseMonthLabel } from '../../../../utils/wisersite/date-format';

/** A week point's axis label on the "Last 30 days" chart. */
const WEEK_LABEL = /^W\d+$/;

/**
 * "Pipeline Trend" (WP23-93): a line chart of Applied / Rejected / Confirmed with its own
 * "Comparison" and "Time period" dropdowns and a screen-reader table ("Candidates by Month. …"),
 * one column per plotted series, comparison series as "<label> (prior)".
 */
export class PipelineTrendWidget {
  readonly heading: Locator;
  /**
   * The whole chart: the nearest ancestor of the heading holding its data table or its empty
   * line (the header alone holds neither).
   */
  readonly root: Locator;
  readonly comparison: SelectMenuComponent;
  readonly timePeriod: SelectMenuComponent;
  readonly table: Locator;
  readonly emptyState: Locator;
  /** The chart itself, or its empty state: whichever means the widget has rendered. */
  readonly content: Locator;

  constructor(page: Page) {
    this.heading = page.getByRole('heading', {
      level: 3,
      name: PIPELINE_WIDGET_HEADINGS.pipelineTrend,
      exact: true,
    });
    this.root = widgetCard(this.heading);
    this.comparison = new SelectMenuComponent(page, this.root, 'Comparison');
    this.timePeriod = new SelectMenuComponent(page, this.root, 'Time period');
    this.table = this.root
      .getByRole('table')
      .filter({ has: page.locator('caption', { hasText: PIPELINE_TREND_TABLE_CAPTION }) });
    this.emptyState = this.root.getByText(PIPELINE_TREND_EMPTY_MESSAGE, { exact: true });
    this.content = this.table.or(this.emptyState);
  }

  async setComparison(value: PipelineTrendComparisonValue): Promise<void> {
    await this.comparison.choose(optionLabel(PIPELINE_TREND_COMPARISONS, value));
  }

  async setTimePeriod(value: WidgetPresetValue): Promise<void> {
    await this.timePeriod.choose(optionLabel(PIPELINE_TREND_TIME_PERIODS, value));
  }

  async readTimePeriodOptions(): Promise<string[]> {
    return this.timePeriod.readOptions();
  }

  /** The visible label of the timescale / period currently selected. */
  async readSelectedTimePeriod(): Promise<string> {
    return this.timePeriod.readSelected();
  }

  async readComparisonOptions(): Promise<string[]> {
    return this.comparison.readOptions();
  }

  /**
   * The chart's data from its accessible table, keyed by month (`YYYY-MM-01`), or by week label
   * (`W1` …) when it plots weeks; "No data" cells read as `null`. `null` when the chart shows its
   * empty state instead.
   */
  async readTable(): Promise<MonthlySeriesTable | null> {
    if ((await this.table.count()) === 0) return null;
    const seriesLabels = (await this.table.getByRole('columnheader').allTextContents())
      .slice(1) // first column is the x axis ("Month" or "Week")
      .map((text) => text.trim());
    // The comparison month column (WP23-513 AC3) holds labels, not counts: read on its own.
    const table: MonthlySeriesTable = {};
    for (const row of await snapshotTableBodyRows(this.table)) {
      const axisLabel = (row.rowHeader ?? '').trim();
      table[WEEK_LABEL.test(axisLabel) ? axisLabel : parseMonthLabel(axisLabel)] =
        Object.fromEntries(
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
