import type { TenantSqlClient } from '../../wisersite-db-client';
import type {
  DailyRejections,
  DailyStatusVolumes,
  MonthlyRejectionCap,
  PipelineSourceCounts,
  RejectionsInWindow,
} from './candidate-pipeline.repository.types';

const ATS_APPLICATIONS_TABLE = '"analytics"."gold_fct_ats_applications"';
const ATS_STAGE_TABLE = '"analytics"."gold_dim_ats_stage"';

/** Bigint / numeric columns arrive as strings from `pg`. */
const toInt = (value: unknown): number => Number(value ?? 0);

/** One row per Pipeline Trend event (WP23-589): an application, a rejection or a hire, on its day. */
const PIPELINE_TREND_EVENTS_SQL = `WITH events AS (
  SELECT application_created_date AS day, 1 AS applied, 0 AS rejected, 0 AS confirmed
  FROM "analytics"."gold_fct_ats_applications"
  WHERE NOT is_deleted
  UNION ALL
  SELECT COALESCE(rejected_observed_date, application_created_date), 0, 1, 0
  FROM "analytics"."gold_fct_ats_applications"
  WHERE NOT is_deleted AND is_rejected
  UNION ALL
  SELECT reached_hired_date, 0, 0, 1
  FROM "analytics"."gold_fct_ats_applications"
  WHERE NOT is_deleted AND is_hired AND reached_hired_date IS NOT NULL
)`;

/**
 * Independent, SELECT-only read path onto the warehouse for the Candidate Pipeline board
 * (/analytics/candidate-pipeline, epic WP23-65). Written from scratch on its own connection;
 * where the tickets are silent on which column or cohort to use, each method says so.
 */
export class CandidatePipelineRepository {
  constructor(private readonly db: TenantSqlClient) {}

  /**
   * WP23-93 AC 1.1 as changed by WP23-589 (QA pass 13 Dec 2026): applied / rejected /
   * confirmed per day in `startDate..endDate` (both inclusive), each line dated by its own event,
   * from not-deleted applications: Applied by the application date, Rejected by the day the ATS
   * first recorded the rejection, Confirmed = hires by the day the application reached Hired
   * ("Rejections and hires counted when the ATS first recorded them"). A rejection with no
   * recorded day sits on the application date (AC silent: per app `getPipelineTrend.ts`). Only
   * days with an event come back. Every source channel counts, "Internal" included (WP23-417).
   */
  async getDailyStatusVolumes(startDate: string, endDate: string): Promise<DailyStatusVolumes[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `${PIPELINE_TREND_EVENTS_SQL}
       SELECT
         to_char(day, 'YYYY-MM-DD') AS day,
         SUM(applied) AS applied,
         SUM(rejected) AS rejected,
         SUM(confirmed) AS confirmed
       FROM events
       WHERE day BETWEEN $1::date AND $2::date
       GROUP BY 1
       ORDER BY 1`,
      [startDate, endDate],
    );
    return rows.map((row) => ({
      day: String(row.day),
      applied: toInt(row.applied),
      rejected: toInt(row.rejected),
      confirmed: toInt(row.confirmed),
    }));
  }

  /**
   * WP23-93 AC 1.3.1 and WP23-589: the first and last day the chart's data has any event. The
   * first day is the history a comparison can reach back to; inside first..last an empty month
   * reads 0, outside it "No data" (WP23-589 plugin #337, "empty months drawn as zero"). The chart
   * loads the last 36 months only, so that is the floor (AC silent: per app
   * `getPipelineTrend.ts`). `CURRENT_DATE` on purpose: the app computes that range in this same
   * database. `null` when there is none.
   */
  async getStatusEventSpan(): Promise<{ first: string; last: string } | null> {
    const row = await this.db.queryOne<{ first_day: string | null; last_day: string | null }>(
      `${PIPELINE_TREND_EVENTS_SQL}
       SELECT to_char(MIN(day), 'YYYY-MM-DD') AS first_day, to_char(MAX(day), 'YYYY-MM-DD') AS last_day
       FROM events
       WHERE day >= (CURRENT_DATE - INTERVAL '36 months')`,
    );
    return row?.first_day && row.last_day ? { first: row.first_day, last: row.last_day } : null;
  }

  /**
   * WP23-94 AC 1.1 / 1.1.1: the period's rejections, by the rule in the WP23-328 thread (27 Oct
   * 2026, settling D-2): applications created in `startDate..endDate` (both inclusive) and
   * rejected by the window's end (`rejected_observed_date <= endDate`), the same cohort as
   * Pipeline by Source's Rejected column. `total` counts every one; `byReason` groups the rest
   * by the reason's ATS name, trimmed (WP23-622 AC1, AC2, AC7: case kept), leaving out
   * rejections with no reason or "Not Provided" (WP23-622 edge case: not a slice, still in the
   * total, WP23-617 AC3). Deleted applications are left out; internal ones count (WP23-417).
   */
  async getRejectionsInWindow(startDate: string, endDate: string): Promise<RejectionsInWindow> {
    const rows = await this.db.query<{ category: string | null; rejections: string }>(
      `SELECT
         CASE
           WHEN btrim(COALESCE(rejection_reason_raw, '')) = ''
             OR upper(btrim(rejection_reason_raw)) = 'NOT PROVIDED' THEN NULL
           ELSE btrim(rejection_reason_raw)
         END AS category,
         COUNT(*) AS rejections
       FROM ${ATS_APPLICATIONS_TABLE}
       WHERE is_rejected
         AND NOT is_deleted
         AND application_created_date BETWEEN $1::date AND $2::date
         AND rejected_observed_date <= $2::date
       GROUP BY 1`,
      [startDate, endDate],
    );
    return {
      total: rows.reduce((sum, row) => sum + toInt(row.rejections), 0),
      byReason: rows
        .filter((row) => row.category !== null)
        .map((row) => ({ category: row.category!, rejections: toInt(row.rejections) })),
    };
  }

  /**
   * Every calendar month fully before `today` (the user's date, like the windows the tests set),
   * newest first: its rejected applications split by
   * whether they were rejected by the month's end. Lets a test pick a past window where the
   * WP23-328 rule ("rejected by the window's end") changes the result.
   */
  async getMonthlyRejectionCap(today: string): Promise<MonthlyRejectionCap[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `WITH apps AS (
         SELECT
           date_trunc('month', application_created_date)::date AS month,
           (date_trunc('month', application_created_date) + INTERVAL '1 month - 1 day')::date
             AS month_end,
           rejected_observed_date
         FROM ${ATS_APPLICATIONS_TABLE}
         WHERE is_rejected
           AND NOT is_deleted
           AND application_created_date < date_trunc('month', $1::date)
       )
       SELECT
         to_char(month, 'YYYY-MM-DD') AS month,
         COUNT(*) FILTER (WHERE rejected_observed_date <= month_end) AS by_month_end,
         COUNT(*) FILTER (WHERE rejected_observed_date > month_end) AS after_month_end
       FROM apps
       GROUP BY month
       ORDER BY month DESC`,
      [today],
    );
    return rows.map((row) => ({
      month: String(row.month),
      byMonthEnd: toInt(row.by_month_end),
      afterMonthEnd: toInt(row.after_month_end),
    }));
  }

  /**
   * Rejected applications per day, by rejection date and by application date. A window whose
   * days all have `byApplicationDate` 0 has no rejections under the WP23-328 rule (applications
   * created in the window and rejected by its end).
   */
  async getDailyRejections(): Promise<DailyRejections[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `WITH by_rejection AS (
         SELECT rejected_observed_date AS day, COUNT(*) AS n
         FROM ${ATS_APPLICATIONS_TABLE}
         WHERE is_rejected AND NOT is_deleted AND rejected_observed_date IS NOT NULL
         GROUP BY 1
       ), by_application AS (
         SELECT application_created_date AS day, COUNT(*) AS n
         FROM ${ATS_APPLICATIONS_TABLE}
         WHERE is_rejected AND NOT is_deleted
         GROUP BY 1
       )
       SELECT to_char(COALESCE(r.day, a.day), 'YYYY-MM-DD') AS day,
              COALESCE(r.n, 0) AS by_rejection_date,
              COALESCE(a.n, 0) AS by_application_date
       FROM by_rejection r FULL OUTER JOIN by_application a ON a.day = r.day
       ORDER BY 1`,
    );
    return rows.map((row) => ({
      day: String(row.day),
      byRejectionDate: toInt(row.by_rejection_date),
      byApplicationDate: toInt(row.by_application_date),
    }));
  }

  /**
   * WP23-198 AC 2.1.1–2.1.8 per source channel over `startDate..endDate` (application created
   * date, both inclusive), cohort: not deleted, non-blank channel (or unclassified: those come
   * back as one row flagged `unclassified`, whatever their channel, WP23-618 AC6), internal applications
   * included (WP23-417: "applications" means all applications, Pipeline by Source included).
   * Counted as each application stood at the window's end (WP23-442 option B, applied to this
   * table by WP23-521): an application first recorded after `endDate` is left out, and a stage
   * counts only if it was reached by `endDate` (each stage's reach date; Offer's is
   * `confirmed_observed_date`, AC silent: per app `atsApplications.ts` `stageAsOfSql`, which
   * uses the same column). Despite its name, that column is the day the Offer stage was
   * reached, not a hire: it is set for every application at Offer or beyond, hired or not
   * (1,356 of 1,356, 716 of them never hired), and is never after `reached_hired_date`
   * (checked 2026-11-05). For a window ending today this is the same as counting to today.
   * - applications: every application (AC 2.1.1)
   * - screened: the warehouse's own `is_screened` flag, screened by the end (AC 2.1.2)
   * - stage 1 interview / offered: reached the "Interview" / "Offer" stage or beyond (AC 2.1.3,
   *   2.1.5; the stage model has one Interview stage, D-8)
   * - confirmed: hired (D-7: offered and confirmed are separate ACs; AC silent: per app
   *   `getPipelineBySource.ts:67`)
   * - rejected: `is_rejected`, rejected by the window's end (AC 2.1.7; same cohort as Rejection
   *   Reasons, WP23-328 thread)
   */
  async getPipelineBySource(startDate: string, endDate: string): Promise<PipelineSourceCounts[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `WITH stage AS (
         SELECT
           MIN(stage_order) FILTER (WHERE stage_label = 'Interview') AS interview,
           MIN(stage_order) FILTER (WHERE stage_label = 'Offer') AS offer
         FROM ${ATS_STAGE_TABLE}
       )
       SELECT
         CASE WHEN a.is_source_unclassified THEN NULL ELSE a.source_channel END AS source,
         a.is_source_unclassified AS unclassified,
         COUNT(*) AS applications,
         COUNT(*) FILTER (
           WHERE a.is_screened AND a.reached_in_review_date <= $2::date
         ) AS screened,
         COUNT(*) FILTER (
           WHERE a.furthest_stage_order >= s.interview AND a.reached_interview_date <= $2::date
         ) AS stage1_interview,
         COUNT(*) FILTER (
           WHERE a.furthest_stage_order >= s.offer AND a.confirmed_observed_date <= $2::date
         ) AS offered,
         COUNT(*) FILTER (WHERE a.is_hired AND a.reached_hired_date <= $2::date) AS confirmed,
         COUNT(*) FILTER (WHERE a.is_rejected AND a.rejected_observed_date <= $2::date) AS rejected
       FROM ${ATS_APPLICATIONS_TABLE} a CROSS JOIN stage s
       WHERE a.application_created_date BETWEEN $1::date AND $2::date
         AND a.first_observed_date <= $2::date
         AND NOT a.is_deleted
         AND (a.is_source_unclassified OR btrim(COALESCE(a.source_channel, '')) <> '')
       GROUP BY 1, 2`,
      [startDate, endDate],
    );
    return rows.map((row) => ({
      source: row.unclassified === true ? '' : String(row.source),
      ...(row.unclassified === true ? { unclassified: true } : {}),
      applications: toInt(row.applications),
      screened: toInt(row.screened),
      stage1Interview: toInt(row.stage1_interview),
      offered: toInt(row.offered),
      confirmed: toInt(row.confirmed),
      rejected: toInt(row.rejected),
    }));
  }
}
