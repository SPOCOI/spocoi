/**
 * How long one call to the model may take. The SDK's own default waits ten
 * minutes and tries three times, far longer than a person waits for a
 * reply or a serverless function lives. With these, a call that hangs
 * gives up within about a minute and the caller's own failure path runs.
 */
export const ANTHROPIC_REQUEST_LIMITS = { timeout: 30_000, maxRetries: 1 } as const;

/** The longest a reply can still be on its way: every try, plus slack. */
export const REPLY_ABANDONED_AFTER_MS =
  ANTHROPIC_REQUEST_LIMITS.timeout * (ANTHROPIC_REQUEST_LIMITS.maxRetries + 1) + 30_000;
