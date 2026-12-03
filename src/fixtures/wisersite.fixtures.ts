import { test as base, type Page } from '@playwright/test';
import { wisersiteEnv } from '../config/wisersite.env';
import { TenantSqlClient } from '../db/wisersite-db-client';
import { SourceToHireRepository } from '../db/repositories/wisersite/source-to-hire.repository';
import { HiresTrendRepository } from '../db/repositories/wisersite/hires-trend.repository';
import { ContentGenerationRepository } from '../db/repositories/wisersite/content-generation.repository';
import { CandidatePipelineRepository } from '../db/repositories/wisersite/candidate-pipeline.repository';
import { RecruitmentFunnelRepository } from '../db/repositories/wisersite/recruitment-funnel.repository';
import { WidgetRequestTracker } from '../network/wisersite/widget-request-tracker';
import { AdminLoginPage } from '../pages/wisersite/admin-login.page';
import { RecruitmentFunnelPage } from '../pages/wisersite/recruitment-funnel.page';
import { SourceToHirePage } from '../pages/wisersite/source-to-hire.page';
import { CandidatePipelinePage } from '../pages/wisersite/candidate-pipeline.page';
import { ContentGenerationPage } from '../pages/wisersite/content-generation.page';
import { ContentHomePage } from '../pages/wisersite/content-home.page';

type WorkerFixtures = {
  tenantSql: TenantSqlClient;
  sourceToHireRepository: SourceToHireRepository;
  hiresTrendRepository: HiresTrendRepository;
  candidatePipelineRepository: CandidatePipelineRepository;
  recruitmentFunnelRepository: RecruitmentFunnelRepository;
  contentGenerationRepository: ContentGenerationRepository;
};

type TestFixtures = {
  /** `page`, already authenticated against /admin as the seeded master user. */
  adminPage: Page;
  /** Every `/api/widgets/:key` request the page makes — attached before any navigation. */
  widgetRequests: WidgetRequestTracker;
  sourceToHirePage: SourceToHirePage;
  /** The Candidate Pipeline board, opened by URL, heading visible. */
  candidatePipelinePage: CandidatePipelinePage;
  /** The Recruitment Funnel board, opened (epic WP23-61). */
  recruitmentFunnelPage: RecruitmentFunnelPage;
  /** Content → Generate (epic WP23-73), opened as the Demo tenant. */
  contentGenerationPage: ContentGenerationPage;
  /** The Content home page (/ai-content), not opened: tests go there when they need it. */
  contentHomePage: ContentHomePage;
};

/**
 * The wisersite-and-payload-plugin suite's own `test` — separate from src/fixtures/index.ts
 * (the bundled Employee Directory demo) so the two never share a DB connection, page object
 * set, or login flow.
 */
export const test = base.extend<TestFixtures, WorkerFixtures>({
  tenantSql: [
    async ({}, use) => {
      const client = new TenantSqlClient();
      await client.waitUntilReady();
      await use(client);
      await client.close();
    },
    { scope: 'worker' },
  ],

  sourceToHireRepository: [
    async ({ tenantSql }, use) => {
      await use(new SourceToHireRepository(tenantSql));
    },
    { scope: 'worker' },
  ],

  hiresTrendRepository: [
    async ({ tenantSql }, use) => {
      await use(new HiresTrendRepository(tenantSql));
    },
    { scope: 'worker' },
  ],

  candidatePipelineRepository: [
    async ({ tenantSql }, use) => {
      await use(new CandidatePipelineRepository(tenantSql));
    },
    { scope: 'worker' },
  ],

  recruitmentFunnelRepository: [
    async ({ tenantSql }, use) => {
      await use(new RecruitmentFunnelRepository(tenantSql));
    },
    { scope: 'worker' },
  ],

  contentGenerationRepository: [
    async ({ tenantSql }, use) => {
      await use(new ContentGenerationRepository(tenantSql));
    },
    { scope: 'worker' },
  ],

  widgetRequests: async ({ page }, use) => {
    await use(new WidgetRequestTracker(page));
  },

  adminPage: async ({ page }, use) => {
    const login = new AdminLoginPage(page);
    await login.login(wisersiteEnv.ADMIN_EMAIL, wisersiteEnv.ADMIN_PASSWORD);
    await use(page);
  },

  // Depends on `widgetRequests` so the tracker is listening before the board's first fetches.
  sourceToHirePage: async ({ adminPage, widgetRequests: _widgetRequests }, use) => {
    const sourceToHirePage = new SourceToHirePage(adminPage);
    await sourceToHirePage.goto();
    await use(sourceToHirePage);
  },

  // Depends on `widgetRequests` so the tracker is listening before the board's first fetches.
  candidatePipelinePage: async ({ adminPage, widgetRequests: _widgetRequests }, use) => {
    const candidatePipelinePage = new CandidatePipelinePage(adminPage);
    await candidatePipelinePage.goto();
    await use(candidatePipelinePage);
  },

  // Depends on `widgetRequests` so the tracker is listening before the board's first fetches.
  recruitmentFunnelPage: async ({ adminPage, widgetRequests: _widgetRequests }, use) => {
    const recruitmentFunnelPage = new RecruitmentFunnelPage(adminPage);
    await recruitmentFunnelPage.goto();
    await use(recruitmentFunnelPage);
  },

  contentGenerationPage: async ({ adminPage }, use) => {
    const contentGenerationPage = new ContentGenerationPage(adminPage);
    await contentGenerationPage.goto();
    await use(contentGenerationPage);
  },

  contentHomePage: async ({ adminPage }, use) => {
    await use(new ContentHomePage(adminPage));
  },
});

export { expect } from '@playwright/test';
