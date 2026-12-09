import { useEffect, useRef } from 'react';
import Close from '@mui/icons-material/Close';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Box from '@mui/material/Box';
import { IconActionButton, TextInput } from '@/components/atoms';
import { en } from '@/i18n/en';

export interface SearchFieldProps {
  /** The input's aria-label (e.g. "Search jobs"). */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function SearchField({
  label,
  value,
  onChange,
  placeholder,
  autoFocus = false,
}: SearchFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // TextInput has no autoFocus prop, so the field focuses itself once on mount.
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount, like the autoFocus attribute.
  }, []);

  const clear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  return (
    // The native "x" of type="search" is hidden so there is a single clear button.
    <Box sx={{ '& input::-webkit-search-cancel-button': { display: 'none' } }}>
      <TextInput
        label={label}
        hideLabel
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete="off"
        inputRef={inputRef}
        startAdornment={<SearchOutlined fontSize="small" color="action" />}
        endAdornment={
          value !== '' ? (
            <IconActionButton
              label={en.common.clearSearch}
              icon={<Close fontSize="small" />}
              size="small"
              edge="end"
              onClick={clear}
            />
          ) : undefined
        }
      />
    </Box>
  );
}
