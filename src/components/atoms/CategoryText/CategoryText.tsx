import Typography, { type TypographyProps } from '@mui/material/Typography';
import { en } from '@/i18n/en';
import type { CostCategory } from '@/types';

export interface CategoryTextProps {
  category: CostCategory;
  variant?: TypographyProps['variant'];
  color?: TypographyProps['color'];
}

export function CategoryText({ category, variant = 'inherit', color }: CategoryTextProps) {
  return (
    <Typography component="span" variant={variant} color={color}>
      {en.costs.categories[category]}
    </Typography>
  );
}
