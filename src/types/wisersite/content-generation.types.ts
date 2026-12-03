import type {
  CONTENT_TYPE_OPTIONS,
  TONE_OPTIONS,
} from '../../constants/wisersite/content-generation.constants';

export type ContentTypeOption = (typeof CONTENT_TYPE_OPTIONS)[number];
export type ToneOption = (typeof TONE_OPTIONS)[number];

/** One Recent Generations row as shown: Title, Type, Tone, Words, Date (dd/mm/yy). */
export type RecentGenerationRow = {
  title: string;
  type: string;
  tone: string;
  words: number;
  date: string;
};

/** Recent Generations column headers, in order. */
export type RecentGenerationColumn = 'Title' | 'Type' | 'Tone' | 'Words' | 'Date';

export type SortDirection = 'ascending' | 'descending' | 'none';

/** The preview dialog opened by a row's View action. */
export type GenerationPreview = {
  title: string;
  /** Every heading/paragraph/list item of the generated text, in order. */
  bodyTexts: string[];
};

/** The tone of voice state the page should be in (WP23-387 AC 1 / 2 / 3). */
export type ToneOfVoiceState =
  { kind: 'none' } | { kind: 'pdf'; fileName: string } | { kind: 'text'; savedDate: string };

/** What the ToV bar under the composer shows. */
export type ToneOfVoiceBarReading = { heading: string; detail: string };
