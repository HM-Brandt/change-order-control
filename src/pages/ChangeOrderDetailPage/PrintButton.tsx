import PrintOutlined from '@mui/icons-material/PrintOutlined';
import Button from '@mui/material/Button';
import { LoadingIndicator } from '@/components/atoms';
import { en } from '@/i18n/en';

export interface PrintButtonProps {
  /** Visible text ("Print"). */
  label: string;
  /** Names the order, for example "Print change order #2". */
  ariaLabel: string;
  /** A PDF is being generated: disabled, with a spinner instead of the icon. */
  printing: boolean;
  onClick: () => void;
}

/** "Print" of the detail page (D16). */
export function PrintButton({ label, ariaLabel, printing, onClick }: PrintButtonProps) {
  return (
    <Button
      variant="outlined"
      size="small"
      startIcon={
        printing ? <LoadingIndicator size="small" label={en.print.preparing} /> : <PrintOutlined />
      }
      disabled={printing}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      {label}
    </Button>
  );
}
