import Box from '@mui/material/Box';
import logoUrl from '@/assets/hmbLogo.png';
import { en } from '@/i18n/en';

/** HM Brandt logo for the header. Fixed height, natural width, so it never stretches. */
export function BrandLogo() {
  return (
    <Box
      component="img"
      src={logoUrl}
      alt={en.app.brandName}
      sx={{ height: { xs: 28, md: 36 }, width: 'auto', display: 'block' }}
    />
  );
}
