import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import { SignatureItem, StateMessage } from '@/components/molecules';
import { en } from '@/i18n/en';
import type { Signature } from '@/types';
import { useIsDesktop } from '../useIsDesktop';

export interface SignatureListProps {
  signatures: Pick<Signature, 'id' | 'signatureRole' | 'signatureName'>[];
}

export function SignatureList({ signatures }: SignatureListProps) {
  const isDesktop = useIsDesktop();

  if (signatures.length === 0) {
    return <StateMessage tone="empty" title={en.detail.noSignatures} />;
  }

  return (
    <Paper>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {signatures.map((signature) => (
          <Box
            component="li"
            key={signature.id}
            sx={{
              px: 2,
              py: 1.5,
              '& + &': { borderTop: 1, borderColor: 'divider' },
            }}
          >
            <SignatureItem
              role={signature.signatureRole}
              name={signature.signatureName}
              variant={isDesktop ? 'row' : 'card'}
            />
          </Box>
        ))}
      </Box>
    </Paper>
  );
}
