import type { TenantSqlClient } from '../../wisersite-db-client';
import type { StoredGeneration } from './content-generation.repository.types';

const GENERATIONS_TABLE = '"content"."ai_content_generation"';

const toGeneration = (row: Record<string, unknown>): StoredGeneration => ({
  id: String(row.id),
  title: String(row.title ?? ''),
  contentType: String(row.content_type ?? ''),
  tone: String(row.selected_tone ?? ''),
  content: String(row.content ?? ''),
  generatedAt: new Date(String(row.generated_at)),
});

/**
 * SELECT-only oracle for Content Generation (epic WP23-73): the generation log
 * (WP23-108 AC 8, WP23-286).
 * Only completed generations count as "generated" (WP23-108 AC 8: "when generation completes").
 */
export class ContentGenerationRepository {
  constructor(private readonly db: TenantSqlClient) {}

  /**
   * WP23-286 AC 3 / AC 4.1: completed generations of the last `days` days, newest first
   * (tie-break by id: AC silent).
   */
  async getRecentGenerations(tenantKey: string, days: number): Promise<StoredGeneration[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT id, title, content_type, selected_tone, content, generated_at
       FROM ${GENERATIONS_TABLE}
       WHERE tenant_id = $1 AND status = 'completed'
         AND generated_at >= now() - ($2::int * interval '1 day')
       ORDER BY generated_at DESC, id`,
      [tenantKey, days],
    );
    return rows.map(toGeneration);
  }

  /** WP23-108 AC 8 / 8.1: completed generations with this exact title created since `since`. */
  async getGenerationsByTitleSince(
    tenantKey: string,
    title: string,
    since: Date,
  ): Promise<StoredGeneration[]> {
    const rows = await this.db.query<Record<string, unknown>>(
      `SELECT id, title, content_type, selected_tone, content, generated_at
       FROM ${GENERATIONS_TABLE}
       WHERE tenant_id = $1 AND title = $2 AND status = 'completed' AND created_at >= $3
       ORDER BY generated_at`,
      [tenantKey, title, since],
    );
    return rows.map(toGeneration);
  }
}
