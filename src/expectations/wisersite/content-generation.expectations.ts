import {
  CONTENT_TYPE_OPTIONS,
  TONE_OPTIONS,
  TOV_COPY,
} from '../../constants/wisersite/content-generation.constants';
import type { StoredGeneration } from '../../db/repositories/wisersite/content-generation.repository.types';
import type {
  RecentGenerationColumn,
  RecentGenerationRow,
  ToneOfVoiceBarReading,
  ToneOfVoiceState,
} from '../../types/wisersite/content-generation.types';

/** A list marker opening a line: a bullet ("-", "*", "•") or a number ("1." / "1)"). */
const LIST_MARKER = /^[ \t]*(?:[-*+•◦▪‣–—]|\d+[.)])(?=[ \t]|$)/gm;

/**
 * The words of a text as a reader counts them (WP23-286 AC 1.3 "the number of words"): list
 * markers opening a line are dropped, then runs of non-space characters that hold a letter or
 * digit count. Heading marks ("##") and dashes standing alone mid-sentence are not words;
 * markdown emphasis around a word is dropped.
 */
export function wordsOf(text: string): string[] {
  return text
    .replace(LIST_MARKER, ' ')
    .split(/\s+/)
    .map((token) => token.replace(/^[*_#>`]+|[*_`]+$/g, ''))
    .filter((token) => /[\p{L}\p{N}]/u.test(token));
}

/** How many lines of `text` open with a list marker (each one over-counts by one: WP23-484 D-1). */
export function listMarkerCount(text: string): number {
  return text.match(LIST_MARKER)?.length ?? 0;
}

/**
 * How many dashes stand alone between words, not opening a line ("coffee – it's"). Each one
 * counts as a word in the Words column (WP23-286 AC 1.3): accepted 2026-11-30 (QA-WP23-73-1).
 */
export function loneDashCount(text: string): number {
  return text
    .replace(LIST_MARKER, ' ')
    .split(/\s+/)
    .filter((token) => /^[-–—]+$/.test(token)).length;
}

/**
 * WP23-286 AC 1.3 "the number of words": the words of the text, plus each dash standing alone
 * between words (counted as a word: accepted 2026-11-30, QA-WP23-73-1).
 */
export function expectedWordCount(content: string): number {
  return wordsOf(content).length + loneDashCount(content);
}

/** "job_description" → "Job Description" (labels the pills show, WP23-286 AC 1.2). */
export function contentTypeLabel(value: string): string {
  return CONTENT_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

/** Tone value → pill label (WP23-286 AC 1.2; tone list AC silent: per app `generationOptions.ts`). */
export function toneLabel(value: string): string {
  return TONE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

function datePart(date: Date, timeZone: string, part: 'day' | 'month' | 'year'): string {
  const options: Intl.DateTimeFormatOptions = { timeZone };
  if (part === 'day') options.day = '2-digit';
  if (part === 'month') options.month = '2-digit';
  if (part === 'year') options.year = 'numeric';
  return new Intl.DateTimeFormat('en-GB', options).format(date);
}

/**
 * WP23-286 AC 1.4 "the date the content was generated", on the user's calendar (their browser
 * time zone), shown dd/mm/yy (format per app, AC silent).
 */
export function expectedShortDate(date: Date, timeZone: string): string {
  const year = datePart(date, timeZone, 'year').slice(-2);
  return `${datePart(date, timeZone, 'day')}/${datePart(date, timeZone, 'month')}/${year}`;
}

/** "11 Nov 2026" in the user's time zone (WP23-387 AC 3.2 "[date]"; format per app). */
export function expectedLongDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/** The ten newest rows (WP23-286 AC 1, 3, 4.1), without Words (checked on its own, AC 1.3). */
export function expectedRecentRows(
  generations: readonly StoredGeneration[],
  timeZone: string,
  limit: number,
): Omit<RecentGenerationRow, 'words'>[] {
  return generations.slice(0, limit).map((generation) => ({
    title: generation.title,
    type: contentTypeLabel(generation.contentType),
    tone: toneLabel(generation.tone),
    date: expectedShortDate(generation.generatedAt, timeZone),
  }));
}

/** WP23-387 AC 1.2 / 2.2 / 3.2: the info message under the composer. */
export function expectedToneOfVoiceBar(state: ToneOfVoiceState): ToneOfVoiceBarReading {
  if (state.kind === 'pdf')
    return {
      heading: TOV_COPY.barPdfHeading,
      detail: `${TOV_COPY.barPdfDetail} ${state.fileName}`,
    };
  if (state.kind === 'text')
    return {
      heading: TOV_COPY.barTextHeading,
      detail: `${TOV_COPY.barTextDetail} ${TOV_COPY.manualSavedPrefix} ${state.savedDate}`,
    };
  return { heading: TOV_COPY.barNoneHeading, detail: '' };
}

/**
 * WP23-387 AC 3.3: the Content home card's tone of voice line for written guidelines saved on
 * `savedDate`, e.g. "TOV guide Manual TOV · saved 30 Nov 2026" (the app's wording, accepted
 * 2026-11-30 instead of the ticket's "TOV Guide — manual text · saved [date]", WP23-387 D-2).
 */
export function expectedHomeCardTextLine(savedDate: string): string {
  return `${TOV_COPY.homeCardTovTerm} ${TOV_COPY.manualSavedPrefix} ${savedDate}`;
}

/**
 * WP23-286 AC 4: a column's shown values in a form `isSorted` orders correctly (Date dd/mm/yy →
 * yymmdd, Words as numbers; text order AC silent: en-GB collation as in `isSorted`).
 */
export function sortableColumnValues(
  rows: readonly RecentGenerationRow[],
  column: RecentGenerationColumn,
): (string | number)[] {
  return rows.map((row) => {
    if (column === 'Words') return row.words;
    if (column === 'Date') {
      const [day, month, year] = row.date.split('/');
      return `${year}${month}${day}`;
    }
    return row[column.toLowerCase() as 'title' | 'type' | 'tone'];
  });
}

/**
 * Whether a shown word count is above the real one by exactly the text's list markers
 * (WP23-484 D-1). Used only to pick the defect label for a failing Words cell.
 */
export function wordCountOverByListMarkers(shown: number, content: string): boolean {
  const markers = listMarkerCount(content);
  return markers > 0 && shown - expectedWordCount(content) === markers;
}

/**
 * Whether every date that differs from the user's day is the generation's UTC day instead
 * (WP23-286 D-5's symptom). Used only to pick the defect label.
 */
export function datesShowUtcDay(
  shownDates: readonly string[],
  generatedAts: readonly Date[],
  timeZone: string,
): boolean {
  const wrong = shownDates.flatMap((shown, index) =>
    shown === expectedShortDate(generatedAts[index]!, timeZone) ? [] : [index],
  );
  return (
    wrong.length > 0 &&
    wrong.every((index) => shownDates[index] === expectedShortDate(generatedAts[index]!, 'UTC'))
  );
}
