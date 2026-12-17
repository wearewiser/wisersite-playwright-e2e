import type { DateWindow } from '../../types/wisersite/source-to-hire.types';
import { formatMonthLabel } from '../../utils/wisersite/date-format';
import { monthBuckets, priorMonthBuckets } from '../../utils/wisersite/date-window';

/**
 * WP23-513 AC3: the comparison month listed against each month a trend chart plots, the same
 * month `months` earlier ("Sep 26" → "Jun 26" for 3 months). A prior bucket left with no days
 * (the window starts on the 1st) is named by a blank label (AC silent: per app
 * `comparisonXLabelsOf`). Keyed by the plotted month (`YYYY-MM-01`).
 */
export function expectedComparisonMonths(
  window: DateWindow,
  months: number,
): Record<string, string> {
  const prior = priorMonthBuckets(window, months);
  return Object.fromEntries(
    monthBuckets(window).map((bucket, index) => {
      const earlier = prior[index]!;
      return [
        bucket.month,
        earlier.startDate > earlier.endDate ? '' : formatMonthLabel(earlier.month),
      ];
    }),
  );
}
