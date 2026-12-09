import type { MouseEvent, ReactNode } from 'react';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';

export interface IconActionButtonProps {
  /** Required: the button's aria-label and the tooltip text. */
  label: string;
  icon: ReactNode;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  color?: 'default' | 'primary' | 'error';
  /** `'medium'` by default. */
  size?: 'small' | 'medium';
  disabled?: boolean;
  edge?: 'start' | 'end' | false;
  /** `'button'` by default. */
  type?: 'button' | 'submit';
}

export function IconActionButton({
  label,
  icon,
  onClick,
  color = 'default',
  size = 'medium',
  disabled = false,
  edge = false,
  type = 'button',
}: IconActionButtonProps) {
  const button = (
    <IconButton
      aria-label={label}
      onClick={onClick}
      color={color}
      size={size}
      disabled={disabled}
      edge={edge}
      type={type}
    >
      {icon}
    </IconButton>
  );
  return (
    <Tooltip title={label}>
      {/* A disabled button gets no pointer events, so the span receives them for the tooltip. */}
      {disabled ? <span style={{ display: 'inline-flex' }}>{button}</span> : button}
    </Tooltip>
  );
}
