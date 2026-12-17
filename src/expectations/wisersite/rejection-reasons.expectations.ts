import {
  ALL_OTHERS_LABEL,
  PIPELINE_TOP_N,
} from '../../constants/wisersite/candidate-pipeline.constants';
import type {
  MonthlyRejectionCap,
  RejectionsInWindow,
} from '../../db/repositories/wisersite/candidate-pipeline.repository.types';
import type { DateWindow } from '../../types/wisersite/source-to-hire.types';
import { nthDayDate, nthMonthDate } from '../../utils/wisersite/date-window';
import type {
  CentreReadout,
  DonutEmphasis,
  RejectionReasonsReading,
} from '../../types/wisersite/candidate-pipeline.types';
import { formatLocaleCount } from '../../utils/format/locale-number';
import { formatPercent } from '../../utils/format/percent';

/**
 * WP23-94 AC 1.2.2: a category's "% of total for the period", as every Analytics percentage
 * (WP23-615: one decimal kept on whole numbers, half up, "<0.1%" for a present tiny share).
 */
export function formatRejectionShare(value: number, total: number): string {
  return formatPercent(total === 0 ? 0 : (value / total) * 100);
}

/**
 * WP23-94 AC 1.1.1 / 1.1.2 / 1.1.2.1 / 1.1.2.2 with WP23-622 and WP23-617: what the donut
 * should show for a window. The centre total counts every rejection in the period (D-3). The
 * six largest reasons by their ATS name (WP23-622 AC1), ties by name (AC silent: per app
 * `shapeRejectionReasons.ts`), then one "All Others" slice for everything else (AC3): the other
 * reasons plus the rejections with no reason or "Not Provided" (WP23-622 Q3 answer, "these
 * should be included under All Others"), so the slices add up to the total. Each share is of
 * every rejection in the period (WP23-617 AC3).
 *
 * `null` (the "No data for this period" state) when there are no rejections. When every
 * rejection has no reason, only "All Others" is shown (WP23-622 edge case).
 */
export function expectedRejectionReasons(
  rejections: RejectionsInWindow,
): RejectionReasonsReading | null {
  if (rejections.total === 0) return null;
  const ranked = rejections.byReason
    .filter((row) => row.rejections > 0)
    .sort((a, b) => b.rejections - a.rejections || a.category.localeCompare(b.category))
    .slice(0, PIPELINE_TOP_N);
  const allOthers = rejections.total - ranked.reduce((sum, row) => sum + row.rejections, 0);
  const slices = [
    ...ranked,
    ...(allOthers > 0 ? [{ category: ALL_OTHERS_LABEL, rejections: allOthers }] : []),
  ];
  return {
    total: formatLocaleCount(rejections.total),
    categories: slices.map((row) => ({
      category: row.category,
      share: formatRejectionShare(row.rejections, rejections.total),
      value: formatLocaleCount(row.rejections),
    })),
  };
}

/**
 * WP23-94 AC 1.2.2: the centre readout while one category's segment is hovered — its count of
 * rejections, then "<share> · <category name>".
 */
export function expectedCentreReadout(
  expected: RejectionReasonsReading,
  category: string,
): CentreReadout {
  const row = expected.categories.find((candidate) => candidate.category === category);
  if (!row) throw new Error(`"${category}" is not among the expected categories`);
  return { value: row.value, caption: `${row.share} · ${row.category}` };
}

/**
 * WP23-94 AC 1.2.2 with WP23-622 AC5: whether the hovered centre caption reads
 * "<share> · <name>", the name in full or cut with "…" where it is too long for the centre.
 */
export function centreCaptionMatches(caption: string, share: string, name: string): boolean {
  if (caption === `${share} · ${name}`) return true;
  const cut = new RegExp(`^${escapeRegExp(share)} · (.+)…$`).exec(caption);
  return cut !== null && name.startsWith(cut[1]!.trimEnd());
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * WP23-94 AC 1.2.1: while one segment is hovered, it and its legend row stay at full strength
 * and every other segment and legend row is greyed out.
 */
export function expectedHoverEmphasis(count: number, hovered: number): DonutEmphasis {
  const bands = Array.from({ length: count }, (_, index) =>
    index === hovered ? ('full' as const) : ('greyed' as const),
  );
  return { segments: bands, legendRows: [...bands] };
}

/**
 * WP23-94 AC 1.1 under the WP23-328 rule: the latest past month in which some applications were
 * rejected by the month's end and some only after it, so a chart that ignored "by the window's
 * end" would show a different total. `null` when no month qualifies.
 */
export function pastMonthWhereRejectionCapMatters(
  months: readonly MonthlyRejectionCap[],
): DateWindow | null {
  const month = months.find((row) => row.byMonthEnd > 0 && row.afterMonthEnd > 0)?.month;
  return month ? { startDate: month, endDate: nthDayDate(nthMonthDate(month, 1), -1) } : null;
}
