import type { Locator, Page } from '@playwright/test';
import { widgetCard } from '../../../../utils/dom/widget-card';
import { WIDGET_HEADINGS } from '../../../../constants/wisersite/source-to-hire.constants';
import type { HireDistributionSegment } from '../../../../types/wisersite/source-to-hire.types';
import { ownHitPoint } from '../../../../utils/dom/hit-point';
import { parseLocaleCount } from '../../../../utils/format/locale-number';
import { snapshotTableBodyRows } from '../../../../utils/playwright/table-snapshot';

/**
 * "Hire Distribution" (WP23-157): a donut of hires per source with a centre readout, a legend,
 * and a screen-reader table (`Category | Share | Value`). Removed entirely when there are no
 * hires in the window.
 */
export class HireDistributionWidget {
  readonly heading: Locator;
  /** The whole card — ring, centre readout, legend and its accessible table. */
  readonly root: Locator;
  readonly table: Locator;
  /** The ring's segment arcs, in rank (legend) order. */
  readonly segments: Locator;
  readonly legendItems: Locator;
  /** The centre readout while a segment is probed: `[value] [share · name]`. */
  readonly centreReadout: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', {
      level: 3,
      name: WIDGET_HEADINGS.hireDistribution,
      exact: true,
    });
    this.root = widgetCard(this.heading);
    this.table = this.root.getByRole('table');
    this.segments = this.root.locator('svg g path');
    this.legendItems = this.root.locator('ul > li');
    this.centreReadout = this.root.getByRole('status');
  }

  /** The resting centre total, e.g. "12". */
  centreText(text: string): Locator {
    return this.root.getByText(text, { exact: true }).first();
  }

  /** Segments as listed in the donut's accessible table — steadier than reading SVG arcs. */
  async readSegments(): Promise<HireDistributionSegment[]> {
    return (await snapshotTableBodyRows(this.table)).map((row) => ({
      source: row.rowHeader ?? '',
      share: row.cells[0] ?? '',
      hires: parseLocaleCount(row.cells[1]),
    }));
  }

  /** Each legend row's source name and chip colour (the colour its segment is drawn in). */
  async readLegendColours(): Promise<{ source: string; color: string | null }[]> {
    return this.legendItems.evaluateAll((items) =>
      items.map((item) => {
        const spans = Array.from(item.querySelectorAll('span'));
        const chip = spans.find((span) => span.style.backgroundColor);
        // Legend row: [chip] [label] [share] [value] — the label is the first leaf span with text.
        const label = spans.find(
          (span) => span !== chip && !span.querySelector('span') && span.textContent?.trim(),
        );
        return {
          source: label?.textContent?.trim() ?? '',
          color: chip?.style.backgroundColor ?? null,
        };
      }),
    );
  }

  /**
   * Moves the mouse off the chart, as a reader does before reading its resting total: a probed
   * segment (for instance under the pointer left by the date picker) replaces the total.
   */
  async moveMouseAway(): Promise<void> {
    await this.page.mouse.move(0, 0);
  }

  /**
   * Moves the real mouse onto one segment. An arc's bounding-box centre often lands in the
   * ring's hole or on a neighbour, so it aims at a point where the arc itself is on top. The
   * mouse leaves the ring first, so no probed segment is enlarged over the target while that
   * point is found (a thin arc can otherwise sit under its neighbour).
   */
  async hoverSegment(index: number): Promise<void> {
    const segment = this.segments.nth(index);
    await segment.scrollIntoViewIfNeeded();
    await this.moveMouseAway();
    const position = await ownHitPoint(segment);
    const box = await segment.boundingBox();
    if (!position || !box) {
      throw new Error(`Hire Distribution segment ${index} has no hoverable point`);
    }
    await this.page.mouse.move(box.x + position.x, box.y + position.y);
  }

  /**
   * The centre readout while a segment is hovered; `null` until it shows. Read it with a poll,
   * so the wait lives in the spec.
   */
  async readCentreReadout(): Promise<{ value: string; caption: string } | null> {
    if (!(await this.centreReadout.isVisible())) return null;
    const [value, caption] = await this.centreReadout.locator('span').allTextContents();
    return { value: (value ?? '').trim(), caption: (caption ?? '').trim() };
  }
}
