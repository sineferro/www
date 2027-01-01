import * as Sentry from '@sentry/astro';
import { SENTRY_DSN } from 'astro:env/client';

const live = import.meta.env.PROD && import.meta.env.BASE_URL === '/';

Sentry.init({
  dsn: SENTRY_DSN,
  environment: live ? 'production' : import.meta.env.PROD ? 'preview' : 'development',
  integrations: [Sentry.browserTracingIntegration(), Sentry.replayIntegration(), Sentry.browserProfilingIntegration()],
  tracesSampleRate: live ? 0.1 : 1,
  // Profiles what is traced, where the page came with the header Document-Policy: js-profiling. Only Chromium can.
  profileSessionSampleRate: 1,
  profileLifecycle: 'trace',
  // Replays hide all text. A visit that is not replayed whole still has the minute before an error.
  replaysSessionSampleRate: live ? 0.1 : 1,
  replaysOnErrorSampleRate: 1,
  // Nothing that tells who a visitor is, as with the analytics.
  dataCollection: { userInfo: false },
});
