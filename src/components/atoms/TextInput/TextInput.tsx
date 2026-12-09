import type { ReactNode } from 'react';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import { labelAttributes, sharedFieldProps, type BaseInputProps } from '../inputProps';

export interface TextInputProps extends BaseInputProps {
  /** `'text'` by default. */
  type?: 'text' | 'password' | 'search';
  placeholder?: string;
  autoComplete?: string;
  /** Wrapped in an InputAdornment. */
  startAdornment?: ReactNode;
  /** Wrapped in an InputAdornment (e.g. the clear button of SearchField). */
  endAdornment?: ReactNode;
}

export function TextInput({
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete,
  startAdornment,
  endAdornment,
  ...base
}: TextInputProps) {
  return (
    <TextField
      {...sharedFieldProps(base)}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      autoComplete={autoComplete}
      slotProps={{
        htmlInput: labelAttributes(base),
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
