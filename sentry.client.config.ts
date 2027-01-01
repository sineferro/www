import * as Sentry from '@sentry/astro';
import { SENTRY_DSN } from 'astro:env/client';

const live = import.meta.env.PROD && import.meta.env.BASE_URL === '/';

Sentry.init({
  dsn: SENTRY_DSN,
  environment: live ? 'production' : import.meta.env.PROD ? 'preview' : 'development',
  integrations: [Sentry.browserTracingIntegration()],
  tracesSampleRate: live ? 0.1 : 1,
  // Nothing that tells who a visitor is, as with the analytics.
  dataCollection: { userInfo: false },
});
