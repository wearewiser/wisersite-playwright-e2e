import type { Page, Request } from '@playwright/test';

/**
 * Records every generation submit (`POST /api/content-generations`) a page sends, so a test
 * can prove a blocked Generate sent nothing (WP23-108 AC 4) and that one click sent exactly one
 * request (AC 8.1). Attach before acting.
 */
export class GenerationRequestTracker {
  private readonly posts: Request[] = [];

  constructor(page: Page) {
    page.on('request', (request) => {
      if (request.method() === 'POST' && /\/api\/content-generations\/?$/.test(request.url())) {
        this.posts.push(request);
      }
    });
  }

  count(): number {
    return this.posts.length;
  }
}
