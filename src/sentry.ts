import * as Sentry from '@sentry/react'

// Error monitoring (errors, traces, logs). No replays. Loaded after the page is interactive (see main.tsx) to keep the first load small.
Sentry.init({
  dsn: 'https://cc7affe8b19358deda37ae47652658c5@o4512494125252608.ingest.de.sentry.io/4512528677273680',
  tracesSampleRate: 0.1,
  // Keep personal data out: no user info, cookies, headers, bodies or URL query strings (they carry location).
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false, stackFrameVariables: false },
  // A tab opened before a deploy asks for a file that no longer exists; that is handled by the reload below.
  ignoreErrors: [/not a valid JavaScript MIME type/i, /dynamically imported module/i, /Importing a module script failed/i],
})


export const report = (e: unknown) => Sentry.captureException(e)
