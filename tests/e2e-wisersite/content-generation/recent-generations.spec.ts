/**
 * WP23-286 Show recent generations, on the generations already in the warehouse (no new ones):
 *  - AC 1 / 1.1–1.4: Title, Type and tone, Words, When for each generation.
 *  - AC 3: only the last 90 days. The list's total isn't checked: the 100 cap (WP23-286 D-6) is
 *    accepted for now (2026-11-30). AC 4 / 4.1: sortable columns, newest first by default.
 *  - AC 5: more than 10 → shown 10 at a time. AC 6: View shows the full generated text.
 * Oracle: `content.ai_content_generation`, completed rows of the Demo tenant.
 */
import { expect, test } from '../../../src/fixtures/wisersite.fixtures';
import {
  CONTENT_TENANT,
  RECENT_PAGE_SIZE,
  RECENT_WINDOW_DAYS,
} from '../../../src/constants/wisersite/content-generation.constants';
import { KNOWN_DEFECTS } from '../../../src/constants/wisersite/known-defects.constants';
import {
  expectedRecentRows,
  datesShowUtcDay,
  expectedWordCount,
  wordCountOverByListMarkers,
  sortableColumnValues,
  wordsOf,
} from '../../../src/expectations/wisersite/content-generation.expectations';
import type { RecentGenerationColumn } from '../../../src/types/wisersite/content-generation.types';
import {
  details,
  markKnownDefect
} from '../../../src/utils/playwright/test-annotations';
import { isSorted } from '../../../src/utils/sort';

const COLUMNS: RecentGenerationColumn[] = ['Title', 'Type', 'Tone', 'Words', 'Date'];

test.describe('Content Generation: Recent Generations (WP23-286)', () => {
  test(
    'S-286-01 the newest generations of the last 90 days are listed, newest first',
    details({
      ac: [
        'WP23-286 AC 1',
        'WP23-286 AC 1.1',
        'WP23-286 AC 1.2',
        'WP23-286 AC 1.4',
        'WP23-286 AC 3',
        'WP23-286 AC 4.1',
      ],
      title: 'Recent Generations lists the latest generations with their details',
      what: 'Compares the title, type, tone and date of each row on screen with the generations saved in the last 90 days, newest first.',
    }),
    async ({ contentGenerationPage, contentGenerationRepository }) => {
      const { recent } = contentGenerationPage;
      const timeZone = await contentGenerationPage.browserTimeZone();
      const stored = await contentGenerationRepository.getRecentGenerations(
        CONTENT_TENANT.warehouseKey,
        RECENT_WINDOW_DAYS,
      );
      console.log(
        'Completed generations in the last %d days: %d',
        RECENT_WINDOW_DAYS,
        stored.length,
      );
      test.skip(stored.length === 0, 'Demo has no completed generations in the last 90 days');

      const expected = expectedRecentRows(stored, timeZone, RECENT_PAGE_SIZE);
      await expect
        .poll(async () =>
          (await recent.readRows()).map(({ title, type, tone }) => ({ title, type, tone })),
        )
        .toEqual(expected.map(({ title, type, tone }) => ({ title, type, tone })));

      // AC 1.4 on its own, so the UTC-day label (WP23-286 D-5) covers only the dates.
      const shownDates = (await recent.readRows()).map((row) => row.date);
      const generatedAts = stored.slice(0, RECENT_PAGE_SIZE).map((row) => row.generatedAt);
      if (datesShowUtcDay(shownDates, generatedAts, timeZone)) {
        markKnownDefect(KNOWN_DEFECTS.recentGenerationsUtcDay);
      }
      expect(shownDates).toEqual(expected.map((row) => row.date));
      expect(await recent.readSortDirection('Date')).toBe('descending');
    },
  );

  test(
    'S-286-02 Words is the number of words in each generation',
    details({
      ac: ['WP23-286 AC 1.3'],
      title: 'The Words column counts the words of each generation',
      what: 'Counts the words of each listed generation’s saved text (list bullets and numbers aren’t words; a dash standing alone between words counts as one, as agreed on 30 Nov 2026) and compares with the Words column.',
    }),
    async ({ contentGenerationPage, contentGenerationRepository }) => {
      const { recent } = contentGenerationPage;
      const stored = await contentGenerationRepository.getRecentGenerations(
        CONTENT_TENANT.warehouseKey,
        RECENT_WINDOW_DAYS,
      );
      test.skip(stored.length === 0, 'Demo has no completed generations in the last 90 days');

      const listed = stored.slice(0, RECENT_PAGE_SIZE);
      const expected = listed.map((generation) => ({
        title: generation.title,
        words: expectedWordCount(generation.content),
      }));
      await expect.poll(async () => (await recent.readRows()).length).toBe(expected.length);
      const shown = (await recent.readRows()).map(({ title, words }) => ({ title, words }));
      // Label only when every wrong count is over by exactly its list markers (WP23-484 D-1).
      // A lone dash counted as a word is accepted behaviour (QA-WP23-73-1, 2026-11-30): in the oracle.
      const wrong = shown.filter((row, index) => row.words !== expected[index]!.words);
      if (
        wrong.length > 0 &&
        shown.every(
          (row, index) =>
            row.words === expected[index]!.words ||
            wordCountOverByListMarkers(row.words, listed[index]!.content),
        )
      ) {
        markKnownDefect(KNOWN_DEFECTS.recentGenerationsOldWordCounts);
      }
      expect(shown).toEqual(expected);
    },
  );

  for (const column of COLUMNS) {
    test(
      `S-286-05 sort by ${column}`,
      details({
        ac: ['WP23-286 AC 4'],
        title: 'Each Recent Generations column can be sorted',
        what: 'Clicks the column header and checks the rows are in order, then clicks again and checks the order is reversed.',
        variant: column,
      }),
      async ({ contentGenerationPage }) => {
        const { recent } = contentGenerationPage;
        await expect(recent.bodyRows.first()).toBeVisible();
        test.skip((await recent.bodyRows.count()) < 2, 'Fewer than 2 generations: nothing to sort');

        const directions: string[] = [];
        for (const click of [1, 2]) {
          await recent.sortBy(column);
          await expect
            .poll(() => recent.readSortDirection(column), { message: `after click ${click}` })
            .not.toBe(directions.at(-1) ?? 'none');
          const direction = await recent.readSortDirection(column);
          directions.push(direction);
          const values = sortableColumnValues(await recent.readRows(), column);
          console.log('%s %s: %o', column, direction, values);
          expect(isSorted(values, direction === 'ascending' ? 'asc' : 'desc'), direction).toBe(
            true,
          );
        }
        // The second click reverses the first.
        expect([...directions].sort()).toEqual(['ascending', 'descending']);
      },
    );
  }

  test(
    'S-286-06 View shows the full text of a generation',
    details({
      ac: ['WP23-286 AC 6'],
      title: 'A past generation can be opened to read its full text',
      what: 'Opens the newest generation with its View action and compares the text shown with the saved text, word for word.',
    }),
    async ({ contentGenerationPage, contentGenerationRepository }) => {
      const { recent, preview } = contentGenerationPage;
      const [newest] = await contentGenerationRepository.getRecentGenerations(
        CONTENT_TENANT.warehouseKey,
        RECENT_WINDOW_DAYS,
      );
      test.skip(!newest, 'Demo has no completed generations in the last 90 days');

      await recent.openPreview(newest!.title);
      await expect(preview.dialog).toBeVisible();
      await expect(preview.title).toHaveText(newest!.title);
      await expect
        .poll(async () => wordsOf((await preview.read()).bodyTexts.join('\n')))
        .toEqual(wordsOf(newest!.content));
    },
  );
});
