import * as Sentry from '@sentry/astro';
import { SENTRY_DSN } from 'astro:env/client';

const live = import.meta.env.PROD && import.meta.env.BASE_URL === '/';

Sentry.init({
  dsn: SENTRY_DSN,
  environment: live ? 'production' : import.meta.env.PROD ? 'preview' : 'development',
  // Errors only. A session would be sent for every page view.
  integrations: (defaults) => defaults.filter(({ name }) => name !== 'BrowserSession'),
  // Nothing that tells who a visitor is, as with the analytics.
  dataCollection: { userInfo: false },
});
