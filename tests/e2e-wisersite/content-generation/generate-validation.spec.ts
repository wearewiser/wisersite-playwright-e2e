/**
 * WP23-108 Content > Generate Content: the composer's controls and input rules, without
 * generating anything.
 *  - AC 3: one content type and one tone are always selected; they can't be deselected to none.
 *  - AC 4.1–4.4: no title, under 5 words, over 150 words, or a word from the exploit list
 *    stops the user from generating.
 * Every check here leaves the tenant's data untouched: blocked Generate sends no request.
 */
import { expect, test } from '../../../src/fixtures/wisersite.fixtures';
import {
  BRIEF_MAX_WORDS,
  BRIEF_MIN_WORDS,
  CONTENT_GENERATION_COPY,
  CONTENT_TYPE_OPTIONS,
  EXPLOIT_WORD,
  TONE_OPTIONS,
} from '../../../src/constants/wisersite/content-generation.constants';
import { GenerationRequestTracker } from '../../../src/network/wisersite/generation-request-tracker';
import { details } from '../../../src/utils/playwright/test-annotations';
import { fillerWords } from '../../../src/utils/wisersite/text-input';

const VALID_TITLE = 'E2E validation check';

test.describe('Content Generation: composer rules (WP23-108)', () => {
  for (const pills of [
    { name: 'Type', options: CONTENT_TYPE_OPTIONS, group: 'typeGroup' as const },
    { name: 'Tone of Voice', options: TONE_OPTIONS, group: 'toneGroup' as const },
  ]) {
    test(
      `S-108-01/02 ${pills.name}: one option is always selected`,
      details({
        ac: ['WP23-108 AC 3'],
        title: 'Content type and tone always have exactly one choice selected',
        what: 'Checks the choices offered, that the first is selected to start with, that picking another moves the selection, and that clicking the selected one doesn’t leave nothing selected.',
        variant: pills.name,
      }),
      async ({ contentGenerationPage }) => {
        const { composer } = contentGenerationPage;
        const group = composer[pills.group];
        const labels = pills.options.map((option) => option.label);
        const [first, second] = labels as [string, string];

        expect(await composer.readPillLabels(group)).toEqual(labels);
        await expect.poll(() => composer.readPressed(group)).toEqual([first]);

        await group.getByRole('button', { name: second, exact: true }).click();
        await expect.poll(() => composer.readPressed(group)).toEqual([second]);

        // Clicking the selected pill again must not deselect it (AC 3: never down to none).
        await group.getByRole('button', { name: second, exact: true }).click();
        await expect.poll(() => composer.readPressed(group)).toEqual([second]);

        await group.getByRole('button', { name: first, exact: true }).click();
        await expect.poll(() => composer.readPressed(group)).toEqual([first]);
      },
    );
  }

  test(
    'S-108-03 a brief without a title can’t be generated',
    details({
      ac: ['WP23-108 AC 4.1'],
      title: 'A title is required before generating',
      what: 'Writes a valid brief with no title, presses Generate, and checks the page asks for a title and sends nothing.',
    }),
    async ({ adminPage, contentGenerationPage }) => {
      const { composer, output } = contentGenerationPage;
      const requests = new GenerationRequestTracker(adminPage);
      await composer.fill('', fillerWords(BRIEF_MIN_WORDS + 5));

      await composer.generate();

      await expect(composer.titleAlert).toBeVisible();
      await expect(output.body).toHaveText(CONTENT_GENERATION_COPY.nothingYet);
      expect(requests.count()).toBe(0);
    },
  );

  test(
    `S-108-04 a brief needs at least ${BRIEF_MIN_WORDS} words`,
    details({
      ac: ['WP23-108 AC 4.2'],
      title: 'A brief needs at least 5 words',
      what: 'Types a 4-word brief and checks Generate is blocked with a message, then a 5-word brief and checks Generate is allowed.',
    }),
    async ({ contentGenerationPage }) => {
      const { composer } = contentGenerationPage;
      await composer.fill(VALID_TITLE, fillerWords(BRIEF_MIN_WORDS - 1));
      await expect(composer.generateButton).toBeDisabled();
      await expect(composer.briefMessage(CONTENT_GENERATION_COPY.briefTooShort)).toBeVisible();

      await composer.fill(VALID_TITLE, fillerWords(BRIEF_MIN_WORDS));
      await expect(composer.generateButton).toBeEnabled();
      await expect(composer.briefMessage(CONTENT_GENERATION_COPY.briefTooShort)).toBeHidden();
    },
  );

  test(
    `S-108-05 a brief can't be over ${BRIEF_MAX_WORDS} words`,
    details({
      ac: ['WP23-108 AC 4.3'],
      title: 'A brief can’t be longer than 150 words',
      what: 'Types a 151-word brief and checks Generate is blocked with a message, then 150 words and checks Generate is allowed.',
    }),
    async ({ contentGenerationPage }) => {
      const { composer } = contentGenerationPage;
      await composer.fill(VALID_TITLE, fillerWords(BRIEF_MAX_WORDS + 1));
      await expect(composer.generateButton).toBeDisabled();
      await expect(composer.briefMessage(CONTENT_GENERATION_COPY.briefTooLong)).toBeVisible();

      await composer.fill(VALID_TITLE, fillerWords(BRIEF_MAX_WORDS));
      await expect(composer.generateButton).toBeEnabled();
      await expect(composer.briefMessage(CONTENT_GENERATION_COPY.briefTooLong)).toBeHidden();
    },
  );

  test(
    'S-108-06 a brief with a word from the exploit list is refused',
    details({
      ac: ['WP23-108 AC 4.4'],
      title: 'Offensive words in a brief are refused',
      what: 'Types a brief containing a word from the blocked-words list and checks Generate is blocked with a message.',
    }),
    async ({ contentGenerationPage }) => {
      const { composer } = contentGenerationPage;
      await composer.fill(VALID_TITLE, `please write about ${EXPLOIT_WORD} benefits for our staff`);

      await expect(composer.generateButton).toBeDisabled();
      await expect(composer.briefMessage(CONTENT_GENERATION_COPY.briefExcluded)).toBeVisible();
    },
  );
});
