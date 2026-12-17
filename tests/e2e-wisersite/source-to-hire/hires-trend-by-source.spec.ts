import { expect, test } from '../../../src/fixtures/wisersite.fixtures';
import { expectedComparisonMonths } from '../../../src/expectations/wisersite/trend-comparison.expectations';
import { optionLabel } from '../../../src/utils/wisersite/option-label';
import {
  HIRES_TREND_COMPARISONS,
  WIDGET_TIMEOUT_MS,
  WIDGET_TIME_PERIODS,
} from '../../../src/constants/wisersite/source-to-hire.constants';
import {
  expectedHiresTrendTable,
  expectedTooltipRows,
  hasComparisonSeries,
  plottedSources,
} from '../../../src/expectations/wisersite/hires-trend.expectations';
import { formatMonthLabel } from '../../../src/utils/wisersite/date-format';
import { details, markLimitedByData } from '../../../src/utils/playwright/test-annotations';
import {
  monthOf,
  resolveGlobalPreset,
  trendChartWindow,
  widgetDayWindow,
} from '../../../src/utils/wisersite/date-window';

/**
 * WP23-158 — Source to Hire > Hires Trend by Source.
 *
 * AC 1 the widget's own date range (Match Global Date Picker / Last 30 days / 3 / 6 / 12
 * months), defaulting to Match Global, showing the top 6 sources; AC 2 one hires series per
 * source over time; AC 3 No comparison (default) / vs 3 / 6 / 12 months ago as dashed lines;
 * AC 4 hovering shows the raw hires per source for the nearest month plus a vertical marker;
 * AC 5 no comparison line when there isn't enough history for it. The widget's period
 * overrules the global filter but is contained — it never changes the rest of the board.
 *
 * The chart is asserted through the screen-reader table it renders beside the SVG.
 */

test.describe('WP23-158 Hires Trend by Source', () => {
  test(
    'offers the specified period and comparison options, defaulting to Match Global / No comparison',
    details({
      ac: [
        'WP23-158 AC 1.1.1',
        'WP23-158 AC 1.1.2',
        'WP23-158 AC 1.1.3',
        'WP23-158 AC 1.1.4',
        'WP23-158 AC 1.1.5',
        'WP23-158 AC 1.2',
        'WP23-158 AC 3.1',
      ],
      title: 'Offers the right period and comparison options, with the right defaults',
      what: '“Match Global Date Picker” and “No comparison” are selected by default.',
    }),
    async ({ sourceToHirePage }) => {
      const { hiresTrend } = sourceToHirePage;
      await sourceToHirePage.summary.waitForLoaded();
      // The card is left off while it follows a global range with no hires (WP23-427): open a
      // range that has some, as a recruiter would, before reading its controls.
      await sourceToHirePage.selectGlobalDatePreset('Last 12 months');
      await expect(hiresTrend.heading).toBeVisible();

      expect(await hiresTrend.timePeriod.readOptions()).toEqual(
        WIDGET_TIME_PERIODS.map((option) => option.label),
      );
      expect(await hiresTrend.timePeriod.readSelected()).toBe(
        optionLabel(WIDGET_TIME_PERIODS, 'match-global'),
      );
      expect(await hiresTrend.comparison.readOptions()).toEqual(
        HIRES_TREND_COMPARISONS.map((option) => option.label),
      );
      expect(await hiresTrend.comparison.readSelected()).toBe(
        optionLabel(HIRES_TREND_COMPARISONS, 'none'),
      );
    },
  );

  for (const { value: timePeriod, label: periodLabel } of WIDGET_TIME_PERIODS) {
    test(
      `period "${timePeriod}": plotted hires match the warehouse with and without each comparison`,
      details({
        ac: [
          `WP23-158 AC 1.1.${WIDGET_TIME_PERIODS.findIndex((p) => p.value === timePeriod) + 1}`,
          'WP23-158 AC 1.3',
          'WP23-158 AC 2.1',
          'WP23-158 AC 3',
          'WP23-513 AC 2',
          'WP23-513 AC 3',
          'WP23-513 AC 4',
        ],
        title: 'The chart matches the database for every period and comparison',
        what: 'Each period is tried with no comparison and with each of the three comparisons.',
        variant: periodLabel,
      }),
      async ({ sourceToHirePage, hiresTrendRepository }) => {
        const { hiresTrend } = sourceToHirePage;
        await sourceToHirePage.summary.waitForLoaded();
        // Pin the global range so "match-global" has a deterministic span: the preset's dates on
        // the user's calendar, not the date button's text (WP23-419 D-3).
        await sourceToHirePage.selectGlobalDatePreset('Last 12 months');
        const globalRange = resolveGlobalPreset('Last 12 months');
        const window = widgetDayWindow(timePeriod, globalRange);
        const rows = await hiresTrendRepository.getDailyHiresBySource();
        if (expectedHiresTrendTable({ rows, window, comparisonMonths: null }) === null) {
          markLimitedByData(
            'No hires in the plotted months: every comparison was only checked as "No data for this period".',
          );
        }

        await hiresTrend.setTimePeriod(timePeriod);

        for (const comparison of HIRES_TREND_COMPARISONS) {
          await test.step(`comparison "${comparison.value}"`, async () => {
            await hiresTrend.setComparison(comparison.value);
            // WP23-513 AC 2 / AC 4: a comparison charts its own last N months, the period locked.
            const chartWindow = trendChartWindow(timePeriod, comparison.months, globalRange);
            if (comparison.months !== null) {
              await expect(hiresTrend.timePeriod.button).toBeDisabled();
              expect(await hiresTrend.timePeriod.readSelected()).toBe(
                `Last ${comparison.months} months`,
              );
            }
            const expected = expectedHiresTrendTable({
              rows,
              window: chartWindow,
              comparisonMonths: comparison.months,
            });
            console.log(
              'Hires Trend (%s, %s) days %s..%s — SQL-derived table:',
              timePeriod,
              comparison.value,
              chartWindow.startDate,
              chartWindow.endDate,
              expected,
            );

            if (expected === null) {
              await expect(hiresTrend.emptyState).toBeVisible();
              return;
            }

            await expect
              .poll(() => hiresTrend.readTable(), { timeout: WIDGET_TIMEOUT_MS })
              .toEqual(expected);
            // WP23-513 AC 3: a drawn comparison names each month's comparison month.
            if (comparison.months !== null && hasComparisonSeries(expected)) {
              expect(await hiresTrend.readComparisonMonths()).toEqual(
                expectedComparisonMonths(chartWindow, comparison.months),
              );
            }

            // AC 1.3: at most 6 sources plotted, each with its own legend toggle.
            const sources = plottedSources(expected);
            expect(sources.length).toBeLessThanOrEqual(6);
            if (sources.length > 1) {
              await expect(hiresTrend.legendButtons).toHaveText(sources);
            }
          });
        }
      },
    );
  }

  test(
    "changing the widget's own period leaves the global filter and the rest of the board alone",
    details({
      ac: ['WP23-158 AC 1.1'],
      title: 'Changing the widget’s period doesn’t affect the rest of the page',
      what: 'The global dates, the summary panels and the other widgets stay as they were.',
    }),
    async ({ sourceToHirePage, widgetRequests }) => {
      await sourceToHirePage.summary.waitForLoaded();
      const beforeGlobalChange = widgetRequests.mark();
      await sourceToHirePage.selectGlobalDatePreset('Last 12 months');
      const globalRange = await sourceToHirePage.dateRange.getActiveRange();
      // Let the global change finish re-fetching, so only what the widget change triggers is left.
      await widgetRequests.waitForQuiet(beforeGlobalChange);
      const tilesBefore = await sourceToHirePage.summary.readTiles();
      const mark = widgetRequests.mark();

      const { hiresTrend } = sourceToHirePage;
      await hiresTrend.setTimePeriod('last-30-days');
      await expect
        .poll(() => hiresTrend.timePeriod.readSelected())
        .toBe(optionLabel(WIDGET_TIME_PERIODS, 'last-30-days'));
      await hiresTrend.setComparison('3-months');
      await expect
        .poll(() => hiresTrend.comparison.readSelected())
        .toBe(optionLabel(HIRES_TREND_COMPARISONS, '3-months'));
      // WP23-513 AC 4: while comparing, the period control is locked on the comparison's period.
      await expect(hiresTrend.timePeriod.button).toBeDisabled();
      expect(await hiresTrend.timePeriod.readSelected()).toBe('Last 3 months');
      // Give any (wrong) refetch the change sets off time to start and finish before checking.
      await widgetRequests.waitForQuiet(mark);

      // The chart reshapes the data it already has; no other widget may fetch again.
      expect(
        widgetRequests.keysSince(mark).filter((key) => key !== 'hiresTrendBySource'),
        'widgets that re-fetched after only the Hires Trend period changed',
      ).toEqual([]);
      expect(await sourceToHirePage.dateRange.getActiveRange()).toEqual(globalRange);
      expect(await sourceToHirePage.sourcePerformance.timePeriod.readSelected()).toBe(
        optionLabel(WIDGET_TIME_PERIODS, 'match-global'),
      );
      expect(await sourceToHirePage.summary.readTiles()).toEqual(tilesBefore);
    },
  );

  test(
    'hovering the chart shows the raw hires per source for the month under the pointer',
    details({ ac: ['WP23-158 AC 4'], title: 'Hovering shows hires per source for that month' }),
    async ({ sourceToHirePage, hiresTrendRepository }) => {
      const { hiresTrend } = sourceToHirePage;
      await sourceToHirePage.summary.waitForLoaded();
      await sourceToHirePage.selectGlobalDatePreset('Last 12 months');
      await hiresTrend.setTimePeriod('last-12-months');
      const window = widgetDayWindow('last-12-months', resolveGlobalPreset('Last 12 months'));
      const expected = expectedHiresTrendTable({
        rows: await hiresTrendRepository.getDailyHiresBySource(),
        window,
        comparisonMonths: null,
      });
      test.skip(
        expected === null,
        'No hires in the last 12 months — the chart shows its empty state, nothing to hover.',
      );

      // Hover only once the chart plots this period's data, not the previous period's.
      await expect
        .poll(() => hiresTrend.readTable(), { timeout: WIDGET_TIMEOUT_MS })
        .toEqual(expected);
      for (const [edge, month] of [
        ['start', monthOf(window.startDate)],
        ['end', monthOf(window.endDate)],
      ] as const) {
        await hiresTrend.hoverPlot(edge);
        await expect
          .poll(() => hiresTrend.readTooltip())
          .toEqual({ month: formatMonthLabel(month), rows: expectedTooltipRows(expected!, month) });
      }
    },
  );

  test(
    'no comparison line when the comparison period runs past the earliest available history',
    details({
      ac: ['WP23-158 AC 5'],
      title: 'No comparison line when there isn’t enough history',
    }),
    async ({ sourceToHirePage, hiresTrendRepository }) => {
      const { hiresTrend } = sourceToHirePage;
      await sourceToHirePage.summary.waitForLoaded();
      await sourceToHirePage.selectGlobalDatePreset('Last 12 months');
      await hiresTrend.setTimePeriod('last-12-months');
      await hiresTrend.setComparison('12-months');

      const rows = await hiresTrendRepository.getDailyHiresBySource();
      const window = widgetDayWindow('last-12-months', resolveGlobalPreset('Last 12 months'));
      const withoutComparison = expectedHiresTrendTable({ rows, window, comparisonMonths: null });
      test.skip(
        withoutComparison === null,
        'No hires in the last 12 months — nothing is plotted at all.',
      );
      test.skip(
        hasComparisonSeries(expectedHiresTrendTable({ rows, window, comparisonMonths: 12 })!),
        'This tenant has enough history for a 12-month comparison, so AC 5 does not apply.',
      );

      await expect
        .poll(() => hiresTrend.readTable(), { timeout: WIDGET_TIMEOUT_MS })
        .toEqual(withoutComparison);
      expect(hasComparisonSeries(await hiresTrend.readTable())).toBe(false);
    },
  );
});
