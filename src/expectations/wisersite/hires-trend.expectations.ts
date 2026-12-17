import type { HiresTrendDayRow } from '../../db/repositories/wisersite/hires-trend.repository.types';
import type {
  DateWindow,
  HiresByMonthTable,
  MonthBucket,
} from '../../types/wisersite/source-to-hire.types';
import {
  groupByMonthBucket,
  monthBuckets,
  priorMonthBuckets,
} from '../../utils/wisersite/date-window';

const PRIOR_SUFFIX = ' (prior)';

/** Hires per source in each bucket; a source with no applications in a bucket is absent. */
function hiresBySourcePerBucket(
  rows: readonly HiresTrendDayRow[],
  buckets: readonly MonthBucket[],
): Map<string, number>[] {
  return groupByMonthBucket(rows, buckets).map((bucketRows) => {
    const bySource = new Map<string, number>();
    for (const row of bucketRows) {
      bySource.set(row.sourceChannel, (bySource.get(row.sourceChannel) ?? 0) + row.hires);
    }
    return bySource;
  });
}

/**
 * Independent oracle for the Hires Trend by Source chart (WP23-158), written from the ticket
 * rather than imported from the plugin:
 *
 * - one point per month `window` touches, each counting only the window's days in that month
 *   (WP23-419 D-1, fixed b31efaa);
 * - plots the top 6 sources by hires within the window (sources with no hires there are not
 *   plotted; ties break alphabetically);
 * - a month with no hires reads 0 for every plotted source (WP23-610), once the month reaches
 *   the first day the chart's data holds; a month wholly before it is a gap ("No data", AC
 *   silent on that edge: per app `shapeHiresTrendBySource.ts`);
 * - a comparison adds one `"<source> (prior)"` series per plotted source, each month reading the
 *   same days `comparisonMonths` earlier (`priorMonthBuckets`). A prior month counts only when it
 *   starts on or after the data's first day (else a gap), and the comparison is drawn only when
 *   some prior point is above zero (AC 5 / WP23-513 AC5: gaps and zeros are both "no data").
 *
 * Returns the chart's accessible table shape: `{ [month]: { [seriesLabel]: hires | null } }`,
 * or `null` when the window has no hires at all (no line to plot).
 */
export function expectedHiresTrendTable({
  rows,
  window,
  comparisonMonths,
  topN = 6,
}: {
  /** The chart's whole payload (see `HiresTrendRepository`). */
  rows: HiresTrendDayRow[];
  window: DateWindow;
  /** `null` for "No comparison". */
  comparisonMonths: 3 | 6 | 12 | null;
  topN?: number;
}): HiresByMonthTable | null {
  const buckets = monthBuckets(window);
  const byBucket = hiresBySourcePerBucket(rows, buckets);
  const firstDay = rows.reduce<string | null>(
    (min, row) => (min === null || row.day < min ? row.day : min),
    null,
  );

  const totals = new Map<string, number>();
  for (const bySource of byBucket) {
    for (const [source, hires] of bySource) totals.set(source, (totals.get(source) ?? 0) + hires);
  }
  const top = [...totals.entries()]
    .filter(([, hires]) => hires > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, topN)
    .map(([source]) => source);
  if (top.length === 0) return null;

  const valueIn = (bySource: Map<string, number>, source: string, covered: boolean) =>
    bySource.get(source) ?? (covered ? 0 : null);

  const table: HiresByMonthTable = {};
  buckets.forEach((bucket, index) => {
    const covered = firstDay !== null && bucket.endDate >= firstDay;
    table[bucket.month] = Object.fromEntries(
      top.map((source) => [source, valueIn(byBucket[index]!, source, covered)]),
    );
  });

  if (comparisonMonths != null) {
    const priorBuckets = priorMonthBuckets(window, comparisonMonths);
    const priorCovered = priorBuckets.map(
      ({ startDate, endDate }) =>
        firstDay !== null && startDate <= endDate && startDate >= firstDay,
    );
    const priorByBucket = hiresBySourcePerBucket(rows, priorBuckets).map((bySource, index) =>
      priorCovered[index] ? bySource : new Map<string, number>(),
    );
    const prior = top.map((source) =>
      priorByBucket.map((bySource, index) => valueIn(bySource, source, priorCovered[index]!)),
    );
    // Drawn only when some prior point is above zero; a line with no point at all isn't listed
    // (AC silent: per app `LineGraph`, which keeps only series with a value).
    if (prior.some((values) => values.some((value) => (value ?? 0) > 0))) {
      top.forEach((source, sourceIndex) => {
        const values = prior[sourceIndex]!;
        if (values.every((value) => value === null)) return;
        buckets.forEach((bucket, index) => {
          table[bucket.month]![`${source}${PRIOR_SUFFIX}`] = values[index]!;
        });
      });
    }
  }

  return table;
}

/** WP23-158 AC 1.3 / 2.1: the sources a table plots as solid lines (comparison columns excluded). */
export function plottedSources(table: HiresByMonthTable): string[] {
  return Object.keys(Object.values(table)[0] ?? {}).filter(
    (label) => !label.endsWith(PRIOR_SUFFIX),
  );
}

/** WP23-158 AC 3 / AC 5: whether a table carries any comparison ("<source> (prior)") columns. */
export function hasComparisonSeries(table: HiresByMonthTable): boolean {
  return Object.keys(Object.values(table)[0] ?? {}).some((label) => label.endsWith(PRIOR_SUFFIX));
}

/** WP23-158 AC 4: what the hover tooltip lists for `month`: each series' hires, or "No data". */
export function expectedTooltipRows(
  table: HiresByMonthTable,
  month: string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(table[month] ?? {}).map(([series, hires]) => [
      series,
      hires === null ? 'No data' : String(hires),
    ]),
  );
}
