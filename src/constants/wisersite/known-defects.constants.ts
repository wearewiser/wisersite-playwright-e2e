/**
 * Logged defects the suite labels with `markKnownDefect()`, by their Jira key, or by their ID in
 * `../wisersite-and-payload-plugin/testing-docs/KNOWN-DEFECTS.md` when there is no ticket. The
 * tests still fail; the label tells a known bug from a new failure. Each description starts with
 * the ID and a colon: `check-defect-labels.cjs` reads it, and finds a Jira key's register row
 * through `KNOWN_DEFECT_REGISTER_ROWS`.
 */
export const KNOWN_DEFECTS = {
  /** The global date button keeps the server's dates when the user's calendar day differs. */
  dateButtonServerDate:
    "WP23-419 D-3: in a timezone whose date differs from the server's, the global date button shows the server-rendered dates while the board uses the user's own (WP23-198 AC 2.1)",
  /** Recruitment Funnel summary percentages under 10% show a decimal. */
  funnelHoverDecimals:
    'WP23-86 D-5: the stage summary shows percentages under 10% with one decimal; the AC asks for whole numbers (WP23-86 AC 1.6)',
  /** A mouse click on a source chip unpins the stage. */
  funnelChipUnpins:
    'WP23-603: with a stage pinned, a mouse click on a source chip unpins it and closes its detail (WP23-307 AC 2.2)',
  /** The funnel ribbon counts ATS stages to today, not to the end of a past window. */
  funnelStagesCountedToToday:
    "WP23-602: on a range ending before today the ribbon counts each application at the stage it has reached today, not by the range's end (WP23-85 AC 5, NOTE 2.2)",
  /** Career Site Views shows dashes for its stage flow. */
  funnelCareerSiteViewsFlowDashed:
    'WP23-605: Career Site Views shows "—" for arrived from previous, lost, drop and cumulative drop (WP23-86 AC 1.4, 1.6; WP23-295 AC 2.2, 2.3)',
  /** "Lost at this stage" is drawn orange above 50%. */
  funnelLostNotNeutral:
    'WP23-604: "Lost at this stage" is drawn in the warning colour above 50% instead of neutral styling (WP23-295 AC 2.3.1)',
  /** "View more" shows every loaded row instead of 10 more. */
  recentGenerationsViewMoreShowsAll:
    'WP23-286 D-3: "View more" expands to every row instead of the next 10 (WP23-286 AC 5)',
  /** Generations made before the word-count fix still show list markers counted as words. */
  recentGenerationsOldWordCounts:
    'WP23-484 D-1: Words still shows the old count, with list markers counted as words, for generations made before the fix (WP23-286 AC 1.3)',
  /** Dates show the UTC day instead of the user's day. */
  recentGenerationsUtcDay:
    "WP23-286 D-5: Recent Generations shows each generation's UTC day, not the day in the user's time zone (WP23-286 AC 1.4)",
  /** A saved PDF (or written guidelines) has no remove control. */
  savedTovCannotBeRemoved:
    "WP23-387 D-7: a saved tone of voice PDF has no remove control, so it can't be removed (WP23-387 AC 5)",
  /** Some valid guides always fail to save (PDF or written text): GENERATION_FAILED. */
  tovSaveFailsForSomeGuides:
    'WP23-387 D-1 (2026-10-29): some valid tone of voice guides always fail to save, as a PDF or as written text ("We couldn\'t process your document" / "We couldn\'t save your guidelines") (WP23-387 AC 4, AC 6; WP23-334 AC 1)',
  /** A PDF with no tone of voice becomes the guide in use after a reload. */
  noVoicePdfBecomesGuide:
    'WP23-334 D-1 (2026-10-29): a PDF with no tone of voice is refused in the session, but after a reload it shows as the guide generation will use (WP23-334 AC 7.4)',
  /** Real brand PDFs can be blocked by a Cloudflare challenge on upload. */
  pdfUploadBlockedByCloudflare:
    'WP23-334 D-9: real brand PDFs get a Cloudflare challenge on upload and never reach extraction ("We couldn\'t process your document") (WP23-334 AC 1)',
} as const;

/**
 * Suspected defects from `docs/suspected-defects.md` (not yet in KNOWN-DEFECTS.md), labelled
 * with `markSuspectedDefect()`. Move an entry to `KNOWN_DEFECTS` once it is logged.
 */
export const SUSPECTED_DEFECTS = {
  /** Source Performance Breakdown's default top six differs from the sources Hires Trend plots. */
  topSixRankingsDiffer:
    "QA-WP23-62-3: in default order, Source Performance Breakdown's top six (by applications) aren't the sources Hires Trend by Source plots (top six by hires, only sources with hires) (WP23-159 AC 4.1)",
} as const;

/**
 * The KNOWN-DEFECTS.md row for each Jira key a label uses, where the register still lists the
 * defect under its own ID. Kept here because this repo never edits the plugin's register. Drop an
 * entry once the register row carries the Jira key itself.
 */
export const KNOWN_DEFECT_REGISTER_ROWS = {
  'WP23-602': 'WP23-442 D-2',
  'WP23-603': 'WP23-307 D-4',
  'WP23-604': 'E2E-2026-11-08 D-3',
  'WP23-605': 'E2E-2026-11-11 D-1',
} as const;
