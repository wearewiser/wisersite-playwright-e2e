import type { Page, Response } from '@playwright/test';

/** One tone of voice save/upload answer: HTTP status, Cloudflare challenge, error code. */
export type ToneOfVoiceResponse = {
  status: number;
  cloudflareChallenge: boolean;
  errorCode: string | null;
};

/**
 * Records the answers to tone of voice saves (`POST /api/tone-of-voice`), so a failed save can be
 * told apart: blocked by Cloudflare before reaching the app (WP23-334 D-9) or refused by the
 * extraction back end (`GENERATION_FAILED`, WP23-387 D-1). Used only to pick a defect label.
 */
export class ToneOfVoiceRequestTracker {
  private readonly responses: Promise<ToneOfVoiceResponse>[] = [];

  constructor(page: Page) {
    page.on('response', (response) => {
      const request = response.request();
      if (request.method() === 'POST' && /\/api\/tone-of-voice\/?$/.test(request.url())) {
        this.responses.push(this.read(response));
      }
    });
  }

  private async read(response: Response): Promise<ToneOfVoiceResponse> {
    const headers = await response.allHeaders();
    let errorCode: string | null = null;
    try {
      const body = (await response.json()) as { error?: { code?: string } } | null;
      errorCode = body?.error?.code ?? null;
    } catch {
      errorCode = null;
    }
    return {
      status: response.status(),
      cloudflareChallenge: headers['cf-mitigated'] === 'challenge',
      errorCode,
    };
  }

  async latestAnswer(): Promise<ToneOfVoiceResponse | null> {
    return (await this.responses.at(-1)) ?? null;
  }
}
