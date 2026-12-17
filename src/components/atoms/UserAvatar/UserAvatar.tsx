import Avatar from '@mui/material/Avatar';
import { getInitials } from '@/lib/initials';

export interface UserAvatarProps {
  name: string;
}

/** Circle with the initials of a user. Hidden from assistive tech: the name is always next to it. */
export function UserAvatar({ name }: UserAvatarProps) {
  return (
    <Avatar
      aria-hidden
      sx={{
        width: 32,
        height: 32,
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        typography: 'caption',
        fontWeight: 'fontWeightBold',
      }}
    >
      {getInitials(name)}
    </Avatar>
  );
}
