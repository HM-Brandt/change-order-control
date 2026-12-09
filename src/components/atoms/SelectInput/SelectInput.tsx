import TextField from '@mui/material/TextField';
import { labelAttributes, sharedFieldProps, type BaseInputProps } from '../inputProps';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

export interface SelectInputProps<T extends string> extends Omit<
  BaseInputProps,
  'value' | 'onChange'
> {
  value: T | '';
  onChange: (value: T) => void;
  options: readonly SelectOption<T>[];
  /** Text of the disabled empty option shown while `value` is `''`. */
  placeholder?: string;
}

/** Native select, so phones open the system picker (D12). */
export function SelectInput<T extends string>({
  value,
  onChange,
  options,
  placeholder,
  ...base
}: SelectInputProps<T>) {
  return (
    <TextField
      {...sharedFieldProps(base)}
      select
      value={value}
      // Only the options passed in can be chosen, so the value is always a T.
      onChange={(event) => onChange(event.target.value as T)}
      slotProps={{
        select: { native: true },
        htmlInput: labelAttributes(base),
        // The native select always shows an option, so the label stays above it.
        inputLabel: { shrink: true },
      }}
    >
      {value === '' && (
        <option value="" disabled>
          {placeholder ?? ''}
        </option>
      )}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </TextField>
  );
}
