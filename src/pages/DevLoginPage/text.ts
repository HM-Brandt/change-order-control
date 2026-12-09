// Dev login copy lives here and not in i18n/en.ts: this page is dev-only, and text in en.ts
// would reach the production bundle.
export const devLoginText = {
  invalidCredentials: 'Invalid email or password.',
  unreachable:
    "Couldn't reach the sign-in service. Check that the gateway is running, then try again.",
} as const;
