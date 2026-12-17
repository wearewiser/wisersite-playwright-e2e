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
  /** Dates show the UTC day instead of the user's day. */
  recentGenerationsUtcDay:
    "WP23-286 D-5: Recent Generations shows each generation's UTC day, not the day in the user's time zone (WP23-286 AC 1.4)",
  /** Some valid guides always fail to save (PDF or written text): GENERATION_FAILED. */
  tovSaveFailsForSomeGuides:
    'WP23-387 D-1 (2026-10-29): some valid tone of voice guides always fail to save, as a PDF or as written text ("We couldn\'t process your document" / "We couldn\'t save your guidelines") (WP23-387 AC 4, AC 6; WP23-334 AC 1)',
  /** Real brand PDFs can be blocked by a Cloudflare challenge on upload. */
  pdfUploadBlockedByCloudflare:
    'WP23-334 D-9: real brand PDFs get a Cloudflare challenge on upload and never reach extraction ("We couldn\'t process your document") (WP23-334 AC 1)',
} as const;

/**
 * Suspected defects from `docs/suspected-defects.md` (not yet in KNOWN-DEFECTS.md), labelled
 * with `markSuspectedDefect()`. Move an entry to `KNOWN_DEFECTS` once it is logged.
 */
export const SUSPECTED_DEFECTS = {
  /** The Rejection Reasons centre drops a long reason's name instead of cutting it with "…". */
  rejectionCentreDropsLongNames:
    'QA-WP23-65-8: hovering a Rejection Reasons segment whose name is long shows only the share in the centre, with no name (not even cut with "…") (WP23-94 AC 1.2.2, WP23-622 AC5)',
  /** Source Performance Breakdown's default top six differs from the sources Hires Trend plots. */
  topSixRankingsDiffer:
    "QA-WP23-62-3: in default order, Source Performance Breakdown's top six (by applications) aren't the sources Hires Trend by Source plots (top six by hires, only sources with hires) (WP23-159 AC 4.1)",
} as const;

/**
 * The KNOWN-DEFECTS.md row for each Jira key a label uses, where the register still lists the
 * defect under its own ID. Kept here because this repo never edits the plugin's register. Drop an
 * entry once the register row carries the Jira key itself.
 */
export const KNOWN_DEFECT_REGISTER_ROWS = {} as const;
