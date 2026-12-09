import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography, { type TypographyProps } from '@mui/material/Typography';
import { tokens } from '@/app/theme';
import { formatCurrency } from '@/lib/format';
import { catalogText } from '../text';

const text = catalogText.tokens;

const typeScale: NonNullable<TypographyProps['variant']>[] = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'body1',
  'body2',
  'caption',
  'button',
];

function Palette() {
  return (
    <Box
      component="ul"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: 2,
        gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
      }}
    >
      {Object.entries(tokens.color).map(([name, hex]) => (
        <Box component="li" key={name} sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            aria-hidden
            sx={{
              width: 48,
              height: 48,
              flexShrink: 0,
              bgcolor: hex,
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
            }}
          />
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {name}
            </Typography>
            <Typography variant="caption" color="textSecondary">
              {hex}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function TypeScale() {
  return (
    <Stack spacing={2}>
      {typeScale.map((variant) => (
        <Box key={variant}>
          <Typography variant="caption" color="textSecondary" component="p">
            {variant}
          </Typography>
          <Typography variant={variant} component="p">
            {text.typeSample}
          </Typography>
        </Box>
      ))}
    </Stack>
  );
}

function Amounts() {
  return (
    <Paper sx={{ maxWidth: 360, overflow: 'hidden' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>{text.amountsLine}</TableCell>
            <TableCell align="right">{text.amountsTotal}</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {text.amountRows.map((row) => (
            <TableRow key={row.label}>
              <TableCell>{row.label}</TableCell>
              <TableCell align="right">{formatCurrency(row.value)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}

function Subsection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section">
      <Typography variant="h3" component="h3" sx={{ mb: 2 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

export function TokensSection() {
  return (
    <Stack spacing={5}>
      <Subsection title={text.palette}>
        <Palette />
      </Subsection>
      <Subsection title={text.typeScale}>
        <TypeScale />
      </Subsection>
      <Subsection title={text.amounts}>
        <Amounts />
      </Subsection>
      <Subsection title={text.pendingPlate}>
        <Chip color="warning" size="small" label={text.pendingLabel} />
      </Subsection>
    </Stack>
  );
}
