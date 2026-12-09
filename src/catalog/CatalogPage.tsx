import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { CatalogEntries } from './CatalogEntries';
import { entries as atomEntries } from './sections/atoms';
import { entries as layoutEntries } from './sections/layouts';
import { entries as moleculeEntries } from './sections/molecules';
import { entries as organismEntries } from './sections/organisms';
import { TokensSection } from './sections/tokens';
import { catalogText } from './text';

interface Section {
  id: string;
  title: string;
  content: ReactNode;
}

const sections: Section[] = [
  { id: 'tokens', title: catalogText.sections.tokens, content: <TokensSection /> },
  {
    id: 'atoms',
    title: catalogText.sections.atoms,
    content: <CatalogEntries entries={atomEntries} />,
  },
  {
    id: 'molecules',
    title: catalogText.sections.molecules,
    content: <CatalogEntries entries={moleculeEntries} />,
  },
  {
    id: 'organisms',
    title: catalogText.sections.organisms,
    content: <CatalogEntries entries={organismEntries} />,
  },
  {
    id: 'layouts',
    title: catalogText.sections.layouts,
    content: <CatalogEntries entries={layoutEntries} />,
  },
];

export function CatalogPage() {
  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h1">{catalogText.title}</Typography>
      <Typography color="textSecondary" sx={{ mt: 1, mb: 4 }}>
        {catalogText.intro}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gap: { xs: 3, md: 5 },
          gridTemplateColumns: { xs: '1fr', md: '180px minmax(0, 1fr)' },
          alignItems: 'start',
        }}
      >
        <Box
          component="nav"
          aria-label={catalogText.navLabel}
          sx={{ position: { md: 'sticky' }, top: { md: 24 } }}
        >
          <Stack
            component="ul"
            direction={{ xs: 'row', md: 'column' }}
            spacing={{ xs: 2, md: 1 }}
            useFlexGap
            sx={{ listStyle: 'none', m: 0, p: 0, flexWrap: 'wrap' }}
          >
            {sections.map((section) => (
              <li key={section.id}>
                <Link href={`#${section.id}`} underline="hover">
                  {section.title}
                </Link>
              </li>
            ))}
          </Stack>
        </Box>
        <Stack spacing={8}>
          {sections.map((section) => (
            <Box
              key={section.id}
              component="section"
              id={section.id}
              aria-labelledby={`${section.id}-title`}
              sx={{ scrollMarginTop: 24 }}
            >
              <Typography
                id={`${section.id}-title`}
                variant="h2"
                sx={{ mb: 3, pb: 1, borderBottom: 1, borderColor: 'divider' }}
              >
                {section.title}
              </Typography>
              {section.content}
            </Box>
          ))}
        </Stack>
      </Box>
    </Container>
  );
}
