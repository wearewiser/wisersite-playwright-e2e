/**
 * WP23-108 Content > Generate Content and WP23-286 Show recent generations: one real generation,
 * end to end. What the AI writes is never judged (it differs every time); only that the
 * feature around it works:
 *  - AC 10: a loading state while it runs. AC 6: the text is shown for review; 6.1 the user can
 *    go back to the brief and amend it; 6.2 Copy puts the text on the clipboard. AC 7: no grade.
 *  - AC 8 / 8.1 and WP23-286 AC 2: one click = one log row and one new Recent Generations row,
 *    with the title, type and tone the user chose (WP23-286 AC 1.1, 1.2, 4.1).
 *  - WP23-286 AC 1.3: a new generation written as a bulleted list shows its real word count
 *    (bullets aren't words), so the count is checked on content made by this run, not only on
 *    rows saved earlier (those are S-286-02).
 * Runs exactly TWO generations per run (no retries) so the tenant's shared allowance isn't spent.
 */
import { expect, test } from '../../../src/fixtures/wisersite.fixtures';
import {
  CONTENT_GENERATION_COPY,
  CONTENT_TENANT,
  CONTENT_TYPE_OPTIONS,
  GENERATION_TIMEOUT_MS,
  TONE_OPTIONS,
} from '../../../src/constants/wisersite/content-generation.constants';
import {
  datesShowUtcDay,
  expectedShortDate,
  expectedWordCount,
  listMarkerCount,
  wordsOf,
} from '../../../src/expectations/wisersite/content-generation.expectations';
import { GenerationRequestTracker } from '../../../src/network/wisersite/generation-request-tracker';
import { KNOWN_DEFECTS } from '../../../src/constants/wisersite/known-defects.constants';
import {
  details,
  markKnownDefect,
  markLimitedByData,
} from '../../../src/utils/playwright/test-annotations';
import { uniqueGenerationTitle } from '../../../src/utils/wisersite/text-input';

/** A non-default type and tone, so the log proves the user's choice was used. */
const CONTENT_TYPE = CONTENT_TYPE_OPTIONS[2];
const TONE = TONE_OPTIONS[4];
const BRIEF =
  'Write a short benefits section for warehouse team members covering flexible shifts, paid training, a pension scheme and an employee wellbeing programme.';
/** Asks for a bulleted list, so the word count meets list markers (WP23-286 AC 1.3, WP23-484). */
const BULLETED_BRIEF =
  'Write a benefits section for warehouse team members as a bulleted list of six benefits: flexible shifts, paid training, pension, wellbeing programme, staff discount and free parking.';

test.describe('Content Generation: generate content (WP23-108, WP23-286)', () => {
  test.describe.configure({ retries: 0 });
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test(
    'S-108-07 generate once: loading, output, copy, amend, one log row, listed in Recent Generations',
    details({
      ac: [
        'WP23-108 AC 6',
        'WP23-108 AC 6.1',
        'WP23-108 AC 6.2',
        'WP23-108 AC 7',
        'WP23-108 AC 8',
        'WP23-108 AC 8.1',
        'WP23-108 AC 10',
        'WP23-286 AC 1.1',
        'WP23-286 AC 1.2',
        'WP23-286 AC 1.4',
        'WP23-286 AC 2',
        'WP23-286 AC 4.1',
      ],
      title: 'Generating content works end to end',
      what: 'Writes a title and brief, picks a content type and tone, and generates once. Checks a loading state, that text comes back with no grade, that Copy copies it, that the brief can be edited again, that exactly one generation is saved with the chosen title, type and tone, and that it appears at the top of Recent Generations, also after a reload. The generated wording itself isn’t judged.',
    }),
    async ({ adminPage, contentGenerationPage, contentGenerationRepository }) => {
      test.setTimeout(GENERATION_TIMEOUT_MS + 60_000);
      const { composer, output, recent } = contentGenerationPage;
      const timeZone = await contentGenerationPage.browserTimeZone();
      const title = uniqueGenerationTitle('E2E generate check');
      // Allow for clock skew between this machine and the database.
      const since = new Date(Date.now() - 5 * 60_000);
      const requests = new GenerationRequestTracker(adminPage);

      await composer.fill(title, BRIEF);
      await composer.selectType(CONTENT_TYPE.label);
      await composer.selectTone(TONE.label);
      await expect(composer.generateButton).toBeEnabled();

      await composer.generate();

      // AC 10: loading indicator while the result hasn't returned.
      await expect(output.body).toHaveText(CONTENT_GENERATION_COPY.writing);
      await expect(composer.generateButton).toHaveText(CONTENT_GENERATION_COPY.generating);

      // AC 6: the text is shown for review.
      await expect(output.copyButton).toBeEnabled({ timeout: GENERATION_TIMEOUT_MS });
      const shownText = await output.readBody();
      expect(shownText).not.toBe('');
      expect(shownText).not.toBe(CONTENT_GENERATION_COPY.nothingYet);
      expect(requests.count(), 'one click sends one generation request').toBe(1);

      // AC 7: no grade anywhere on the result (the panel around the text).
      const panelChrome = (await output.readAllText()).replace(shownText, '');
      expect(panelChrome).not.toMatch(CONTENT_GENERATION_COPY.grade);

      // AC 8 / 8.1: exactly one completed log row for this generate action, with the user's choices.
      await expect
        .poll(
          async () =>
            (
              await contentGenerationRepository.getGenerationsByTitleSince(
                CONTENT_TENANT.warehouseKey,
                title,
                since,
              )
            ).length,
          { timeout: 30_000 },
        )
        .toBe(1);
      const [logged] = await contentGenerationRepository.getGenerationsByTitleSince(
        CONTENT_TENANT.warehouseKey,
        title,
        since,
      );
      expect({ type: logged!.contentType, tone: logged!.tone }).toEqual({
        type: CONTENT_TYPE.value,
        tone: TONE.value,
      });
      // The text shown is the text that was generated and saved (not judged, just the same).
      expect(wordsOf(shownText)).toEqual(wordsOf(logged!.content));

      // AC 6.2: Copy puts exactly the shown text on the clipboard.
      await output.copy();
      await expect
        .poll(async () => (await contentGenerationPage.readClipboard()).replace(/\s+/g, ' ').trim())
        .toBe(shownText.replace(/\s+/g, ' ').trim());

      // AC 6.1: back to the prompt with the input kept, ready to amend and generate again.
      await output.editBrief();
      await expect(composer.brief).toBeFocused();
      await expect(composer.title).toHaveValue(title);
      await expect(composer.brief).toHaveValue(BRIEF);
      await expect(composer.generateButton).toBeEnabled();

      // WP23-286 AC 2 / 4.1: the new generation is the top row, now and after a reload.
      const expectedTopRow = { title, type: CONTENT_TYPE.label, tone: TONE.label };
      await expect.poll(() => recent.readTopRowSummary()).toEqual(expectedTopRow);
      await contentGenerationPage.reload();
      await expect.poll(() => recent.readTopRowSummary()).toEqual(expectedTopRow);
      // WP23-286 AC 1.4 on its own, so the UTC-day label (WP23-286 D-5) covers only the date.
      const shownDate = (await recent.readTopRow())?.date ?? '';
      if (datesShowUtcDay([shownDate], [logged!.generatedAt], timeZone)) {
        markKnownDefect(KNOWN_DEFECTS.recentGenerationsUtcDay);
      }
      expect(shownDate).toBe(expectedShortDate(logged!.generatedAt, timeZone));
      await expect(recent.viewButton(title)).toHaveCount(1);
      expect(requests.count(), 'still only one generation request').toBe(1);
    },
  );

  test(
    'S-286-07 a new generation shows its real word count',
    details({
      ac: ['WP23-286 AC 1.3'],
      title: 'A new generation shows its real word count',
      what: 'Generates content written as a bulleted list, then checks its Words number in Recent Generations equals the words in the saved text (bullet points aren’t words).',
    }),
    async ({ contentGenerationPage, contentGenerationRepository }) => {
      test.setTimeout(GENERATION_TIMEOUT_MS + 60_000);
      const { composer, output, recent } = contentGenerationPage;
      const title = uniqueGenerationTitle('E2E word count check');
      // Allow for clock skew between this machine and the database.
      const since = new Date(Date.now() - 5 * 60_000);

      await composer.fill(title, BULLETED_BRIEF);
      await composer.generate();
      await expect(output.copyButton).toBeEnabled({ timeout: GENERATION_TIMEOUT_MS });

      await expect
        .poll(
          async () =>
            (
              await contentGenerationRepository.getGenerationsByTitleSince(
                CONTENT_TENANT.warehouseKey,
                title,
                since,
              )
            ).length,
          { timeout: 30_000 },
        )
        .toBe(1);
      const [logged] = await contentGenerationRepository.getGenerationsByTitleSince(
        CONTENT_TENANT.warehouseKey,
        title,
        since,
      );
      const bullets = listMarkerCount(logged!.content);
      console.log('New generation: %d bullet points', bullets);
      if (bullets === 0) {
        markLimitedByData(
          'the AI wrote no bullet points this time, so only plain text was counted',
        );
      }

      await contentGenerationPage.reload();
      await expect
        .poll(async () => (await recent.readRows()).some((row) => row.title === title))
        .toBe(true);
      const row = (await recent.readRows()).find((shown) => shown.title === title);
      expect(row?.words).toBe(expectedWordCount(logged!.content));
    },
  );
});
