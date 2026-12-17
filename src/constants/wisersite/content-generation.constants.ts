import path from 'node:path';

/** The Generate page (epic WP23-73) and the Content home page that links to it. */
export const CONTENT_GENERATION_PATH = '/ai-content/content-generation';
export const CONTENT_HOME_PATH = '/ai-content';
export const BRAND_CONTEXT_HASH = '#brand-context';

/** `<h1>` of the Generate page (WP23-486). */
export const CONTENT_GENERATION_HEADING = 'Content Generation';

/**
 * The tenant every content generation test runs as. On roadmap-devl the master admin's tenant
 * selector shows "Demo"; its rows in the warehouse are keyed `demo-demo` (tenant key, not data).
 */
export const CONTENT_TENANT = { label: 'Demo', warehouseKey: 'demo-demo' } as const;

/** Section names and headings as the page renders them. */
export const CONTENT_GENERATION_SECTIONS = {
  composerRegion: 'Content generation',
  output: 'Generated Output',
  recent: 'Recent Generations',
  brandContext: 'Brand Context',
} as const;

/** WP23-108 AC 3: the five content types (ticket technical notes), first = default (app). */
export const CONTENT_TYPE_OPTIONS = [
  { value: 'job_description', label: 'Job Description' },
  { value: 'life_at_culture', label: 'Life at/Culture' },
  { value: 'benefits_copy', label: 'Benefits Copy' },
  { value: 'cultural_story', label: 'Cultural Story' },
  { value: 'testimonial', label: 'Testimonial' },
] as const;

/**
 * WP23-108 AC 3: the tone pills. The ticket names no tone list (AC silent): per app
 * `generationOptions.ts` TONES. First = default.
 */
export const TONE_OPTIONS = [
  { value: 'professional', label: 'Professional' },
  { value: 'conversational', label: 'Conversational' },
  { value: 'inspirational', label: 'Inspirational' },
  { value: 'bold_and_direct', label: 'Bold & Direct' },
  { value: 'inclusive', label: 'Inclusive' },
] as const;

/** WP23-108 AC 4.2 / 4.3 (ticket "Resolved": 5 – 150 words). */
export const BRIEF_MIN_WORDS = 5;
export const BRIEF_MAX_WORDS = 150;

/** WP23-107 AC 3: written tone of voice guidelines limit. */
export const TOV_TEXT_MAX_WORDS = 8_000;

/** WP23-334 edge case: PDF size limit (20 MB). */
export const TOV_PDF_MAX_BYTES = 20 * 1024 * 1024;

/**
 * A word from the ticket's exploit list (WP23-108 AC 4.4; the Content Language Library's
 * "Exclude" rows: profanity). Fixed input, not data.
 */
export const EXPLOIT_WORD = 'shit';

/** UI copy the tests match (the app's wording; each one cites the AC it implements). */
export const CONTENT_GENERATION_COPY = {
  generate: 'Generate',
  generating: 'Generating…',
  /** WP23-108 AC 10: the output panel while the request runs. */
  writing: 'Writing your content…',
  nothingYet: 'Nothing generated yet. Add a title and brief above, then hit Generate.',
  copy: 'Copy',
  editBrief: 'Edit brief',
  /** WP23-108 AC 4.1 */
  titleMissing: /add a title/i,
  /** WP23-108 AC 4.2 */
  briefTooShort: /at least 1 more word/i,
  /** WP23-108 AC 4.3 */
  briefTooLong: /over the 150-word limit/i,
  /** WP23-108 AC 4.4 */
  briefExcluded: /offensive or abusive language/i,
  /** WP23-108 AC 7: words that would mean a grade is shown. */
  grade: /\bgrade\b|\bscore\b/i,
  viewMore: 'View more',
  /** WP23-286 AC 3: "Showing 10 of 117 generations". */
  showingCount: /^Showing (\d+) of (\d+) generations$/,
  closePreview: 'Close preview',
} as const;

/** WP23-387 copy, quoted from the ticket (ToV states on Generate and Brand Context). */
export const TOV_COPY = {
  /** AC 2.2 */
  barPdfHeading: 'TOV Guide — uploaded',
  barPdfDetail: 'Generation will use your uploaded guide:',
  /** AC 3.2 */
  barTextHeading: 'TOV Guide — manual text',
  barTextDetail: 'Generation will use your written guidelines:',
  /** AC 1.2 */
  barNoneHeading: 'TOV Guide — not added',
  uploadGuideLink: 'Upload guide',
  /** AC 2.1.2 */
  textReplacesPdf: 'Saving written guidelines will replace your uploaded PDF.',
  /** AC 3.1.2 (the ticket has a stray double full stop; matched without it) */
  pdfReplacesText: 'Saving an uploaded PDF will replace these written guidelines.',
  /** WP23-334 AC 2: "successfully uploaded and extracted" confirmation on the saved row. */
  pdfReady: 'Ready — used in generation',
  pdfNotSaved: 'Not saved yet',
  saved: 'Saved',
  save: 'Save',
  /** WP23-334 edge case 1 */
  notPdf: /only pdf/i,
  /** WP23-334 edge case 3 */
  tooLarge: /20 ?MB/i,
  /** WP23-334 edge case 2: "the file could not be read". */
  unreadable: /could(n.t| not) be read/i,
  /**
   * WP23-334 edge case 4: the refusal says the file has no tone of voice (back end reason, or
   * the app's fallback "Try a guide that includes brand voice rules."). The pointer to written
   * guidelines is not required: WP23-334 D-10 accepted 2026-11-30.
   */
  noVoiceReason: /\bvoice\b/i,
  /** WP23-107 AC 3 */
  tooManyWords: /8,000 words/,
  /** "Manual TOV · saved 11 Nov 2026" */
  manualSavedPrefix: 'Manual TOV · saved',
  /**
   * WP23-387 AC 3.3 home card label for the tone of voice line ("TOV guide · Manual TOV · saved
   * [date]"): the app's wording, accepted 2026-11-30 instead of "TOV Guide — manual text"
   * (WP23-387 D-2).
   */
  homeCardTovTerm: 'TOV guide',
  uploadDrop: /^Upload tone of voice guides/,
  freeTextBox: /^Please provide your tone of voice guidelines/,
} as const;

/**
 * Written guidelines the tests save (WP23-107 AC 1): a short, plain tone of voice. The spec adds
 * a "Reviewed <time>" line so every save is a change.
 */
export const TOV_WRITTEN_GUIDE = [
  'Brand tone of voice (E2E test guide)',
  'We sound warm, clear and confident. We write the way we speak: short sentences, plain words, no jargon.',
  'We talk to candidates as "you" and about ourselves as "we".',
  'We are honest about the role, the pay and what a working day looks like. We never overpromise.',
  'Do: use active verbs, British English spelling and sentence case headings.',
  "Don't: use exclamation marks, buzzwords such as rockstar or ninja, or claims we can't back up.",
].join('\n');

/** Content home page: the Content Generation card's link to Brand Context. */
export const CONTENT_HOME_CARD_HEADING = 'Content Generation';

/** The user's ToV PDF (The On Voice – Writing Style Guide), committed as a test file. */
export const TOV_PDF_FIXTURE = path.resolve(
  __dirname,
  '../../../test-data/tone-of-voice/on-voice-writing-style-guide.pdf',
);

/**
 * WP23-334 AC 7.4: a valid brand guide with only visual identity rules (logo, colours, type), no
 * tone of voice. Built with `buildTextPdf` (src/utils/wisersite/pdf-builder.ts).
 */
export const TOV_NO_VOICE_PDF_FIXTURE = path.resolve(
  __dirname,
  '../../../test-data/tone-of-voice/no-tone-of-voice-visual-identity.pdf',
);

/** WP23-334 AC 7.2: a PDF header followed by junk bytes: can't be read. */
export const TOV_CORRUPTED_PDF_FIXTURE = path.resolve(
  __dirname,
  '../../../test-data/tone-of-voice/corrupted-brand-guide.pdf',
);

/** Generation and ToV extraction call a model: allow up to 2 minutes. */
export const GENERATION_TIMEOUT_MS = 120_000;
export const TOV_SAVE_TIMEOUT_MS = 120_000;
export const PAGE_LOAD_TIMEOUT_MS = 45_000;

/** Recent Generations: rows shown at first and added per "View more" (WP23-286 AC 5). */
export const RECENT_PAGE_SIZE = 10;
/** WP23-286 AC 3 */
export const RECENT_WINDOW_DAYS = 90;
