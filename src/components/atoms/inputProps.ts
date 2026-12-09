import type { Ref } from 'react';

/** Props shared by the controlled inputs (TextInput, DecimalInput, SelectInput). */
export interface BaseInputProps {
  /** Visible label, or the input's aria-label when `hideLabel` is set. */
  label: string;
  hideLabel?: boolean;
  value: string;
  /** Receives the text as typed, never a number. */
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Error message: marks the field invalid and replaces `helperText`. */
  error?: string;
  helperText?: string;
  name?: string;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  /** `true` by default. */
  fullWidth?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

type SharedProps = Omit<BaseInputProps, 'value' | 'onChange'>;

/** TextField props every input maps the same way. */
export function sharedFieldProps({
  label,
  hideLabel = false,
  onBlur,
  error,
  helperText,
  name,
  id,
  disabled,
  required,
  fullWidth = true,
  inputRef,
}: SharedProps) {
  return {
    label: hideLabel ? undefined : label,
    onBlur,
    error: Boolean(error),
    helperText: error || helperText,
    name,
    id,
    disabled,
    required,
    fullWidth,
    inputRef,
  };
}

/** html input attributes: the label becomes the aria-label when it is not visible. */
export function labelAttributes({ label, hideLabel = false }: SharedProps) {
  return hideLabel ? { 'aria-label': label } : {};
}
