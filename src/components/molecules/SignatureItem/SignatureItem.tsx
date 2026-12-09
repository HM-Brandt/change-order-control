import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { en } from '@/i18n/en';
import { toSentenceCase } from '@/lib/format';
import type { SignatureRole } from '@/types';

export interface SignatureItemProps {
  role: SignatureRole;
  name: string | null;
  /** `'row'` by default. The Paper belongs to SignatureList. */
  variant?: 'row' | 'card';
}

function roleLabel(role: SignatureRole): string {
  // Real data carries free-form roles (e.g. 'asdfasdf'); hasOwn keeps keys like 'constructor' out.
  return Object.hasOwn(en.signatures.roles, role)
    ? en.signatures.roles[role as keyof typeof en.signatures.roles]
    : toSentenceCase(role);
}

export function SignatureItem({ role, name, variant = 'row' }: SignatureItemProps) {
  const label = roleLabel(role);
  const displayName = name ? name : en.common.emptyValue;

  if (variant === 'card') {
    return (
      <Box data-variant="card" sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
        <Typography
          component="span"
          variant="caption"
          color="textSecondary"
          sx={{ fontWeight: 600 }}
        >
          {label}
        </Typography>
        <Typography
          component="span"
          variant="body1"
          sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}
        >
          {displayName}
        </Typography>
      </Box>
    );
  }

  return (
    <Box data-variant="row" sx={{ display: 'flex', alignItems: 'baseline', gap: 2, minWidth: 0 }}>
      <Typography
        component="span"
        variant="body2"
        color="textSecondary"
        sx={{ minWidth: 140, flexShrink: 0 }}
      >
        {label}
      </Typography>
      <Typography component="span" variant="body2" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {displayName}
      </Typography>
    </Box>
  );
}
