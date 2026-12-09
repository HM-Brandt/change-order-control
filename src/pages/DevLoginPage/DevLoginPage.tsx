import { useState } from 'react';
import Stack from '@mui/material/Stack';
import { LoginRejectedError, login, tokenStore, type SessionEndReason } from '@/auth';
import { CenteredLayout } from '@/components/layouts';
import { ActionAlert } from '@/components/molecules';
// Dev-only organism: imported by its own path, it is not re-exported from the organisms index.
import { DevLoginForm, type DevLoginValues } from '@/components/organisms/DevLoginForm';
import { en } from '@/i18n/en';
import { devLoginText } from './text';

export interface DevLoginPageProps {
  /** Why the previous session ended; `null` when there was none in this tab. */
  endReason: SessionEndReason | null;
}

/** Dev-only sign-in (D6). Storing the tokens is enough: AuthGate sees them and shows the app. */
export function DevLoginPage({ endReason }: DevLoginPageProps) {
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const submit = async ({ email, password }: DevLoginValues) => {
    setSubmitting(true);
    setError(undefined);
    try {
      const tokens = await login(email.trim(), password);
      tokenStore.setTokens(tokens);
    } catch (cause) {
      // Fixed copy, even though the server already answers in English.
      setError(
        cause instanceof LoginRejectedError
          ? devLoginText.invalidCredentials
          : devLoginText.unreachable,
      );
      setSubmitting(false);
    }
  };

  return (
    <CenteredLayout fullViewport>
      <Stack spacing={2}>
        {/* Signing out on purpose is not an expired session, so it shows no notice. */}
        {endReason && endReason !== 'signed-out' && (
          <ActionAlert severity="warning" title={en.session.expired} />
        )}
        <DevLoginForm onSubmit={submit} error={error} submitting={submitting} />
      </Stack>
    </CenteredLayout>
  );
}
