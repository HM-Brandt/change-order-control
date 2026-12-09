import { useId, useState, type MouseEvent } from 'react';
import AccountCircleOutlined from '@mui/icons-material/AccountCircleOutlined';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { IconActionButton } from '@/components/atoms';
import { en } from '@/i18n/en';

export interface AccountMenuProps {
  /** `sub` of the token; null = no name shown. */
  userName: string | null;
  onSignOut: () => void;
}

/**
 * The `menu` variant of UserMenu (< md). Not in the molecules barrel: UserMenu loads it lazily so
 * MUI's Menu and the atoms barrel stay out of the startup bundle.
 */
export function AccountMenu({ userName, onSignOut }: AccountMenuProps) {
  const menuId = useId();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const close = () => setAnchorEl(null);

  return (
    <>
      <IconActionButton
        label={en.session.account}
        icon={<AccountCircleOutlined />}
        edge="end"
        onClick={(event: MouseEvent<HTMLButtonElement>) => setAnchorEl(event.currentTarget)}
      />
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={anchorEl !== null}
        onClose={close}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        slotProps={{ list: { 'aria-label': en.session.account } }}
      >
        {userName && (
          <MenuItem disabled>
            <Typography variant="body2" noWrap title={userName} sx={{ maxWidth: 240 }}>
              {userName}
            </Typography>
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            close();
            onSignOut();
          }}
        >
          <ListItemIcon>
            <LogoutOutlined fontSize="small" />
          </ListItemIcon>
          <ListItemText>{en.session.signOut}</ListItemText>
        </MenuItem>
      </Menu>
    </>
  );
}
