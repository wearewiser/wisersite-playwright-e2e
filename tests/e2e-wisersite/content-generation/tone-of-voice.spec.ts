/**
 * Tone of voice (ToV) on the Generate page and the Content home card. Each test uploads or saves
 * a guide the way a user does and confirms the outcome from the page's own messages. The tenant's
 * guide is not put back afterwards (agreed with the user, 2026-11-30); the file order leaves
 * Demo on a sensible guide: refusals first, then written guidelines, then the brand PDF.
 *  - WP23-334 edge cases (AC 7.1–7.4): a non-PDF, a PDF over 20 MB, a corrupted PDF and a PDF
 *    with no tone of voice are refused with the right message (for no tone of voice, the reason
 *    alone: the pointer to written guidelines, WP23-334 D-10, was dropped as accepted 2026-11-30).
 *  - WP23-107 AC 3: written guidelines over 8,000 words can't be saved.
 *  - WP23-107 AC 1–2 / WP23-387 AC 6, 3.1.2, 3.2: saving written guidelines is confirmed and they
 *    become the guide in use.
 *  - WP23-334 AC 1–3, 5 / WP23-387 AC 4, 2.1.2, 2.2: uploading and saving a PDF is confirmed and
 *    it becomes the guide in use.
 *  - WP23-387 AC 2.3 / 3.3: after each save, the Content home card names the new guide.
 *  - WP23-387 AC 5: a saved PDF has a remove control.
 * Retries are off: each save runs the AI extraction.
 */
import path from 'node:path';
import { expect, test } from '../../../src/fixtures/wisersite.fixtures';
import {
  BRAND_CONTEXT_HASH,
  TOV_COPY,
  TOV_CORRUPTED_PDF_FIXTURE,
  TOV_NO_VOICE_PDF_FIXTURE,
  TOV_PDF_FIXTURE,
  TOV_PDF_MAX_BYTES,
  TOV_SAVE_TIMEOUT_MS,
  TOV_TEXT_MAX_WORDS,
  TOV_WRITTEN_GUIDE,
} from '../../../src/constants/wisersite/content-generation.constants';
import { KNOWN_DEFECTS } from '../../../src/constants/wisersite/known-defects.constants';
import {
  expectedHomeCardTextLine,
  expectedLongDate,
  expectedToneOfVoiceBar,
} from '../../../src/expectations/wisersite/content-generation.expectations';
import { ToneOfVoiceRequestTracker } from '../../../src/network/wisersite/tone-of-voice-request-tracker';
import { details, markKnownDefect } from '../../../src/utils/playwright/test-annotations';
import {
  copyWithUniqueName,
  writeNonPdfFile,
  writeOversizedPdf,
} from '../../../src/utils/wisersite/test-files';
import { fillerWords } from '../../../src/utils/wisersite/text-input';

test.describe('Content Generation: tone of voice (WP23-107, WP23-334, WP23-387)', () => {
  test.describe.configure({ retries: 0 });

  test(
    'S-334-01 a file that isn’t a PDF is refused',
    details({
      ac: ['WP23-334 AC 7.1'],
      title: 'Only PDF files can be uploaded as a tone of voice guide',
      what: 'Chooses a text file in Brand Context and checks it’s refused with a message about the PDF format, and the guide in use doesn’t change.',
    }),
    async ({ contentGenerationPage }, testInfo) => {
      const { composer, brandContext } = contentGenerationPage;
      const before = await composer.readTovBar();
      const file = await writeNonPdfFile(testInfo.outputDir);

      await brandContext.uploadFile(file);

      await expect(brandContext.fileRow(path.basename(file))).toContainText(TOV_COPY.notPdf);
      await expect(brandContext.pdfSaveButton).toBeHidden();
      await contentGenerationPage.reload();
      expect(await composer.readTovBar()).toEqual(before);
    },
  );

  test(
    'S-334-02 a PDF over 20 MB is refused',
    details({
      ac: ['WP23-334 AC 7.3'],
      title: 'Tone of voice PDFs over 20 MB are refused',
      what: 'Chooses a real PDF just over 20 MB and checks it’s refused with a message giving the 20 MB limit, and the guide in use doesn’t change.',
    }),
    async ({ contentGenerationPage }, testInfo) => {
      const { composer, brandContext } = contentGenerationPage;
      const before = await composer.readTovBar();
      const file = await writeOversizedPdf(testInfo.outputDir, TOV_PDF_MAX_BYTES + 1);

      await brandContext.uploadFile(file);

      await expect(brandContext.fileRow(path.basename(file))).toContainText(TOV_COPY.tooLarge);
      await expect(brandContext.pdfSaveButton).toBeHidden();
      await contentGenerationPage.reload();
      expect(await composer.readTovBar()).toEqual(before);
    },
  );

  test(
    'S-334-04 a corrupted PDF is refused as unreadable',
    details({
      ac: ['WP23-334 AC 7.2'],
      title: 'A damaged PDF is refused with a message that it can’t be read',
      what: 'Uploads and saves a PDF whose contents are broken, and checks the page says the file couldn’t be read and the guide in use doesn’t change.',
    }),
    async ({ contentGenerationPage }, testInfo) => {
      test.setTimeout(TOV_SAVE_TIMEOUT_MS + 60_000);
      const { composer, brandContext } = contentGenerationPage;
      const before = await composer.readTovBar();
      const file = await copyWithUniqueName(TOV_CORRUPTED_PDF_FIXTURE, testInfo.outputDir);
      const corruptedPdf = path.basename(file);

      await brandContext.uploadFile(file);
      await expect(brandContext.pdfSaveButton).toBeEnabled({ timeout: TOV_SAVE_TIMEOUT_MS });
      await brandContext.savePdf();

      await expect
        .poll(() => brandContext.readFileRowDetail(corruptedPdf), {
          timeout: TOV_SAVE_TIMEOUT_MS,
        })
        .toMatch(TOV_COPY.unreadable);
      await contentGenerationPage.reload();
      expect(await composer.readTovBar()).toEqual(before);
    },
  );

  test(
    'S-334-05 a PDF with no tone of voice is refused with the reason',
    details({
      ac: ['WP23-334 AC 7.4'],
      title: 'A PDF without a tone of voice is refused with the reason',
      what: 'Uploads and saves a brand PDF that only covers logo, colours and fonts. Checks the page says it was refused because it has no tone of voice, and that the refused PDF doesn’t become the guide in use, also after a reload.',
    }),
    async ({ contentGenerationPage }, testInfo) => {
      test.setTimeout(TOV_SAVE_TIMEOUT_MS + 60_000);
      const { composer, brandContext } = contentGenerationPage;
      const file = await copyWithUniqueName(TOV_NO_VOICE_PDF_FIXTURE, testInfo.outputDir);
      const noVoicePdf = path.basename(file);

      await brandContext.uploadFile(file);
      await expect(brandContext.pdfSaveButton).toBeEnabled({ timeout: TOV_SAVE_TIMEOUT_MS });
      await brandContext.savePdf();

      // Refused with a reason: the row's second line is a message, not a size / date / status.
      await expect
        .poll(() => brandContext.readFileRowDetail(noVoicePdf), { timeout: TOV_SAVE_TIMEOUT_MS })
        .not.toMatch(/^$|Not saved yet|Extracting/);
      const reason = await brandContext.readFileRowDetail(noVoicePdf);
      console.log('No-voice PDF reason: %s', reason);
      expect(reason).not.toMatch(/Ready|^\d[\d.,]* ?[KMG]?B\b/);
      // The reason alone is the accepted answer (WP23-334 D-10 accepted 2026-11-30: no pointer to
      // written guidelines is needed): it says the file has no tone of voice.
      expect(reason).toMatch(TOV_COPY.noVoiceReason);

      // Nothing stored: after a reload the refused PDF isn't the guide in use.
      await contentGenerationPage.reload();
      const after = await composer.readTovBar();

      if (after.detail.includes(noVoicePdf)) {
        markKnownDefect(KNOWN_DEFECTS.noVoicePdfBecomesGuide);
      }
      expect(after.detail).not.toContain(noVoicePdf);
    },
  );

  test(
    'S-107-01 written guidelines over 8,000 words can’t be saved',
    details({
      ac: ['WP23-107 AC 3'],
      title: 'Written tone of voice guidelines are limited to 8,000 words',
      what: 'Types 8,001 words into the written guidelines and checks Save is blocked with a message about the limit; after a reload the guide in use is unchanged.',
    }),
    async ({ contentGenerationPage }) => {
      const { composer, brandContext } = contentGenerationPage;
      const before = { bar: await composer.readTovBar(), text: await brandContext.readFreeText() };

      await brandContext.writeFreeText(fillerWords(TOV_TEXT_MAX_WORDS + 1));

      await expect(brandContext.textSaveButton).toBeDisabled();
      await expect(brandContext.alerts.filter({ hasText: TOV_COPY.tooManyWords })).toBeVisible();
      await contentGenerationPage.reload();
      expect({
        bar: await composer.readTovBar(),
        text: await brandContext.readFreeText(),
      }).toEqual(before);
    },
  );

  test(
    'S-107-02 saving written guidelines is confirmed and they become the guide in use',
    details({
      ac: [
        'WP23-107 AC 1',
        'WP23-107 AC 2',
        'WP23-387 AC 6',
        'WP23-387 AC 3.1.2',
        'WP23-387 AC 3.2',
        'WP23-387 AC 3.3',
      ],
      title: 'Saving written tone of voice guidelines',
      what: 'Types written guidelines in Brand Context and saves them. Checks the save is confirmed, that the message under Generate says generation will use the written guidelines saved today, that no PDF is still in use, that this survives a reload, and that the Content home card reads “TOV guide · Manual TOV · saved <today>” with a link back to Brand Context.',
    }),
    async ({ adminPage, contentGenerationPage, contentHomePage }) => {
      test.setTimeout(TOV_SAVE_TIMEOUT_MS + 90_000);
      const { composer, brandContext } = contentGenerationPage;
      const tovRequests = new ToneOfVoiceRequestTracker(adminPage);
      const timeZone = await contentGenerationPage.browserTimeZone();
      const guide = `${TOV_WRITTEN_GUIDE}\nReviewed ${new Date().toISOString()}`;

      const result = await contentGenerationPage.saveWrittenGuidelines(guide, TOV_SAVE_TIMEOUT_MS);
      if (
        result === 'error' &&
        (await tovRequests.latestAnswer())?.errorCode === 'GENERATION_FAILED'
      ) {
        markKnownDefect(KNOWN_DEFECTS.tovSaveFailsForSomeGuides);
      }
      expect(result, 'the save is confirmed').toBe('saved');

      const textState = {
        kind: 'text',
        savedDate: expectedLongDate(new Date(), timeZone),
      } as const;
      await expect.poll(() => composer.readTovBar()).toEqual(expectedToneOfVoiceBar(textState));
      await expect(brandContext.notice(TOV_COPY.pdfReplacesText)).toBeVisible();

      await contentGenerationPage.reload();
      await expect.poll(() => composer.readTovBar()).toEqual(expectedToneOfVoiceBar(textState));
      expect(await brandContext.readFreeText()).toBe(guide);
      // WP23-387 AC 6: earlier guides are no longer used: no PDF row is ready.
      await expect(brandContext.fileRows.filter({ hasText: TOV_COPY.pdfReady })).toHaveCount(0);

      // WP23-387 AC 3.3: the Content home card shows the written guidelines saved today and
      // links back ("TOV guide · Manual TOV · saved <today>": wording accepted 2026-11-30, D-2).
      await contentHomePage.goto();
      const card = contentHomePage.contentGenerationCard;
      await expect(card.tovDefinition).toContainText(`saved ${textState.savedDate}`);
      expect(await card.readTovLine()).toBe(expectedHomeCardTextLine(textState.savedDate));
      await contentHomePage.openTovLink();
      await expect(brandContext.heading).toBeInViewport();
      expect(contentGenerationPage.currentHash()).toBe(BRAND_CONTEXT_HASH);
    },
  );

  test(
    'S-334-03 uploading a PDF is confirmed and it becomes the guide in use',
    details({
      ac: [
        'WP23-334 AC 1',
        'WP23-334 AC 2',
        'WP23-334 AC 3',
        'WP23-334 AC 5',
        'WP23-387 AC 4',
        'WP23-387 AC 2.1.2',
        'WP23-387 AC 2.2',
        'WP23-387 AC 2.3',
      ],
      title: 'Uploading a tone of voice PDF',
      what: 'Uploads a brand style guide PDF and saves it. Checks the page confirms it was uploaded and its tone of voice extracted, that the message under Generate names the PDF as the guide in use, that the PDF is still named after a reload, and that the Content home card names it with a link back to Brand Context.',
    }),
    async ({ adminPage, contentGenerationPage, contentHomePage }, testInfo) => {
      test.setTimeout(TOV_SAVE_TIMEOUT_MS + 60_000);
      const { composer, brandContext } = contentGenerationPage;
      const tovRequests = new ToneOfVoiceRequestTracker(adminPage);
      const file = await copyWithUniqueName(TOV_PDF_FIXTURE, testInfo.outputDir);
      const brandPdf = path.basename(file);

      await brandContext.uploadFile(file);
      await expect(brandContext.fileRow(brandPdf)).toContainText(TOV_COPY.pdfNotSaved);
      await expect(brandContext.pdfSaveButton).toBeEnabled({ timeout: TOV_SAVE_TIMEOUT_MS });
      await brandContext.savePdf();

      await expect
        .poll(() => brandContext.readFileRowDetail(brandPdf), { timeout: TOV_SAVE_TIMEOUT_MS })
        .not.toMatch(/Not saved yet|Extracting/);
      const answer = await tovRequests.latestAnswer();
      if (answer?.cloudflareChallenge) markKnownDefect(KNOWN_DEFECTS.pdfUploadBlockedByCloudflare);
      if (answer?.errorCode === 'GENERATION_FAILED') {
        markKnownDefect(KNOWN_DEFECTS.tovSaveFailsForSomeGuides);
      }
      // WP23-334 AC 2: confirmation that it was uploaded and extracted.
      await expect(brandContext.fileRow(brandPdf)).toContainText(TOV_COPY.pdfReady);

      const pdfState = { kind: 'pdf', fileName: brandPdf } as const;
      await expect.poll(() => composer.readTovBar()).toEqual(expectedToneOfVoiceBar(pdfState));
      await expect(brandContext.notice(TOV_COPY.textReplacesPdf)).toBeVisible();

      await contentGenerationPage.reload();
      await expect.poll(() => composer.readTovBar()).toEqual(expectedToneOfVoiceBar(pdfState));
      await expect(brandContext.fileRow(brandPdf)).toContainText(TOV_COPY.pdfReady);

      // WP23-387 AC 2.3: the Content home card names the PDF and links back to Brand Context.
      await contentHomePage.goto();
      await expect(contentHomePage.contentGenerationCard.tovDefinition).toContainText(brandPdf);
      await contentHomePage.openTovLink();
      await expect(brandContext.heading).toBeInViewport();
      expect(contentGenerationPage.currentHash()).toBe(BRAND_CONTEXT_HASH);
    },
  );

  test(
    'S-387-02 a saved PDF can be removed',
    details({
      ac: ['WP23-387 AC 5'],
      title: 'A saved tone of voice PDF can be removed',
      what: 'With a PDF as the guide in use, checks its row in Brand Context has a remove control.',
    }),
    async ({ contentGenerationPage }) => {
      const { composer, brandContext } = contentGenerationPage;
      const bar = await composer.readTovBar();
      const fileName = bar.detail.replace(TOV_COPY.barPdfDetail, '').trim();
      test.skip(
        bar.heading !== TOV_COPY.barPdfHeading || !fileName,
        'No PDF is the guide in use (the PDF upload above did not save)',
      );
      await expect(brandContext.fileRow(fileName)).toContainText(TOV_COPY.pdfReady);

      const remove = brandContext.removeFileButton(fileName);
      if (!(await remove.isVisible())) markKnownDefect(KNOWN_DEFECTS.savedTovCannotBeRemoved);
      await expect(remove).toBeVisible();
    },
  );
});
