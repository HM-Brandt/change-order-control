import type { ReactNode } from 'react';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { labelAttributes, sharedFieldProps, type BaseInputProps } from '../inputProps';

export interface DecimalInputProps extends BaseInputProps {
  placeholder?: string;
  /** Wrapped in an InputAdornment (e.g. `"$"` for a rate). */
  startAdornment?: ReactNode;
  /** Wrapped in an InputAdornment (e.g. `"%"` for a percentage). */
  endAdornment?: ReactNode;
}

/** Keeps the typed text as is; parsing and validation belong to the form schema (D9, D10). */
export function DecimalInput({
  value,
  onChange,
  placeholder,
  startAdornment,
  endAdornment,
  ...base
}: DecimalInputProps) {
  return (
    <TextField
      {...sharedFieldProps(base)}
      type="text"
      autoComplete="off"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      sx={{ '& .MuiInputBase-input': { textAlign: 'right' } }}
      slotProps={{
        htmlInput: { ...labelAttributes(base), inputMode: 'decimal' },
        input: {
          startAdornment: startAdornment ? (
            <InputAdornment position="start">{startAdornment}</InputAdornment>
          ) : undefined,
          endAdornment: endAdornment ? (
            <InputAdornment position="end">{endAdornment}</InputAdornment>
          ) : undefined,
        },
      }}
    />
  );
}
