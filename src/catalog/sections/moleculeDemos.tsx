import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import {
  ConfirmDialog,
  CostLineRow,
  IdField,
  SearchField,
  type ConfirmDialogProps,
  type CostLineRowProps,
  type CostLineValues,
  type IdFieldProps,
  type SearchFieldProps,
} from '@/components/molecules';
import { catalogText } from '../text';

// Interactive wrappers: the molecules are controlled, so the catalog keeps their state here.

const { dummy } = catalogText.molecules;

export function SearchFieldDemo({
  initialValue = '',
  ...props
}: Omit<SearchFieldProps, 'value' | 'onChange'> & { initialValue?: string }) {
  const [value, setValue] = useState(initialValue);
  return <SearchField {...props} value={value} onChange={setValue} />;
}

export function IdFieldDemo(props: Omit<IdFieldProps, 'onCopied' | 'onCopyError'>) {
  const [feedback, setFeedback] = useState('');
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.5 }}>
      <IdField
        {...props}
        onCopied={() => setFeedback(dummy.copied)}
        onCopyError={() => setFeedback(dummy.copyFailed)}
      />
      {feedback && (
        <Typography component="span" variant="caption" color="textSecondary" role="status">
          {feedback}
        </Typography>
      )}
    </Box>
  );
}

type ConfirmDialogDemoProps = Omit<ConfirmDialogProps, 'open' | 'onConfirm' | 'onCancel'> & {
  openLabel: string;
};

export function ConfirmDialogDemo({ openLabel, ...props }: ConfirmDialogDemoProps) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');
  const close = (result: string) => {
    setOpen(false);
    setChoice(result);
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        {openLabel}
      </Button>
      {choice && (
        <Typography variant="body2" color="textSecondary">
          {`${dummy.lastChoice}: ${choice}`}
        </Typography>
      )}
      <ConfirmDialog
        {...props}
        open={open}
        onConfirm={() => close(dummy.confirmed)}
        onCancel={() => close(dummy.cancelled)}
      />
    </Box>
  );
}

const emptyCostLine: CostLineValues = {
  category: '',
  description: '',
  quantity: '',
  hours: '',
  rate: '',
};

type CostLineRowDemoProps = Omit<CostLineRowProps, 'value' | 'onFieldChange'> & {
  initialValue?: CostLineValues;
};

export function CostLineRowDemo({ initialValue = emptyCostLine, ...props }: CostLineRowDemoProps) {
  const [value, setValue] = useState<CostLineValues>(initialValue);
  return (
    <CostLineRow
      {...props}
      value={value}
      onFieldChange={(field, fieldValue) =>
        setValue((current) => ({ ...current, [field]: fieldValue }))
      }
    />
  );
}
