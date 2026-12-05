# API Security Review

## Summary

The API review found and fixed three AdSense access-control issues and one production CORS hardening issue. The production API dependency audit reported no known vulnerabilities. TypeScript checking passes, and all 49 API tests pass.

Scope: `apps/api` source, its production dependencies, and API Docker/runtime configuration. This was a code and dependency review; it did not include authenticated production penetration testing or a review of cloud firewall settings.

## High

### API-001 — AdSense account and report endpoints were public — Fixed

Before the fix, the AdSense router was mounted without authentication, while its account and report handlers read credentials from the process-wide token cache. An unauthenticated caller could therefore query connected AdSense account data and earnings reports.

The router now requires an authenticated account with the ADMIN-only `adsense:manage` permission. The mount and guard are at `apps/api/src/app.ts:278` and `apps/api/src/modules/adsense/adsense.routes.ts:42-49`; the permission mapping is at `apps/api/src/modules/auth/permissions.ts:20`.

### API-002 — AdSense refresh accepted and returned OAuth credentials — Fixed

Before the fix, `POST /api/adsense/refresh` accepted a caller-supplied refresh token and returned the resulting token object. The endpoint now refreshes only the server-cached connection, requires the standard CSRF headers, and returns only `{ success: true }`. See `apps/api/src/modules/adsense/adsense.routes.ts:107-127`.

## Medium

### API-003 — AdSense OAuth callback had no state validation — Fixed

Before the fix, the callback exchanged any supplied authorization code and replaced the shared AdSense token cache without verifying that the code belonged to an authorization flow started by the current administrator. The authorization URL now includes a random state bound to that administrator, expiring after ten minutes and consumed once by the callback. See `apps/api/src/modules/adsense/adsense.routes.ts:53-98` and `apps/api/src/lib/adsense.ts:27-37`.

## Low

### API-004 — Localhost origins were allowed by CORS in production — Fixed

The CORS policy previously treated localhost origins as allowed in every environment. That exception is now limited to non-production environments; production must match the configured `CORS_ORIGIN` allowlist. See `apps/api/src/app.ts:136-177`.

## Dependency audit

`pnpm audit --prod --json` from `apps/api` reported 0 vulnerabilities across 269 production and optional dependencies. This result applies to API dependencies only.

## Verification

- `pnpm --filter @al-ahmadi/api typecheck` — passed.
- `pnpm --filter @al-ahmadi/api test` — passed: 9 files, 49 tests.
- Added route tests for anonymous/editor denial, administrator-bound OAuth state, and refresh-token non-disclosure in `apps/api/src/modules/adsense/adsense.routes.test.ts`.
